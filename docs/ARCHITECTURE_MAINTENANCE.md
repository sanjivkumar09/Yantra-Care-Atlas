# Architecture Maintenance Guide

## Updating Architecture Documentation

1. Keep the four source repositories read-only; never modify them from Atlas scripts.
2. When new routes, Prisma models, SQL migrations, or Socket.IO events are added to any of the four repositories:
   - Run `npm run atlas:generate` to re-scan with Acorn AST + SQL/Prisma/Dart parsers.
   - Review `data/public/analysis-report.json` and `npm run atlas:diff`.
3. For new high-level architectural nodes, edges, workflows, or failure scenarios:
   - Update `data/curated/nodesAndEdges.ts`, `data/curated/workflows.ts`, or `data/curated/operationsAndPresentation.ts`.
   - Attach verified `sourceRefs` and mark unverified/hypothetical items explicitly.
4. Run `npm run atlas:validate && npm test && npm run build:public` before pushing `data/public/` updates.
