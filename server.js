import http from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { WebSocketServer } from 'ws';
import worker from './src/worker.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const pairContext = new AsyncLocalStorage();
const dbPath = process.env.DB_PATH || path.join(root, 'data', 'eskimi.sqlite');
await import('node:fs/promises').then(fs => fs.mkdir(path.dirname(dbPath), { recursive: true }));
const rawDb = new Database(dbPath);
rawDb.pragma('journal_mode = WAL');
rawDb.exec('CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY, value TEXT)');
const IOT_DB = {
  prepare(sql) {
    let params = [];
    return {
      bind(...values) { params = values; return this; },
      async all() { return { results: rawDb.prepare(sql).all(...params) }; },
      async run() { return rawDb.prepare(sql).run(...params); }
    };
  }
};

// The Worker code expects Cloudflare's WebSocketPair API. On Altare, the
// already-upgraded `ws` connection is injected as pair[1].
globalThis.WebSocketPair = class WebSocketPair {
  constructor() {
    const ws = pairContext.getStore();
    if (!ws) throw new Error('WebSocketPair used outside an upgrade request');
    if (!ws.accept) ws.accept = () => {};
    // Node ws represents the accepted server-side socket. The Worker
    // adapter uses the returned endpoint for the HTTP upgrade response
    // and the peer endpoint for relay I/O, so both map to the same ws.
    this[0] = ws;
    this[1] = ws;
  }
};

const env = { ...process.env, IOT_DB, RELAY_IP: process.env.RELAY_IP || '' };
const context = { waitUntil(promise) { Promise.resolve(promise).catch(err => console.error('background task:', err)); } };

async function toWebRequest(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const headers = new Headers(req.headers);
  const init = { method: req.method, headers };
  if (chunks.length && !['GET', 'HEAD'].includes(req.method)) {
    init.body = Buffer.concat(chunks);
    init.duplex = 'half';
  }
  const request = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, init);
  request.cf = { city: 'Unknown', country: 'Unknown', colo: 'Unknown' };
  return request;
}

const server = http.createServer(async (req, res) => {
  try {
    const request = await toWebRequest(req);
    const response = await worker.fetch(request, env, context);
    if (response?.webSocket) {
      res.writeHead(500); res.end('WebSocket upgrade bridge error'); return;
    }
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    if (response.body) {
      const body = Buffer.from(await response.arrayBuffer());
      res.end(body);
    } else res.end();
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Internal server error');
  }
});

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
server.on('upgrade', async (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, async ws => {
    try {
      const request = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, { headers: req.headers });
      request.cf = { city: 'Unknown', country: 'Unknown', colo: 'Unknown' };
      await pairContext.run(ws, async () => {
        const response = await worker.fetch(request, env, context);
        if (response?.webSocket !== ws) ws.close(1011, 'Worker did not accept the WebSocket');
      });
    } catch (error) {
      console.error('WebSocket worker error:', error);
      ws.close(1011, 'Internal error');
    }
  });
});

const port = Number(process.env.PORT || process.env.SERVER_PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`Eskimi listening on 0.0.0.0:${port}`));
