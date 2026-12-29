const http = require("node:http"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { spawn } = require("node:child_process");
const base = "http://127.0.0.1:4100/api/v1/";
function gateway(upstream = base) {
  const sessions = new Set();
  let count = 0;
  const timer = setInterval(() => (count = 0), 60000).unref();
  const server = http.createServer(async (req, res) => {
    const end = (code, data = "{}") => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(data);
    };
    try {
      const route = req.url.slice(8),
        login = route === "login";
      if (
        req.headers.origin ||
        !req.url.startsWith("/api/v1/") ||
        !(req.method === "GET"
          ? route === "dashboard"
          : req.method === "POST" &&
            /^(login|logout|position|parcels\/[a-f0-9-]{36}\/status)$/.test(
              route,
            ))
      )
        return end(404);
      const cookie = req.headers.cookie || "";
      if (login) {
        if (++count > 10) return end(429);
      } else if (!sessions.has(cookie)) return end(401);
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return end(413);
      }
      const r = await fetch(upstream + route, {
        method: req.method,
        redirect: "error",
        headers: {
          "content-type": "application/json",
          cookie: login ? "" : cookie,
        },
        body: body || undefined,
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) return end(r.status);
      const result = await r.json();
      if (login) {
        const issued = r.headers.get("set-cookie")?.split(";")[0];
        if (!/^wdz=[a-f0-9]{64}$/.test(issued)) return end(403);
        if (result.role !== "driver") {
          await fetch(upstream + "logout", {
            method: "POST",
            headers: { cookie: issued, "content-type": "application/json" },
            body: "{}",
          });
          return end(403);
        }
        sessions.add(issued);
        setTimeout(() => sessions.delete(issued), 43200000).unref();
        res.setHeader(
          "Set-Cookie",
          issued + "; Secure; HttpOnly; Path=/; SameSite=Strict",
        );
      }
      if (route === "logout") sessions.delete(cookie);
      end(200, JSON.stringify(result));
    } catch {
      end(502);
    }
  });
  return server.on("close", () => clearInterval(timer));
}
async function main() {
  if ((await fetch(base + "dashboard").catch(() => null))?.status !== 401)
    throw Error("Start WASSAL first and keep it running (port 4100).");
  const exe = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "wassal-")),
    "cloudflared.exe",
  );
  console.log("Downloading Cloudflare Tunnel for Windows x64...");
  const r = await fetch(
    "https://github.com/cloudflare/cloudflared/releases/download/2026.12.2/cloudflared-windows-amd64.exe",
  );
  const bytes = Buffer.from(await r.arrayBuffer());
  if (
    crypto.createHash("sha256").update(bytes).digest("hex") !==
    "6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264"
  )
    throw Error("Download verification failed");
  fs.writeFileSync(exe, bytes, { flag: "wx" });
  const server = gateway();
  server.listen(0, "127.0.0.1", () => {
    const child = spawn(exe, [
      "tunnel",
      "--no-autoupdate",
      "--protocol",
      "http2",
      "--url",
      "http://127.0.0.1:" + server.address().port,
    ]);
    let shown = false;
    function show(data) {
      const url = String(data).match(
        /https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i,
      )?.[0];
      if (url && !shown) {
        shown = true;
        console.log(
          "\nWASSAL DRIVER URL\n" +
            url +
            "\n\nKeep this window open. Ctrl+C to stop.",
        );
      }
      if (String(data).includes(" ERR ")) console.error(String(data));
    }
    child.stderr.on("data", show);
    child.stdout.on("data", show);
    process.once("SIGINT", () => child.kill());
    child.on("error", console.error);
    child.on("close", () => {
      server.close();
      fs.rmSync(exe, { force: true });
      console.log("Tunnel closed.");
    });
  });
}
module.exports = gateway;
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
