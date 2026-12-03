# Architecture Maintenance Guide

## Updating Architecture Documentation

1. Keep the four source repositories read-only; never modify them from Atlas scripts.
2. When new routes, Prisma models, SQL migrations, or Socket.IO events are added to any of the four repositories:
   - Run `npm run atlas:generate` to re-scan with Acorn AST + SQL/Prisma/Dart parsers.
   - Review `data/public/analysis-report.json` and `npm run atlas:diff`.
3. For new high-level architectural nodes, edges, workflows, or failure scenarios:
   - Update `data/curated/nodesAndEdges.ts`, `data/curated/workflows.ts`, or `data/curated/operationsAndPresentation.ts`.
   - Attach high-level capability provenance in tracked `data/curated/` files (keeping raw local paths and restricted internal routes strictly inside Local Developer Edition), and mark unverified/inferred items explicitly.
4. Run `npm run atlas:validate && npm test && npm run build:public` before pushing `data/public/` updates.
