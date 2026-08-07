import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import { startFeed } from './binanceFeed.js';
import { getAllSymbolStates } from './store.js';
import { computeRankings } from './ranking.js';
import { BROADCAST_INTERVAL_MS, MOMENTUM_WINDOWS } from './config.js';

const momentumWindowsMeta = MOMENTUM_WINDOWS.map(({ key, label }) => ({ key, label }));

const PORT = process.env.PORT || 8787;

const app = express();
app.get('/health', (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) client.send(msg);
  }
}

async function main() {
  const symbolList = await startFeed();

  setInterval(() => {
    if (wss.clients.size === 0) return;
    const rankings = computeRankings(getAllSymbolStates());
    broadcast({ type: 'snapshot', at: Date.now(), momentumWindows: momentumWindowsMeta, rankings });
  }, BROADCAST_INTERVAL_MS);

  wss.on('connection', (ws) => {
    console.log(`[ws] client connected (${wss.clients.size} total)`);
    ws.send(
      JSON.stringify({
        type: 'snapshot',
        at: Date.now(),
        momentumWindows: momentumWindowsMeta,
        rankings: computeRankings(getAllSymbolStates()),
      })
    );
    ws.on('close', () => console.log(`[ws] client disconnected (${wss.clients.size} total)`));
  });

  server.listen(PORT, () => {
    console.log(`[http] listening on :${PORT} (tracking ${symbolList.length} symbols)`);
  });
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
