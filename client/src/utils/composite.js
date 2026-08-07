// Recomputes each row's composite score using user-adjustable weights and the
// selected momentum window, so slider/window changes re-rank instantly
// without a server round trip. Each row's `momentum` field is
// { '1m': {pct, score}, '5m': {...}, '15m': {...} } — all precomputed server-side.
export function withComposite(rows, weights, momentumWindow) {
  const total = weights.momentum + weights.volume + weights.technical + weights.orderBook || 1;
  const w = {
    momentum: weights.momentum / total,
    volume: weights.volume / total,
    technical: weights.technical / total,
    orderBook: weights.orderBook / total,
  };

  const withScores = rows.map((r) => {
    const mom = r.momentum?.[momentumWindow] ?? { pct: 0, score: 50 };
    return {
      ...r,
      momentumPct: mom.pct,
      momentumScore: mom.score,
      liveComposite:
        mom.score * w.momentum +
        r.volumeScore * w.volume +
        r.technicalScore * w.technical +
        r.orderBookScore * w.orderBook,
    };
  });

  withScores.sort((a, b) => b.liveComposite - a.liveComposite);
  withScores.forEach((r, i) => (r.liveRank = i + 1));
  return withScores;
}
