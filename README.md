# Eskimi — Altare Node.js port

This repository adapts the Eskimi Cloudflare Worker to a Node.js service for Altare.

## Runtime
- Node.js 22 or newer
- `npm install`
- `npm start`
- Listens on `0.0.0.0:$PORT` (Altare provides `PORT`)

## What was adapted
- Cloudflare `cloudflare:sockets` TCP connector -> Node `net` streams.
- Cloudflare D1 `IOT_DB` binding -> local SQLite `data/eskimi.sqlite` (`better-sqlite3`).
- Cloudflare `WebSocketPair` upgrade -> `ws` server bridge.
- GitHub dashboard/subscription/Tailwind asset fetch -> local files under `public/`.

## Important
This is a compatibility port, not a claim of production validation. Test login, settings persistence, subscription generation and VLESS/Trojan WebSocket connectivity before moving real users. The original source is preserved at `src/cloudflare-worker.original.js`.

Set a persistent disk/volume for `data/eskimi.sqlite`; otherwise database data may be lost if the host replaces the container. Do not publish `.env` or API keys.
