const { spawn } = require("node:child_process");
if (process.env.RENDER_EXTERNAL_URL && !process.env.PUBLIC_ORIGIN)
  process.env.PUBLIC_ORIGIN = process.env.RENDER_EXTERNAL_URL;
const dev = process.argv[2] === "dev";
const apiPort = Number(process.env.API_PORT || 4100);
const children = [];
function launch(args, env) {
  const child = spawn(process.execPath, args, { stdio: "inherit", env });
  children.push(child);
  child.on("exit", (code) => {
    for (const other of children) if (other !== child) other.kill();
    process.exit(code || 0);
  });
}
launch(["server/main.cjs"], { ...process.env, WASSAL_DEMO: "" });
const web = {
  ...process.env,
  NEXT_PUBLIC_DEMO: dev ? "yes" : "no",
  API_PORT: String(apiPort),
};
for (const key of ["OWNER_PASSWORD", "OWNER_EMAIL", "DATABASE_URL"])
  delete web[key];
for (const key of Object.keys(web))
  if (/^(WASSAL_DB_|WA_|TWILIO_|MESSAGE_KEY|AUTO_MESSAGES)/.test(key))
    delete web[key];
if (dev)
  launch(["server/main.cjs"], {
    ...web,
    WASSAL_DEMO: "isolated",
    DATA_DIR: "memory://",
    API_PORT: String(apiPort + 1),
  });
launch(
  [
    require.resolve("next/dist/bin/next"),
    process.argv[2],
    ...(dev ? ["--webpack", "--hostname", "127.0.0.1"] : []),
  ],
  web,
);
if (dev && process.env.WASSAL_OPEN === "1") {
  const url = "http://127.0.0.1:" + Number(process.env.PORT || 3000) + "/demo";
  async function open() {
    for (let i = 0; i < 150; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        const r = await fetch(
          "http://127.0.0.1:" + (apiPort + 1) + "/api/v1/dashboard",
        );
        if (r.status !== 401) continue;
        const ui = await fetch(url);
        if (!ui.ok) continue;
        console.log("WASSAL DZ: " + url);
        if (process.platform === "win32")
          spawn("cmd.exe", ["/d", "/c", "start", url], {
            stdio: "ignore",
          }).unref();
        return;
      } catch {}
    }
    console.log("Open " + url + " once the API is ready.");
  }
  open();
}
