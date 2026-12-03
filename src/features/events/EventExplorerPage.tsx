import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Radio, Search } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';

export function EventExplorerPage() {
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return atlasSnapshot.events.filter((ev) => {
      if (channelFilter !== 'all' && ev.channelType !== channelFilter) return false;
      if (q) {
        return (
          ev.name.toLowerCase().includes(q) ||
          ev.publisher.toLowerCase().includes(q) ||
          ev.subscriber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query, channelFilter]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold font-display text-[var(--text-primary)] flex items-center gap-2">
            <Radio className="w-4 h-4 text-purple-400" /> Event &amp; Real-Time Communication Explorer
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Asynchronous Socket.IO rooms, Redis pub/sub bridge, HMAC WSS ERP tunnel RPCs, and Firebase FCM pushes.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter event..."
              className="w-36 bg-transparent outline-none"
            />
          </div>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            aria-label="Filter by channel type"
            className="px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <option value="all">All Channels ({atlasSnapshot.events.length})</option>
            <option value="socketio">Socket.IO</option>
            <option value="wss_tunnel">ERP WSS Tunnel</option>
            <option value="redis_pubsub">Redis Pub/Sub</option>
            <option value="fcm_push">Firebase FCM Push</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((ev) => (
          <div
            key={ev.id}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <code className="text-sm font-mono font-bold text-[var(--yc-blue)]">{ev.name}</code>
              <span className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[10.5px]">
                {ev.channelType} · {ev.direction}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded bg-[var(--bg-panel)]">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Publisher</div>
                <div className="font-medium mt-0.5">{ev.publisher}</div>
              </div>
              <div className="p-2 rounded bg-[var(--bg-panel)]">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">Subscriber</div>
                <div className="font-medium mt-0.5">{ev.subscriber}</div>
              </div>
            </div>
            <div className="space-y-1 text-[var(--text-secondary)]">
              <div><strong>Trigger:</strong> {ev.trigger}</div>
              <div><strong>Payload:</strong> <code className="font-mono text-[11px]">{ev.payloadShape}</code></div>
              <div><strong>Auth Boundary:</strong> {ev.authBoundary}</div>
              <div><strong>Retry / Recovery:</strong> {ev.retryBehavior}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
