import { MOMENTUM_WINDOW_MS, KLINE_HISTORY_LIMIT } from './config.js';

// Central in-memory state for every tracked symbol.
const symbols = new Map();

export function initSymbol(symbol, baseAsset) {
  if (symbols.has(symbol)) return;
  symbols.set(symbol, {
    symbol,
    baseAsset,
    lastPrice: null,
    priceChangePercent24h: null,
    quoteVolume24h: null,
    volume24h: null,
    priceHistory: [], // { t, price } rolling window for momentum
    klines: [], // { openTime, open, high, low, close, volume, isFinal } rolling buffer
    bestBid: null,
    bestBidQty: null,
    bestAsk: null,
    bestAskQty: null,
    tickerAt: null,
    klineAt: null,
    bookAt: null,
  });
}

export function getSymbolState(symbol) {
  return symbols.get(symbol);
}

export function getAllSymbolStates() {
  return Array.from(symbols.values());
}

export function updateTicker(symbol, { lastPrice, priceChangePercent, quoteVolume, volume }) {
  const s = symbols.get(symbol);
  if (!s) return;
  s.lastPrice = lastPrice;
  s.priceChangePercent24h = priceChangePercent;
  s.quoteVolume24h = quoteVolume;
  s.volume24h = volume;
  s.tickerAt = Date.now();

  const now = Date.now();
  s.priceHistory.push({ t: now, price: lastPrice });
  const cutoff = now - MOMENTUM_WINDOW_MS;
  while (s.priceHistory.length > 1 && s.priceHistory[0].t < cutoff) {
    s.priceHistory.shift();
  }
}

export function seedKlines(symbol, klines) {
  const s = symbols.get(symbol);
  if (!s) return;
  s.klines = klines;
}

export function updateKline(symbol, candle) {
  const s = symbols.get(symbol);
  if (!s) return;
  const last = s.klines[s.klines.length - 1];
  if (last && last.openTime === candle.openTime) {
    s.klines[s.klines.length - 1] = candle;
  } else {
    s.klines.push(candle);
    if (s.klines.length > KLINE_HISTORY_LIMIT) s.klines.shift();
  }
  s.klineAt = Date.now();
}

export function updateBookTicker(symbol, { bestBid, bestBidQty, bestAsk, bestAskQty }) {
  const s = symbols.get(symbol);
  if (!s) return;
  s.bestBid = bestBid;
  s.bestBidQty = bestBidQty;
  s.bestAsk = bestAsk;
  s.bestAskQty = bestAskQty;
  s.bookAt = Date.now();
}
