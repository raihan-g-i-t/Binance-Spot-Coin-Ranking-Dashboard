export default function Meter({ value, size = 'sm' }) {
  const pct = Math.max(0, Math.min(100, value ?? 0));
  const height = size === 'lg' ? 10 : 6;
  return (
    <div className="meter" style={{ height }}>
      <div className="meter-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
