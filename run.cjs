const { spawn } = require("node:child_process");
const api = spawn(process.execPath, ["server/main.cjs"], { stdio: "inherit" });
const ui = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), process.argv[2], ...(process.argv[2] === "dev" ? ["--webpack"] : [])],
  { stdio: "inherit" },
);
for (const p of [ui, api])
  p.on("exit", (code) => {
    ui.kill();
    api.kill();
    process.exit(code || 0);
  });
