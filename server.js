import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const ROOT = process.cwd();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  // Basic health endpoint for validating the Altare app container.
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({
      app: "eskimi-altare",
      status: "starter",
      workerPorted: false,
      note: "Cloudflare Worker APIs have not yet been ported to Node.js."
    }));
    return;
  }

  // Keep the existing UI files available for inspection during migration.
  if (url.pathname === "/" || url.pathname === "/dashboard") {
    try {
      const html = await readFile(path.join(ROOT, "public/dashboard.html"));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500);
      res.end("Dashboard file missing");
    }
    return;
  }

  if (url.pathname === "/subscription") {
    try {
      const html = await readFile(path.join(ROOT, "public/subscription.html"));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    } catch {
      res.writeHead(500);
      res.end("Subscription file missing");
    }
    return;
  }

  // Do not pretend that the Cloudflare-specific Worker is already compatible.
  res.writeHead(501, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({
    error: "not_migrated",
    message: "Eskimi core routes still depend on Cloudflare Workers APIs and are not enabled in this starter."
  }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Eskimi Altare starter listening on ${PORT}`);
});
