# Eskimi Altare — migration starter

This repository is a **migration starter**, not a working port of the Eskimi backend yet.

## Included
- `src/cloudflare-worker.original.js`: a copy of the current Cloudflare Worker source, preserved unchanged for porting.
- `public/dashboard.html`: current dashboard UI.
- `public/subscription.html`: current subscription UI.
- `server.js`: a minimal Node.js HTTP server with `/health`, `/dashboard`, and `/subscription` routes.
- `package.json`: Node.js start script.

## Important compatibility note
The original Worker imports `cloudflare:sockets` and uses Cloudflare-specific runtime features/bindings (including D1 and Worker request handling). Those APIs are not automatically available in a normal Node.js container. Therefore the original Worker has **not** been wired into `server.js`; core API/subscription routes are intentionally disabled rather than returning misleading or broken responses.

## Run locally
Requires Node.js 20 or newer:

```bash
npm start
```

Then test:
- `/health`
- `/dashboard`
- `/subscription`

## Next migration work
1. Replace `cloudflare:sockets` with a Node-compatible socket implementation while preserving TLS/WebSocket behavior.
2. Port D1 access to a supported SQL database and migrate schema/data.
3. Port Worker environment bindings, WebSocket handling, and scheduled/background tasks.
4. Adapt all dashboard and subscription API routes.
5. Test subscription output and QR generation before switching production traffic.

Do not point real users to this starter until the migration and tests are complete.
