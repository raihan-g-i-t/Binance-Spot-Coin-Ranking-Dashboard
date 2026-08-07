import WebSocket from 'ws';
import { REST_BASE, WS_BASE, STREAMS_PER_CONNECTION, KLINE_INTERVAL, KLINE_HISTORY_LIMIT } from './config.js';
import { fetchUsdtSymbols } from './symbols.js';
import { initSymbol, updateTicker, updateKline, updateBookTicker, seedKlines } from './store.js';

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// Small concurrency-limited async map, to avoid hammering the REST API with
// hundreds of simultaneous kline-history requests at once.
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

function toCandle(k) {
  return {
    openTime: k[0],
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
    isFinal: true,
  };
}

async function seedSymbolKlines(symbol) {
  const url = `${REST_BASE}/api/v3/klines?symbol=${symbol}&interval=${KLINE_INTERVAL}&limit=${KLINE_HISTORY_LIMIT}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const raw = await res.json();
    seedKlines(symbol, raw.map(toCandle));
  } catch (err) {
    console.error(`[seed] failed for ${symbol}: ${err.message}`);
  }
}

// Opens a combined-stream websocket connection and reconnects with backoff on drop.
function connectCombined(streams, onMessage, label) {
  let ws;
  let attempt = 0;

  function connect() {
    const url = `${WS_BASE}/stream?streams=${streams.join('/')}`;
    ws = new WebSocket(url);

    // Some networks silently black-hole a subset of simultaneous outbound
    // connection attempts (no error, no close, just an open() that never
    // fires). Force a retry if the handshake doesn't complete in time.
    const openTimeout = setTimeout(() => {
      console.warn(`[ws:${label}] connect timed out, retrying`);
      ws.terminate();
    }, 10000);

    ws.on('open', () => {
      clearTimeout(openTimeout);
      attempt = 0;
      console.log(`[ws:${label}] connected (${streams.length} streams)`);
    });

    ws.on('message', (buf) => {
      try {
        const msg = JSON.parse(buf.toString());
        if (msg.data) onMessage(msg.data);
      } catch (err) {
        console.error(`[ws:${label}] parse error: ${err.message}`);
      }
    });

    ws.on('close', () => {
      clearTimeout(openTimeout);
      const delay = Math.min(30000, 1000 * 2 ** attempt++);
      console.warn(`[ws:${label}] closed, reconnecting in ${delay}ms`);
      setTimeout(connect, delay);
    });

    ws.on('error', (err) => {
      console.error(`[ws:${label}] error: ${err.message}`);
      ws.close();
    });
  }

  connect();
}

export async function startFeed() {
  const symbolList = await fetchUsdtSymbols();
  console.log(`[feed] tracking ${symbolList.length} USDT pairs`);
  symbolList.forEach(({ symbol, baseAsset }) => initSymbol(symbol, baseAsset));

  console.log('[feed] seeding kline history...');
  await mapWithConcurrency(symbolList, 15, ({ symbol }) => seedSymbolKlines(symbol));
  console.log('[feed] kline history seeded');

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Connections are opened one at a time with a short stagger, since opening
  // many simultaneous outbound sockets to the same host can trigger
  // throttling on some networks/sandboxes.

  const lowerSymbols = symbolList.map((s) => s.symbol.toLowerCase());

  // Per-symbol 24h ticker -> momentum / 24h change / volume, chunked across connections.
  const tickerStreams = lowerSymbols.map((s) => `${s}@ticker`);
  const tickerGroups = chunk(tickerStreams, STREAMS_PER_CONNECTION);
  for (let i = 0; i < tickerGroups.length; i++) {
    connectCombined(
      tickerGroups[i],
      (t) => {
        updateTicker(t.s, {
          lastPrice: parseFloat(t.c),
          priceChangePercent: parseFloat(t.P),
          quoteVolume: parseFloat(t.q),
          volume: parseFloat(t.v),
        });
      },
      `ticker-${i}`
    );
    await sleep(500);
  }

  // Per-symbol 1m klines -> RSI / MACD / EMA / volume-spike, chunked across connections.
  const klineStreams = lowerSymbols.map((s) => `${s}@kline_${KLINE_INTERVAL}`);
  const klineGroups = chunk(klineStreams, STREAMS_PER_CONNECTION);
  for (let i = 0; i < klineGroups.length; i++) {
    connectCombined(
      klineGroups[i],
      (data) => {
        const k = data.k;
        updateKline(data.s, {
          openTime: k.t,
          open: parseFloat(k.o),
          high: parseFloat(k.h),
          low: parseFloat(k.l),
          close: parseFloat(k.c),
          volume: parseFloat(k.v),
          isFinal: k.x,
        });
      },
      `kline-${i}`
    );
    await sleep(500);
  }

  // Per-symbol best bid/ask -> order-book imbalance, chunked across connections.
  const bookStreams = lowerSymbols.map((s) => `${s}@bookTicker`);
  const bookGroups = chunk(bookStreams, STREAMS_PER_CONNECTION);
  for (let i = 0; i < bookGroups.length; i++) {
    connectCombined(
      bookGroups[i],
      (data) => {
        updateBookTicker(data.s, {
          bestBid: parseFloat(data.b),
          bestBidQty: parseFloat(data.B),
          bestAsk: parseFloat(data.a),
          bestAskQty: parseFloat(data.A),
        });
      },
      `book-${i}`
    );
    await sleep(500);
  }

  return symbolList;
}
