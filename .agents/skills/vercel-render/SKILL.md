---
name: vercel-render
description: Configure or troubleshoot this dashboard's local Vite proxy, Vercel frontend build, Render API startup, health checks, deployment URLs and CORS allowlist.
---

# Trace the frontend-to-API connection

Follow the [ESLint-only default](../../../AGENTS.md#routine-checks) for routine edits. Run the build or deployment checks below only when explicitly requested.

Use the repository root for both npm workspace builds. Compare the actual host settings with [vercel.json](../../../vercel.json), [render.yaml](../../../render.yaml) and [.env.example](../../../.env.example). Keep example domains out of live configuration.

## Follow the failing request

1. **Local development.** With hosted variables unset, `npm run dev` serves Vite on port 5173. Check that `/api/health` returns the same healthy JSON through Vite and directly from Express on `PORT` (default 3001). `npm start` builds and serves the combined local app.
2. **Vercel.** Build the client workspace and publish only `dist/client`. Check the browser request URL against [the base URL resolver](../../../client/api-base.ts). Set `VITE_API_BASE_URL` to the Render HTTPS URL with an optional `/api` suffix. Rebuild after changes. Check Production and Preview settings separately.
3. **Render.** Build the server workspace and start with `npm run serve`. Check the assigned port, `0.0.0.0` binding, dataset availability and `/api/health`. The React page belongs on Vercel. A 404 from the Render root can be expected.
4. **Browser access.** Compare the requesting page's origin with `CLIENT_ORIGIN` on Render. Supply the exact HTTPS origin without a path. Add trusted previews individually to the comma-separated `PREVIEW_ORIGINS` list and restart the service. Keep the allowlist specific.

If the API works directly but fails in the UI, inspect the browser's final URL, response type and `Access-Control-Allow-Origin`. HTML from the static host usually indicates a missing or incorrect API base. An API that just woke from idle may need time to respond.

Use the [deployment checklist](../../../README.md#deployment) to verify the production Vercel URL when available. Configuration work alone does not authorize publishing, changing remote settings or creating hosted resources.
