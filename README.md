# Yantra Care Atlas

**Yantra Care Atlas** is an interactive, static-first technical architecture, business workflow, API, database, real-time event, and operations explorer for the complete **Yantra Care** ecosystem.

- **Public Showcase URL:** https://sanjivkumar09.github.io/Yantra-Care-Atlas/
- **Repository:** https://github.com/sanjivkumar09/Yantra-Care-Atlas

## Ecosystem Coverage

Analyzed directly from four independent read-only source repositories:

1. **Yantra Care (`yantra-care`)** — Main React 18 website, Admin Console, TEMS, Node.js Express API (`yantra-api`), dedicated background worker (`yantra-worker`), Socket.IO, MySQL, Redis, and Ubuntu/PM2/Nginx deployment scripts.
2. **Yantra Care Customer App (`yantra-care-flutter`)** — Flutter mobile & web app using Riverpod, GoRouter, Dio, Razorpay checkout & payment recovery, Socket.IO tracking, FCM, and YANI AI chat.
3. **Yantra Pro Technician App (`yantra-tech-flutter`)** — Flutter field app with KYC gating, multimedia inspections, Hive offline outbox sync, Engineering Knowledge Management Suite (EKMS), and approved-technician parts store.
4. **Yantra ERP (`yantra-erp`)** — Electron + React + TypeScript Express + Prisma desktop ERP for shopkeeper inventory, GST billing, double-entry accounting, technician-sale eligibility, and outbound HMAC WSS cloud tunnel connectivity.

## Key Capabilities

- **Architecture Explorer:** Interactive React Flow canvas with ELK.js hierarchical layouts, semantic zoom (L1–L3), upstream/downstream dependency tracing, focus mode, collapsible subsystems, saved local layouts, and resizable/bottom-sheet inspector.
- **Business Flow & Sequence Explorer:** 26 interactive workflows with step-by-step playback, realistic failure/recovery branches, Mermaid sequence diagrams, and state-machine views.
- **Technical Explorers:** Searchable API Explorer (728 public endpoints), interactive Database ERD Explorer (130 MySQL & Prisma entities distinguishing declared FKs from query-inferred relationships), Real-Time Event Explorer, and Source Code Evidence Explorer.
- **Operations & Resilience:** Infrastructure Explorer (API vs Worker split), Deployment & Rollback Pipeline, Security Architecture boundaries, and 13 client-side Failure Simulator scenarios.
- **Presentation & Export Studio:** 12-scene Presentation Mode plus real SVG, high-resolution PNG, JSON, Markdown, Print PDF, and standalone offline HTML exports.
- **Public vs Local Security Split:** Allowlist-based physical sanitizer and automated privacy checks prevent secrets, private IPs, local paths, or debug routes from entering public GitHub Pages artifacts.

## Quick Start

```bash
npm install
npm run dev
```

For full developer scanning, validation, and GitHub Pages deployment guides, see:
- [Developer Setup](docs/DEVELOPER_SETUP.md)
- [Public GitHub Pages Deployment](docs/PUBLIC_DEPLOYMENT.md)
- [Architecture Maintenance](docs/ARCHITECTURE_MAINTENANCE.md)
