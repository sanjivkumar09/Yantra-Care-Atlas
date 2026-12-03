# Changelog

## v1.0.0 — Initial Stable Release

First production-ready release of **Yantra Care Atlas**, documenting the complete 4-repository Yantra Care ecosystem.

### Highlights & Verified Architecture

- **Enterprise 5-Workspace Experience:** Consolidated navigation across **System Map**, **Business Flows**, **Technical Reference**, **Infrastructure**, and **Presentation**, featuring Light default and Charcoal Dark themes and clean progressive disclosure.
- **C4 Ecosystem & Subsystem Maps:** Clean C4 boundary zones (`Customer Experience`, `Technician Operations`, `Administration`, `Hosting & Delivery`, `ERP & Commerce`, `Core Platform`, `Background Processing`, `Data & Persistence`, `External Integrations`), non-overlapping hierarchical ELK layouts, Business / Technical / Hidden edge labels, search drill-down, Back/Forward breadcrumbs, node drag persistence, and 2-column vertical mobile adaptation.
- **Multi-Branch BPMN Process Engine (`28` workflows):** Comprehensive end-to-end Service Lifecycle and ERP Technician-Store Commerce journeys, gateway conditional/exception/recovery branches, playback with Follow camera + manual-pan release, and transparent branch-origin attribution (`Verified` explicit vs `Inferred` keyword match vs `Unresolved`).
- **Technical & Operations Intelligence:** `57` curated nodes, `45` aggregated/direct edges, `55` public allowlisted API contracts (`739` scanned endpoints in Local Edition), `130` MySQL/Prisma database entities with domain-focused FK/query ERD, `17` real-time channels, `13` failure impact scenarios, and `12` presentation scenes.
- **Export Studio:** Vector `.svg`, raster `.png`, `.json`, `.md`, and self-contained offline `.html` exports tested in zero-network Chromium contexts.
- **Deny-by-Default Security & CI/Pages Automation:** Strictly allowlisted public snapshot generation (`tools/sanitizers/publicSanitizer.ts`), repository-wide privacy scanner (`tools/validators/privacyCheck.ts`) including `.map` source-map checks and redacted CI reporting, 15 Vitest unit checks, and Playwright Chromium verification across 7 desktop/tablet/mobile viewports.

### Known Limitations

- Production bundle includes lazy-loaded diagramming libraries (`mermaid`, `elkjs`, `katex`, `cytoscape`) resulting in an `elkLayout` chunk above Vite's 900 kB size warning; initial System Map rendering remains lazy and fast (`~800ms` locally) without eagerly fetching diagram vendor chunks not yet opened.
- Live runtime production telemetry (live concurrent ERP WSS tunnel counts, CPU/RAM gauges) is intentionally omitted; capacity figures reflect documented static configuration limits.
