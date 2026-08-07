import { useMemo, useState } from 'react';
import { useRankings } from './hooks/useRankings.js';
import WeightControls from './components/WeightControls.jsx';
import CoinTable from './components/CoinTable.jsx';
import { withComposite } from './utils/composite.js';
import './App.css';

const DEFAULT_WEIGHTS = { momentum: 25, volume: 25, technical: 25, orderBook: 25 };

const STATUS_LABEL = {
  live: 'Live',
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
};

export default function App() {
  const { rankings, momentumWindows, lastUpdate, status } = useRankings();
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [momentumWindow, setMomentumWindow] = useState('5m');

  const ranked = useMemo(
    () => withComposite(rankings, weights, momentumWindow),
    [rankings, weights, momentumWindow]
  );

  return (
    <div className="app">
      <header className="app-header">
        <div className="title-block">
          <h1>Binance Spot Ranking Dashboard</h1>
          <p className="subtitle">Live USDT pairs, ranked by momentum, volume spikes, technicals, and order-book pressure.</p>
        </div>
        <div className="stat-tiles">
          <div className="stat-tile">
            <span className="stat-label">Status</span>
            <span className={`stat-value status-${status}`}>
              <span className="status-dot" /> {STATUS_LABEL[status]}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Pairs tracked</span>
            <span className="stat-value">{rankings.length}</span>
          </div>
        </div>
      </header>

      <section className="controls-panel">
        <WeightControls
          weights={weights}
          onChange={setWeights}
          momentumWindow={momentumWindow}
          momentumWindows={momentumWindows}
          onMomentumWindowChange={setMomentumWindow}
        />
      </section>

      <main>
        <CoinTable rows={ranked} lastUpdate={lastUpdate} />
      </main>

      <footer className="app-footer">
        Informational only — not financial advice. Rankings are derived from public Binance market data and can lag or
        misfire; verify before trading.
      </footer>
    </div>
  );
}
