export function formatPrice(v) {
  if (v == null || Number.isNaN(v)) return '—';
  if (v >= 1000) return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (v >= 1) return v.toLocaleString(undefined, { maximumFractionDigits: 4 });
  if (v >= 0.01) return v.toLocaleString(undefined, { maximumFractionDigits: 6 });
  return v.toPrecision(4);
}

export function formatPct(v, digits = 2) {
  if (v == null || Number.isNaN(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(digits)}%`;
}

export function formatCompact(v) {
  if (v == null || Number.isNaN(v)) return '—';
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(v);
}

export function formatRatio(v) {
  if (v == null || Number.isNaN(v)) return '—';
  return `${v.toFixed(2)}x`;
}

export function formatTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString();
}
