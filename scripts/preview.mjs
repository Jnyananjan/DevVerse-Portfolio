// Preview only locally built, publishable files; never serve the repository itself.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat, realpath } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.DEVVERSE_PREVIEW_PORT ?? "8000");
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid preview port.");
execFileSync(process.execPath, [fileURLToPath(new URL("build.mjs", import.meta.url))], { cwd: root, stdio: "inherit" });
const base = await realpath(resolve(root, "dist"));
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};
const inside = path => path === base || path.startsWith(base + sep);
const server = createServer(async (request, response) => {
  const reply = (status, message) => {
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(message);
  };
  if (!["GET", "HEAD"].includes(request.method)) return reply(405, "Method not allowed");
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(request.headers.host ?? "")) return reply(403, "Local preview only");
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname.includes("\\") || pathname.includes("\0") || pathname.split("/").some(part => part.startsWith("."))) return reply(404, "Not found");
    let target = resolve(base, "." + pathname);
    if (!inside(target)) return reply(404, "Not found");
    if ((await stat(target)).isDirectory()) {
      if (!pathname.endsWith("/")) {
        response.writeHead(302, { Location: pathname + "/" });
        return response.end();
      }
      target = resolve(target, "index.html");
    }
    target = await realpath(target);
    if (!inside(target) || !(await stat(target)).isFile()) return reply(404, "Not found");
    const contentType = types[extname(target)];
    if (!contentType) return reply(404, "Not found");
    response.writeHead(200, {
      "Content-Type": contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"
    });
    if (request.method === "HEAD") return response.end();
    const stream = createReadStream(target);
    stream.on("error", () => response.destroy());
    stream.pipe(response);
  } catch {
    if (!response.headersSent) return reply(404, "Not found");
    response.destroy();
  }
});
server.on("error", error => {
  console.error(error.code === "EADDRINUSE" ? "Port already in use. Stop the other preview and try again." : error.message);
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => console.log("Local preview: http://127.0.0.1:" + server.address().port + " — press Ctrl+C to stop."));
