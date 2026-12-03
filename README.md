# Yantra Care Atlas

**Yantra Care Atlas** (`v1.0.0`) is an interactive enterprise technical architecture, BPMN business-process, API contract, database ERD, real-time event, and operations explorer for the **Yantra Care** platform.

- **Public Showcase:** https://sanjivkumar09.github.io/Yantra-Care-Atlas/
- **Repository:** https://github.com/sanjivkumar09/Yantra-Care-Atlas

## Ecosystem Coverage

Built strictly from read-only static analysis and curated architecture specifications across four independent repositories:

1. **Yantra Care (`yantra-care`)** — Main React 18 website & PWA, Admin & District Portal, TEMS Governance Console, Express REST API (`yantra-api`), dedicated cron worker (`yantra-worker`), Socket.IO real-time service, MySQL 8.0, Redis, and automated Ubuntu deployment/rollback scripts.
2. **Yantra Care Customer App (`yantra-care-flutter`)** — Customer mobile & web application (Riverpod, GoRouter, Dio, Razorpay checkout + payment recovery, Socket.IO tracking, FCM push alerts, and YANI AI diagnostic triage).
3. **Yantra Pro Technician App (`yantra-tech-flutter`)** — Field-service mobile app featuring TEMS KYC gating, multimedia job inspections, Hive offline outbox replay, Engineering Knowledge Management Suite (EKMS), and approved-technician spare-parts procurement.
4. **Yantra ERP (`yantra-erp`)** — Independent Electron + React + TypeScript Express + Prisma desktop ERP for shopkeeper inventory, GST invoicing, accounting, technician-sale eligibility, and outbound HMAC-SHA256 WSS tunnel synchronization.

## Workspaces & Verified Capabilities (`v1.0.0`)

Consolidated into five enterprise workspaces (Light default & Dark Charcoal themes):

1. **System Map** (`57` public architecture nodes, `45` relationships) — C4 boundary Overview (`Overview`, `Modules`, `Technical Detail`), interactive subsystem drill-down, Back/Forward navigation, Business / Technical / Hidden connector labels, drag persistence, upstream/downstream focus highlighting, `Ctrl+K` global command palette, and responsive vertical mobile layout.
2. **Business Flows** (`28` workflows) — Interactive multi-branch BPMN swimlanes and vertical layouts with stage-by-stage playback, Follow camera (with manual-pan release), Mermaid Sequence & State diagrams, honest branch-origin provenance (`Verified`, `Inferred`, `Unresolved`), and progressive-disclosure Inspector.
3. **Technical Reference** — Searchable Public API Contracts (`55` allowlisted public capabilities in public build; full route inventory in Local Developer Edition), Database & ERD Explorer (`130` MySQL & Prisma entities distinguishing declared FKs from query-inferred links), Real-Time Events (`17` Socket.IO / Redis / WSS / FCM channels), Source Evidence, and Security Boundaries (`6` layers).
4. **Infrastructure** — Process-split Runtime Topology (`yantra-api` vs `yantra-worker`), Deployment & Rollback Pipeline (`5` stages), Failure Simulator (`13` interactive failure scenarios), and Reliability & Recovery reference.
5. **Presentation** — `12`-scene Guided Walkthrough with speaker notes, Light/Dark slide toggle, keyboard navigation (`ArrowLeft` / `ArrowRight`), plus **Export Studio** supporting real vector `.svg`, high-resolution `.png`, JSON, Markdown, and offline-capable standalone `.html` exports.

## Security & Public vs. Local Edition Split

- **Deny-by-Default Public Snapshot:** Public builds (`VITE_ATLAS_EDITION=public`) strip local source paths, controller symbols, line numbers, debug routes, internal administrative endpoints, RFC1918/Tailscale IPs, and secrets using an allowlist sanitizer ([publicSanitizer.ts](tools/sanitizers/publicSanitizer.ts)).
- **Automated Repository Privacy Gate:** [privacyCheck.ts](tools/validators/privacyCheck.ts) scans `data/public/`, `data/curated/`, `dist/`, `src/`, `docs/`, `tools/`, `tests/`, and root config files, catches nested `.map` source maps, and redacts any matched secrets or restricted identifiers in CI logs.
- **Local Developer Edition:** Configure private local paths in gitignored `atlas.config.json` and run `npm run dev:local` or `npm run build:local` for full local AST path inspection.

## Quick Start

```bash
npm install
npm run dev
```

## Verification Commands

```bash
npm run atlas:validate  # Validate schema & referential integrity of public snapshot
npm run typecheck       # Run strict TypeScript checks
npm test                # Run Vitest unit, BPMN evidence & privacy tests
npm run build:public    # Build public bundle + run repository-wide privacy:check
npm run test:e2e        # Run Playwright Chromium interaction, responsive & export tests
```

## Documentation

- [Developer Setup](docs/DEVELOPER_SETUP.md)
- [Public GitHub Pages Deployment](docs/PUBLIC_DEPLOYMENT.md)
- [Architecture Maintenance](docs/ARCHITECTURE_MAINTENANCE.md)
- [Release Notes (v1.0.0)](CHANGELOG.md)
