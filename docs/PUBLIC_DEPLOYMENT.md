# Public GitHub Pages Deployment Guide

Yantra Care Atlas is configured for zero-backend static hosting on GitHub Pages at:
`https://sanjivkumar09.github.io/Yantra-Care-Atlas/`

## Build & Routing Configuration

- `vite.config.ts` sets `base: '/Yantra-Care-Atlas/'` for public builds (`VITE_ATLAS_EDITION=public`).
- Routing uses `HashRouter` so direct route URLs, browser refreshes, and deep links always resolve cleanly on static hosting.
- Assets in `public/branding/` load via `${import.meta.env.BASE_URL}`.

## Enabling GitHub Actions for GitHub Pages

1. Push this independent repository (`Yantra-Care-Atlas`) to `https://github.com/sanjivkumar09/Yantra-Care-Atlas` on branch `master`.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow `.github/workflows/pages.yml` runs automatically on pushes to `master` or manual `workflow_dispatch`:
   - Validates `data/public/atlas.public.json`
   - Runs `npm run typecheck` and `npm test`
   - Runs `npm run build:public` + `npm run privacy:check` on `dist/`
   - Runs Playwright browser verification (`npm run test:e2e`) before uploading Pages artifact
   - Uploads and deploys the static artifact to GitHub Pages.

## Security Rules for Public Commits

- Never commit `atlas.config.json` or `data/private/`.
- Always run `npm run privacy:check` after regenerating `data/public/atlas.public.json`.
- Never configure runtime production API URLs or GitHub tokens in the public bundle.
