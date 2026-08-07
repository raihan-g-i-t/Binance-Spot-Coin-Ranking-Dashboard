export const REST_BASE = 'https://api.binance.com';
export const WS_BASE = 'wss://stream.binance.com:9443';

// Max streams per single combined websocket connection (Binance allows up to 1024).
export const STREAMS_PER_CONNECTION = 1024;

// How often the server pushes a ranked snapshot to browser clients.
export const BROADCAST_INTERVAL_MS = 2000;

// Kline interval used for indicators (RSI/MACD/EMA) and volume-spike detection.
export const KLINE_INTERVAL = '1m';

// How many historical candles to seed on startup.
export const KLINE_HISTORY_LIMIT = 100;

// Momentum is computed over several rolling windows at once (all derived from
// the same per-symbol price-tick buffer), so the frontend can switch between
// them instantly with no server round trip.
export const MOMENTUM_WINDOWS = [
  { key: '1m', label: '1m', ms: 1 * 60 * 1000 },
  { key: '5m', label: '5m', ms: 5 * 60 * 1000 },
  { key: '15m', label: '15m', ms: 15 * 60 * 1000 },
];

// The price-history buffer only needs to cover the longest window in use.
export const MOMENTUM_WINDOW_MS = Math.max(...MOMENTUM_WINDOWS.map((w) => w.ms));
