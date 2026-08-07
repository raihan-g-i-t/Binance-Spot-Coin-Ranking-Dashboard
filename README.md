# Binance Spot Ranking Dashboard

A read-only, real-time dashboard that ranks every Binance spot USDT trading pair
by a composite "buy signal" score: momentum, volume spikes, technical
indicators (RSI/MACD/EMA), and order-book imbalance. No API keys, no order
placement — it only reads public Binance market data.

## Architecture

- **server/** — Node.js backend. Connects to Binance's public WebSocket
  streams (24h ticker, 1m klines, best bid/ask) for all ~480 USDT pairs,
  computes indicators and a composite ranking every 2s, and re-broadcasts a
  ranked snapshot to browser clients over its own WebSocket (`/ws`).
- **client/** — React (Vite) frontend. Connects to the backend's WebSocket and
  renders a live, sortable, filterable table. Ranking weights (momentum /
  volume / technical / order book) are adjustable in the browser and re-rank
  instantly, client-side, without a server round trip.

## Running it

In two terminals:

```bash
cd server && npm install && npm start      # http://localhost:8787
cd client && npm install && npm run dev    # http://localhost:5173
```

Open http://localhost:5173 in a browser. The dashboard connects automatically
and starts populating within a few seconds (klines take ~10-20s to seed on
first backend start).

## How the ranking works

For each symbol, four component scores (0-100) are computed and combined into
a weighted composite:

- **Momentum** — % price change over a rolling window, percentile-ranked
  across all pairs. The backend computes this for 1m / 5m / 15m windows at
  once; a toggle next to the Momentum slider in the dashboard picks which one
  drives the score, re-ranking instantly in the browser. Shorter windows are
  more reactive but noisier; longer windows are steadier.
- **Volume spike** — recent 1m volume vs. a trailing baseline, percentile-
  ranked.
- **Technical** — blend of RSI(14) (peaks at RSI 60, tapers toward extremes),
  MACD histogram sign/magnitude, and EMA(9/21) trend direction.
- **Order book** — best bid vs. best ask size imbalance, percentile-ranked.

Default weights are equal (25% each); adjust the sliders in the dashboard to
emphasize whichever signal you trust most.

## Disclaimer

This is a screener, not a trading bot — it never places orders and holds no
API keys. Rankings are derived from public market data and are informational
only; verify independently before trading.
