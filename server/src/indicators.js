// Pure technical-indicator math over arrays of closing prices (oldest -> newest).

export function ema(values, period) {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out = new Array(values.length);
  out[0] = values[0];
  for (let i = 1; i < values.length; i++) {
    out[i] = values[i] * k + out[i - 1] * (1 - k);
  }
  return out;
}

// Wilder's RSI, returns the latest value only (0-100), or null if not enough data.
export function rsi(closes, period = 14) {
  if (closes.length < period + 1) return null;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const change = closes[i] - closes[i - 1];
    if (change >= 0) avgGain += change;
    else avgLoss -= change;
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    const gain = change >= 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

// Standard MACD(12,26,9). Returns latest {macd, signal, histogram}, or nulls if not enough data.
export function macd(closes, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  if (closes.length < slowPeriod + signalPeriod) {
    return { macd: null, signal: null, histogram: null };
  }
  const fastEma = ema(closes, fastPeriod);
  const slowEma = ema(closes, slowPeriod);
  const macdLine = closes.map((_, i) => fastEma[i] - slowEma[i]);

  // Signal line is the EMA of the MACD line, but only meaningful once the
  // slow EMA has "warmed up" (index >= slowPeriod - 1).
  const warm = macdLine.slice(slowPeriod - 1);
  const signalLine = ema(warm, signalPeriod);

  const latestMacd = macdLine[macdLine.length - 1];
  const latestSignal = signalLine[signalLine.length - 1];
  return {
    macd: latestMacd,
    signal: latestSignal,
    histogram: latestMacd - latestSignal,
  };
}

// Latest fast/slow EMA values plus whether fast is above slow (bullish trend).
export function emaTrend(closes, fastPeriod = 9, slowPeriod = 21) {
  if (closes.length < slowPeriod) return { fast: null, slow: null, bullish: null };
  const fastEma = ema(closes, fastPeriod);
  const slowEma = ema(closes, slowPeriod);
  const fast = fastEma[fastEma.length - 1];
  const slow = slowEma[slowEma.length - 1];
  return { fast, slow, bullish: fast > slow };
}
