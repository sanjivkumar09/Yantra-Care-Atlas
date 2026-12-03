# Developer Setup & Local Edition Guide

## Prerequisites

- Node.js `>= 20` (verified on Node.js 24)
- npm `>= 10`
- Local read-only clones of the four Yantra Care repositories (only required when re-running `atlas:scan` / `atlas:generate`).

## 1. Configure Local Repository Paths

Copy the example configuration (never commit `atlas.config.json` — it is gitignored):

```bash
cp atlas.config.example.json atlas.config.json
```

Edit `atlas.config.json` with your local filesystem paths to:
- `yantra-care`
- `yantra-care-flutter`
- `yantra-tech-flutter`
- `yantra-erp`

## 2. Scan & Generate Snapshots

```bash
npm run atlas:scan      # Scans all 4 repos read-only and writes private scan report
npm run atlas:generate  # Builds data/private/atlas.local.json + sanitized data/public/atlas.public.json
npm run atlas:validate  # Validates Zod schema, referential integrity, and public privacy rules
npm run atlas:diff      # Compares snapshots
```

## 3. Run Local Developer Edition vs Public Preview

```bash
# Local Developer Edition (includes local source line ranges & private metadata if generated)
npm run dev:local
npm run build:local

# Public Sanitized Edition (identical to GitHub Pages build)
npm run dev
npm run build:public
```

## 4. Run Automated Tests

```bash
npm test          # Vitest unit & privacy tests
npm run test:e2e  # Playwright browser verification (requires built dist/)
```
