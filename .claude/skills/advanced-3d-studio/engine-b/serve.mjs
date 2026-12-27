#!/usr/bin/env node
// Servidor HTTP local, sem dependências nem serviços externos.   uso: node serve.mjs [pasta=public] [--port 8080] [--lan]
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const a = process.argv.slice(2), pi = a.indexOf("--port"), port = pi >= 0 ? +a[pi + 1] : 8080, dir = a.find((v, i) => !v.startsWith("--") && i !== pi + 1 || (pi < 0 && !v.startsWith("--"))), root = path.resolve(dir || path.join(path.dirname(fileURLToPath(import.meta.url)), "public")), host = a.includes("--lan") ? "0.0.0.0" : "127.0.0.1";
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".ktx2": "image/ktx2", ".png": "image/png", ".webp": "image/webp", ".hdr": "application/octet-stream", ".bin": "application/octet-stream", ".svg": "image/svg+xml" };
if (!fs.existsSync(path.join(root, "index.html"))) { console.error(`serve: não há index.html em ${root}`); process.exit(66); }
http.createServer((q, r) => {
  let p; try { p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname))); } catch { r.writeHead(400).end(); return; }
  if (p !== root && !p.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
  fs.stat(p, (e, s) => { if (!e && s.isDirectory()) { p = path.join(p, "index.html"); try { s = fs.statSync(p); } catch { e = 1; } } if (e) { r.writeHead(404).end("404"); return; }
    const tag = `"${s.size}-${s.mtimeMs | 0}"`, h = { "content-type": T[path.extname(p)] || "application/octet-stream", etag: tag, "cache-control": "no-cache" }; if (q.headers["if-none-match"] === tag) { r.writeHead(304, h).end(); return; }
    r.writeHead(200, { ...h, "content-length": s.size }); q.method === "HEAD" ? r.end() : fs.createReadStream(p).pipe(r); });
}).on("error", e => { console.error(e.code === "EADDRINUSE" ? `serve: porta ${port} ocupada; use --port` : e); process.exit(1); }).listen(port, host, () => console.log(`Mundo em http://localhost:${port}   (Ctrl+C encerra)`));
