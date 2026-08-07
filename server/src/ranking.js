import { rsi, macd, emaTrend } from './indicators.js';
import { MOMENTUM_WINDOWS } from './config.js';

const DEFAULT_MOMENTUM_WINDOW = '5m';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Percentile rank (0-100) of each value within the array, low-to-high.
function percentileRanks(values) {
  const n = values.length;
  if (n <= 1) return values.map(() => 50);
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(n);
  order.forEach(([, originalIndex], sortedPos) => {
    ranks[originalIndex] = (sortedPos / (n - 1)) * 100;
  });
  return ranks;
}

// % price change from ~windowMs ago to now, using the per-symbol price-tick
// buffer (sampled roughly once per second from the live ticker stream).
function momentumRaw(state, windowMs) {
  const hist = state.priceHistory;
  if (hist.length < 2) return 0;
  const last = hist[hist.length - 1].price;
  const target = hist[hist.length - 1].t - windowMs;

  let first = hist[0];
  for (let i = hist.length - 1; i >= 0; i--) {
    if (hist[i].t <= target) {
      first = hist[i];
      break;
    }
  }
  if (!first.price) return 0;
  return ((last - first.price) / first.price) * 100;
}

function volumeSpikeRaw(state) {
  const k = state.klines;
  if (k.length < 10) return 1; // neutral ratio, not enough history yet
  const recentN = Math.min(5, Math.floor(k.length / 2));
  const recent = k.slice(-recentN);
  const baseline = k.slice(0, k.length - recentN);
  const recentAvg = recent.reduce((s, c) => s + c.volume, 0) / recent.length;
  const baselineAvg = baseline.reduce((s, c) => s + c.volume, 0) / baseline.length;
  if (!baselineAvg) return 1;
  return recentAvg / baselineAvg;
}

function technicalScore(state) {
  const closes = state.klines.filter((c) => c.isFinal !== false).map((c) => c.close);
  // Include the still-forming candle so the score reacts in real time.
  const lastCandle = state.klines[state.klines.length - 1];
  if (lastCandle && closes[closes.length - 1] !== lastCandle.close) closes.push(lastCandle.close);

  const parts = [];

  const r = rsi(closes, 14);
  if (r != null) {
    const rsiScore = r <= 60 ? (r / 60) * 100 : 100 - ((r - 60) / 40) * 100;
    parts.push(clamp(rsiScore, 0, 100));
  }

  const m = macd(closes);
  if (m.histogram != null && state.lastPrice) {
    const relBps = (m.histogram / state.lastPrice) * 10000;
    parts.push(clamp(50 + relBps * 5, 0, 100));
  }

  const e = emaTrend(closes, 9, 21);
  if (e.bullish != null) {
    const relBps = ((e.fast - e.slow) / e.slow) * 10000;
    parts.push(clamp(50 + relBps * 2, 0, 100));
  }

  const score = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 50;
  return { score, rsi: r, macdHistogram: m.histogram, emaBullish: e.bullish };
}

function orderBookImbalanceRaw(state) {
  const { bestBidQty, bestAskQty } = state;
  if (!bestBidQty && !bestAskQty) return 0;
  const total = (bestBidQty || 0) + (bestAskQty || 0);
  if (!total) return 0;
  return ((bestBidQty || 0) - (bestAskQty || 0)) / total;
}

// Computes ranked, cross-sectionally normalized scores for every tracked symbol.
export function computeRankings(states) {
  const usable = states.filter((s) => s.lastPrice != null);

  // Momentum is computed for every configured window at once; the frontend
  // picks which one drives the composite/display, no server round trip needed.
  const momentumByWindow = {};
  for (const w of MOMENTUM_WINDOWS) {
    const raw = usable.map((s) => momentumRaw(s, w.ms));
    const scores = percentileRanks(raw);
    momentumByWindow[w.key] = usable.map((_, i) => ({ pct: raw[i], score: scores[i] }));
  }

  const volumeSpike = usable.map(volumeSpikeRaw);
  const orderBook = usable.map(orderBookImbalanceRaw);
  const technical = usable.map(technicalScore);

  const volumeScores = percentileRanks(volumeSpike);
  const orderBookScores = percentileRanks(orderBook);

  const rows = usable.map((s, i) => {
    const weights = { momentum: 0.25, volume: 0.25, technical: 0.25, orderBook: 0.25 };
    const defaultMomentumScore = momentumByWindow[DEFAULT_MOMENTUM_WINDOW][i].score;
    const compositeScore =
      defaultMomentumScore * weights.momentum +
      volumeScores[i] * weights.volume +
      technical[i].score * weights.technical +
      orderBookScores[i] * weights.orderBook;

    const momentum = {};
    for (const w of MOMENTUM_WINDOWS) momentum[w.key] = momentumByWindow[w.key][i];

    return {
      symbol: s.symbol,
      baseAsset: s.baseAsset,
      lastPrice: s.lastPrice,
      priceChangePercent24h: s.priceChangePercent24h,
      quoteVolume24h: s.quoteVolume24h,
      momentum,
      volumeSpikeRatio: volumeSpike[i],
      volumeScore: volumeScores[i],
      rsi: technical[i].rsi,
      macdHistogram: technical[i].macdHistogram,
      emaBullish: technical[i].emaBullish,
      technicalScore: technical[i].score,
      bidAskImbalance: orderBook[i],
      orderBookScore: orderBookScores[i],
      compositeScore,
    };
  });

  rows.sort((a, b) => b.compositeScore - a.compositeScore);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

export const MOMENTUM_WINDOW_KEYS = MOMENTUM_WINDOWS.map((w) => w.key);
