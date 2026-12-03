import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Cpu, Database, Globe, HardDrive, Layers, Server, Shield } from 'lucide-react';
import { atlasSnapshot } from '../../data/snapshotLoader';
import { useAtlasStore } from '../../stores/useAtlasStore';

const INFRA_LAYERS = [
  {
    title: 'Edge, DNS & Static Web Hosting',
    icon: Globe,
    items: [
      { id: 'infra-cloudflare', name: 'Cloudflare DNS & Edge TLS', detail: 'Terminates HTTPS/WSS for public web & API domains and shields origin.' },
      { id: 'infra-vercel', name: 'Vercel Frontend Hosting', detail: 'Serves static Vite/React website, SEO pages, and rewrites /api/* & /socket.io/* to origin.' },
      { id: 'infra-nginx', name: 'Nginx Reverse Proxy', detail: 'Gzip compression, 7d /uploads/ static cache, 60s HTTP timeout, 86400s WebSocket upgrades for Socket.IO & /tunnel/v1.' },
    ],
  },
  {
    title: 'Process Isolation: API vs Dedicated Worker (PM2)',
    icon: Server,
    items: [
      { id: 'api-core', name: 'yantra-api (PM2 Fork)', detail: '768MB V8 heap limit · 12 primary + 4 store MySQL pool · DISABLE_CRONS=true so crons never double-run.' },
      { id: 'worker-core', name: 'yantra-worker (PM2 Fork)', detail: '384MB V8 heap limit · 4 primary + 2 store MySQL pool · Owns SEO, Backup, Reminder & Store Reservation Expiry crons + 10s Redis heartbeat.' },
      { id: 'app-yantra-erp', name: 'Yantra ERP Backend (Separate)', detail: 'Independent Electron + TypeScript Express + Prisma process on shopkeeper machines; connects outbound over WSS /tunnel/v1.' },
    ],
  },
  {
    title: 'Data, Cache & Off-SSD Backup Storage',
    icon: Database,
    items: [
      { id: 'db-mysql-primary', name: 'MySQL 8.0 (yantra_care)', detail: 'Authoritative relational storage (22-connection total Yantra Care pool ceiling out of 151 max_connections).' },
      { id: 'infra-redis', name: 'Authenticated Redis', detail: 'Token revocation, user_sec_state cache, distributed cron locks, yc:worker:status heartbeat (45s TTL), and Socket.IO bridge.' },
      { id: 'infra-backup-storage', name: 'Off-SSD Backup Volume', detail: 'Dedicated HDD mountpoint storing compressed mysqldump archives + SHA-256 checksums.' },
    ],
  },
];

export function InfrastructureExplorerPage() {
  const navigate = useNavigate();
  const { selectNode } = useAtlasStore();

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--yc-blue)]" /> Infrastructure Topology
          </h1>
          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
            Configured production process boundaries, reverse proxy routing, database pool budgets, and storage layout. Figures reflect documented configuration budgets at snapshot{' '}
            <span className="font-mono text-[11.5px] text-[var(--text-primary)]">
              {atlasSnapshot.generatedAt}
            </span>
            , not live server telemetry.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/infrastructure?tab=deployment')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--yc-brand)] text-white text-[12px] font-medium hover:opacity-95"
        >
          View Deployment Pipeline <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* API vs Worker Explicit Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-lg border border-[var(--border-subtle)] border-l-4 border-l-[var(--yc-blue)] bg-[var(--bg-surface)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[13.5px] text-[var(--text-primary)] flex items-center gap-2">
              <Server className="w-4 h-4 text-[var(--yc-blue)]" /> yantra-api Process
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-panel)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              DISABLE_CRONS=true
            </span>
          </div>
          <ul className="text-xs text-[var(--text-secondary)] space-y-1 list-disc list-inside">
            <li>Handles customer, technician, admin &amp; TEMS REST traffic</li>
            <li>Hosts Socket.IO real-time server &amp; WebSocket TunnelBroker (/tunnel/v1)</li>
            <li>Verifies Razorpay payments &amp; webhooks</li>
            <li>Budgeted: 768 MB V8 heap, 12 primary + 4 store DB connections</li>
          </ul>
        </div>

        <div className="p-4 rounded-lg border border-[var(--border-subtle)] border-l-4 border-l-[var(--yc-orange)] bg-[var(--bg-surface)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[13.5px] text-[var(--text-primary)] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--yc-orange)]" /> yantra-worker Process
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-panel)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              forceLeader: true
            </span>
          </div>
          <ul className="text-xs text-[var(--text-secondary)] space-y-1 list-disc list-inside">
            <li>Owns 4 scheduled tasks: DB Backups, Warranty Reminders, Store Reservation Expiry, SEO Ping</li>
            <li>Publishes heartbeat to Redis key <code className="font-mono">yc:worker:status</code> every 10s (45s TTL)</li>
            <li>Refuses boot if authenticated Redis readiness fails</li>
            <li>Budgeted: 384 MB V8 heap, 4 primary + 2 store DB connections</li>
          </ul>
        </div>
      </div>

      {/* Infrastructure Layers */}
      <div className="space-y-4">
        {INFRA_LAYERS.map((layer) => {
          const Icon = layer.icon;
          return (
            <div key={layer.title} className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 text-[var(--yc-blue)]" /> {layer.title}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {layer.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">{item.name}</div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">{item.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        selectNode(item.id);
                        navigate('/architecture');
                      }}
                      className="text-left text-[11px] text-[var(--yc-blue)] hover:underline inline-flex items-center gap-1"
                    >
                      Inspect node <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* External Integrations */}
      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-purple-400" /> External Integrations
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          {atlasSnapshot.nodes
            .filter((n) => n.layer === 'external')
            .map((ext) => (
              <button
                key={ext.id}
                type="button"
                onClick={() => {
                  selectNode(ext.id);
                  navigate('/architecture');
                }}
                className="text-left p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-purple-400"
              >
                <div className="font-semibold text-[var(--text-primary)]">{ext.name}</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{ext.shortDescription}</div>
              </button>
            ))}
        </div>
      </div>

      <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[11px] text-[var(--text-muted)] flex items-center gap-2">
        <Shield className="w-4 h-4 shrink-0 text-[var(--yc-blue)]" />
        Public build excludes internal IP addresses, filesystem usernames, SSH/Tailscale addresses, and environment secrets.
      </div>
    </div>
  );
}
