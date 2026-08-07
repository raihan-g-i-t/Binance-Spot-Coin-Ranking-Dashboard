import { REST_BASE } from './config.js';

// Fetches every tradable spot USDT pair from Binance.
export async function fetchUsdtSymbols() {
  const res = await fetch(`${REST_BASE}/api/v3/exchangeInfo`);
  if (!res.ok) {
    throw new Error(`exchangeInfo request failed: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();

  return data.symbols
    .filter(
      (s) =>
        s.quoteAsset === 'USDT' &&
        s.status === 'TRADING' &&
        s.isSpotTradingAllowed &&
        !s.symbol.endsWith('UPUSDT') &&
        !s.symbol.endsWith('DOWNUSDT') // exclude leveraged tokens
    )
    .map((s) => ({ symbol: s.symbol, baseAsset: s.baseAsset }));
}
