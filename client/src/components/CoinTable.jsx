import { useMemo, useState } from 'react';
import Meter from './Meter.jsx';
import { formatPrice, formatPct, formatCompact, formatRatio } from '../utils/format.js';
import { binanceChartUrl } from '../utils/links.js';

const COLUMNS = [
  { key: 'liveRank', label: '#', align: 'right' },
  { key: 'symbol', label: 'Coin', align: 'left' },
  { key: 'lastPrice', label: 'Price', align: 'right' },
  { key: 'priceChangePercent24h', label: '24h %', align: 'right' },
  { key: 'momentumScore', label: 'Momentum', align: 'left' },
  { key: 'volumeScore', label: 'Volume', align: 'left' },
  { key: 'rsi', label: 'RSI', align: 'right' },
  { key: 'technicalScore', label: 'Technical', align: 'left' },
  { key: 'orderBookScore', label: 'Order book', align: 'left' },
  { key: 'liveComposite', label: 'Score', align: 'left' },
];

function DeltaText({ value, digits = 2 }) {
  if (value == null || Number.isNaN(value)) return <span className="muted">—</span>;
  const cls = value > 0 ? 'delta-good' : value < 0 ? 'delta-bad' : 'muted';
  const arrow = value > 0 ? '▲' : value < 0 ? '▼' : '';
  return (
    <span className={cls}>
      {arrow} {formatPct(value, digits)}
    </span>
  );
}

export default function CoinTable({ rows, lastUpdate }) {
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(50);
  const [sort, setSort] = useState({ key: 'liveRank', dir: 1 });

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    let out = q ? rows.filter((r) => r.symbol.includes(q) || r.baseAsset.includes(q)) : rows;
    out = [...out].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av - bv) * sort.dir;
    });
    return out;
  }, [rows, search, sort]);

  const visible = limit === 0 ? filtered : filtered.slice(0, limit);

  function toggleSort(key) {
    setSort((prev) => (prev.key === key ? { key, dir: -prev.dir } : { key, dir: key === 'liveRank' ? 1 : -1 }));
  }

  return (
    <div className="table-panel">
      <div className="table-toolbar">
        <input
          className="search-input"
          placeholder="Filter by symbol…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="limit-group">
          {[25, 50, 100, 0].map((n) => (
            <button
              key={n}
              className={`limit-btn ${limit === n ? 'active' : ''}`}
              onClick={() => setLimit(n)}
            >
              {n === 0 ? 'All' : `Top ${n}`}
            </button>
          ))}
        </div>
        <span className="row-count">
          {visible.length} / {filtered.length} pairs · updated {lastUpdate ? new Date(lastUpdate).toLocaleTimeString() : '—'}
        </span>
      </div>

      <div className="table-scroll">
        <table className="coin-table">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  style={{ textAlign: c.align }}
                  onClick={() => toggleSort(c.key)}
                  className={sort.key === c.key ? 'sorted' : ''}
                >
                  {c.label}
                  {sort.key === c.key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
                </th>
              ))}
              <th className="no-sort">Chart</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.symbol}>
                <td className="num muted">{r.liveRank}</td>
                <td className="symbol-cell">
                  <span className="symbol-main">{r.baseAsset}</span>
                  <span className="symbol-quote muted">/USDT</span>
                </td>
                <td className="num tabular">{formatPrice(r.lastPrice)}</td>
                <td className="num tabular">
                  <DeltaText value={r.priceChangePercent24h} />
                </td>
                <td>
                  <div className="score-cell">
                    <Meter value={r.momentumScore} />
                    <span className="score-sub muted">{formatPct(r.momentumPct)}</span>
                  </div>
                </td>
                <td>
                  <div className="score-cell">
                    <Meter value={r.volumeScore} />
                    <span className="score-sub muted">{formatRatio(r.volumeSpikeRatio)}</span>
                  </div>
                </td>
                <td className="num tabular">{r.rsi != null ? r.rsi.toFixed(1) : '—'}</td>
                <td>
                  <div className="score-cell">
                    <Meter value={r.technicalScore} />
                  </div>
                </td>
                <td>
                  <div className="score-cell">
                    <Meter value={r.orderBookScore} />
                    <span className="score-sub muted">{formatPct((r.bidAskImbalance || 0) * 100, 0)}</span>
                  </div>
                </td>
                <td>
                  <div className="score-cell">
                    <Meter value={r.liveComposite} size="lg" />
                    <span className="score-sub bold">{r.liveComposite.toFixed(1)}</span>
                  </div>
                </td>
                <td>
                  <a
                    className="chart-btn"
                    href={binanceChartUrl(r.baseAsset)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Open ${r.baseAsset}/USDT chart on Binance`}
                  >
                    Chart ↗
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <div className="empty-state">No pairs match “{search}”.</div>}
      </div>
    </div>
  );
}
