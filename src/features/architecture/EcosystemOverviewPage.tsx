import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Flame,
  GitBranch,
  Layers,
  Network,
  Radio,
  Server,
  ShieldCheck,
  Smartphone,
  Store,
  Wrench,
} from 'lucide-react';
import { atlasSnapshot, getAtlasEdition } from '../../data/snapshotLoader';
import { useAtlasStore } from '../../stores/useAtlasStore';

export function EcosystemOverviewPage() {
  const navigate = useNavigate();
  const { selectNode } = useAtlasStore();
  const edition = getAtlasEdition();
  const wordmarkSrc = `${import.meta.env.BASE_URL}branding/yc-logo.png`;

  const apps = [
    {
      id: 'app-customer-flutter',
      title: 'Customer App & Web Portal',
      subtitle: 'Doorstep Repair Discovery, Booking, Razorpay, Tracking & YANI AI',
      color: 'border-sky-500/40',
      icon: Smartphone,
      facts: ['Flutter + Riverpod + GoRouter', 'React 18 SEO Portal on Vercel', 'Server-enforced district serviceability'],
    },
    {
      id: 'app-tech-flutter',
      title: 'Yantra Pro Technician App',
      subtitle: 'KYC Gate, Field Jobs, Offline Hive Outbox, EKMS & Parts Store',
      color: 'border-orange-500/40',
      icon: Wrench,
      facts: ['Approved-technician exclusive store', 'Hive offline queue auto-sync', 'Engineering schematics & pinouts'],
    },
    {
      id: 'app-admin-panel',
      title: 'Admin Console & TEMS',
      subtitle: 'Dispatch, Final Bill Authority, District Pricing & Technician KYC',
      color: 'border-indigo-500/40',
      icon: ShieldCheck,
      facts: ['Role-based /admin/api & /api/tems', 'District Manager territory controls', 'Audit-logged operational actions'],
    },
    {
      id: 'app-yantra-erp',
      title: 'Yantra ERP (Shopkeeper Store)',
      subtitle: 'Electron + Express + Prisma Inventory, Accounting & Cloud Tunnel',
      color: 'border-teal-500/40',
      icon: Store,
      facts: ['42-model workspace Prisma DB', 'Zero-port HMAC WSS tunnel client', 'Publishes eligible technician-only items'],
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-3 bg-white rounded-md px-3 py-1.5 border border-slate-200 w-fit">
            <img src={wordmarkSrc} alt="Yantra Care official wordmark" className="h-7 object-contain" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-[var(--text-primary)]">
            Yantra Care Atlas — Living System Architecture
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Evidence-backed interactive engineering blueprint mapping the complete Yantra Care ecosystem across
            four production repositories ({edition === 'local' ? 'Local Developer Edition' : 'Sanitized Public Edition'}).
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/architecture')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0E395B] hover:bg-[#1D6FA5] text-white text-xs font-semibold transition-colors"
          >
            <Network className="w-4 h-4" />
            Open Architecture Canvas
          </button>
          <button
            type="button"
            onClick={() => navigate('/workflows')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] hover:border-[var(--yc-blue)] text-xs font-semibold"
          >
            <GitBranch className="w-4 h-4 text-[var(--yc-blue)]" />
            Explore 26 Business Flows
          </button>
        </div>
      </div>

      {/* Verified Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Architecture Nodes', value: atlasSnapshot.nodes.length, icon: Layers, to: '/architecture' },
          { label: 'Verified Connections', value: atlasSnapshot.edges.length, icon: Network, to: '/architecture' },
          { label: 'API Endpoints', value: atlasSnapshot.endpoints.length, icon: Server, to: '/api' },
          { label: 'Database Entities', value: atlasSnapshot.tables.length, icon: Database, to: '/database' },
          { label: 'Business Workflows', value: atlasSnapshot.workflows.length, icon: GitBranch, to: '/workflows' },
          { label: 'Failure Scenarios', value: atlasSnapshot.failureScenarios.length, icon: Flame, to: '/simulator' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => navigate(stat.to)}
              className="text-left p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] transition-colors"
            >
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span className="text-[11px]">{stat.label}</span>
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-[var(--text-primary)]">{stat.value}</div>
            </button>
          );
        })}
      </div>

      {/* Four Applications Grid */}
      <div>
        <h2 className="text-sm font-semibold font-display text-[var(--text-primary)] mb-3">
          Core Ecosystem Applications &amp; Isolation Boundaries
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {apps.map((app) => {
            const Icon = app.icon;
            return (
              <div
                key={app.id}
                className={`p-4 rounded-xl border bg-[var(--bg-surface)] ${app.color} flex flex-col justify-between gap-3`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center justify-center">
                        <Icon className="w-4 h-4 text-[var(--yc-blue)]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold font-display text-[var(--text-primary)]">{app.title}</h3>
                        <p className="text-xs text-[var(--text-secondary)]">{app.subtitle}</p>
                      </div>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1">
                    {app.facts.map((f) => (
                      <li key={f} className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      selectNode(app.id);
                      navigate('/architecture');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--yc-blue)] hover:underline"
                  >
                    Inspect in Graph <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verified Repositories */}
      <div>
        <h2 className="text-sm font-semibold font-display text-[var(--text-primary)] mb-3">
          Analyzed Source Repositories
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {atlasSnapshot.repositories.map((repo) => (
            <div
              key={repo.id}
              className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-xs text-[var(--text-primary)]">{repo.name}</div>
                <span className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] font-mono text-[10.5px] text-[var(--yc-blue)]">
                  {repo.commitHash} ({repo.branch})
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{repo.role}</p>
              <div className="flex flex-wrap gap-1.5">
                {repo.techStack.map((t) => (
                  <span key={t} className="px-1.5 py-0.5 rounded bg-[var(--bg-panel)] text-[10.5px] font-mono text-[var(--text-muted)]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Explorer Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { title: 'Real-Time & Events', desc: 'Socket.IO rooms, Redis bridge, WSS tunnel & FCM', to: '/events', icon: Radio },
          { title: 'Security Boundaries', desc: 'Fail-closed Redis revocation, HMAC & KEK isolation', to: '/security', icon: ShieldCheck },
          { title: 'Failure Simulator', desc: 'Simulate 13 outage & recovery scenarios safely', to: '/simulator', icon: Flame },
          { title: 'Export Studio', desc: 'Export SVG, PNG, JSON, Markdown, PDF & HTML', to: '/export', icon: Layers },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => navigate(card.to)}
              className="text-left p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--yc-blue)] transition-colors space-y-1"
            >
              <div className="flex items-center gap-2 font-semibold text-xs text-[var(--text-primary)]">
                <Icon className="w-4 h-4 text-[var(--yc-blue)]" />
                {card.title}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{card.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
