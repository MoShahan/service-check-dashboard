import { useEffect, useState } from 'react';

import { checkHealth } from './api';

type Connection = 'loading' | 'connected' | 'unavailable';

export default function App() {
  const [connection, setConnection] = useState<Connection>('loading');

  useEffect(() => {
    const controller = new AbortController();

    async function checkConnection() {
      try {
        const healthy = await checkHealth(controller.signal);
        if (!controller.signal.aborted) setConnection(healthy ? 'connected' : 'unavailable');
      } catch {
        if (!controller.signal.aborted) setConnection('unavailable');
      }
    }

    void checkConnection();
    return () => controller.abort();
  }, []);

  return (
    <main className="shell">
      <section className="welcome" aria-labelledby="page-title">
        <p className="eyebrow">Operations console</p>
        <h1 id="page-title">Service Usage Dashboard</h1>
        <p className="description">A workspace for monitoring service traffic and reliability.</p>
        <p className={`status status--${connection}`} role="status">
          <span className="status-dot" aria-hidden="true" />
          {connection === 'loading'
            ? 'Checking API connection'
            : connection === 'connected'
              ? 'API connected'
              : 'API unavailable'}
        </p>
      </section>
    </main>
  );
}
