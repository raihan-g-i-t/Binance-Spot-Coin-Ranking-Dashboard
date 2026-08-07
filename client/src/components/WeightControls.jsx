const FIELDS = [
  { key: 'momentum', label: 'Momentum' },
  { key: 'volume', label: 'Volume spike' },
  { key: 'technical', label: 'Technical (RSI/MACD/EMA)' },
  { key: 'orderBook', label: 'Order book imbalance' },
];

export default function WeightControls({ weights, onChange, momentumWindow, momentumWindows, onMomentumWindowChange }) {
  return (
    <div className="weight-controls">
      {FIELDS.map(({ key, label }) => (
        <label className="weight-field" key={key}>
          <span className="weight-label">
            <span className="weight-label-text">
              {label}
              {key === 'momentum' && momentumWindows.length > 0 && (
                <span className="window-toggle">
                  {momentumWindows.map((w) => (
                    <button
                      key={w.key}
                      type="button"
                      className={`window-btn ${momentumWindow === w.key ? 'active' : ''}`}
                      onClick={() => onMomentumWindowChange(w.key)}
                    >
                      {w.label}
                    </button>
                  ))}
                </span>
              )}
            </span>
            <span className="weight-value">{weights[key]}</span>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            value={weights[key]}
            onChange={(e) => onChange({ ...weights, [key]: Number(e.target.value) })}
          />
        </label>
      ))}
    </div>
  );
}
