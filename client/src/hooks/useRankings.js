import { useEffect, useRef, useState } from 'react';

function wsUrl() {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws`;
}

// Connects to the backend ranking feed and keeps the latest snapshot in state,
// reconnecting automatically if the connection drops.
export function useRankings() {
  const [rankings, setRankings] = useState([]);
  const [momentumWindows, setMomentumWindows] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting
  const attemptRef = useRef(0);

  useEffect(() => {
    let ws;
    let closedByUs = false;
    let timer;

    function connect() {
      setStatus((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));
      ws = new WebSocket(wsUrl());

      ws.onopen = () => {
        attemptRef.current = 0;
        setStatus('live');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'snapshot') {
            setRankings(msg.rankings);
            setLastUpdate(msg.at);
            if (msg.momentumWindows?.length) setMomentumWindows(msg.momentumWindows);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (closedByUs) return;
        setStatus('reconnecting');
        const delay = Math.min(15000, 1000 * 2 ** attemptRef.current++);
        timer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      closedByUs = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, []);

  return { rankings, momentumWindows, lastUpdate, status };
}
