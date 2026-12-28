// Run with Node 24 from the old project directory after stopping the old process.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawnSync, spawn } = require("node:child_process");
const { createServer } = require("node:net");
const windows = process.platform === "win32";
const root = path.join(os.homedir(), "WASSAL-DZ");
function run(binary, args, options = {}) {
  const r = spawnSync(binary, args, { stdio: "inherit", ...options });
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error(binary + " failed");
}
async function ensureFree(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.on("error", () =>
      reject(
        Error("Port " + port + " busy. Stop the old app with Ctrl+C first."),
      ),
    );
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}
async function main() {
  if (Number(process.versions.node.split(".")[0]) < 22)
    throw Error("Install Node.js 24");
  for (const port of [3000, 4100, 4101]) await ensureFree(port);
  fs.mkdirSync(root, { recursive: true });
  const work = fs.mkdtempSync(path.join(root, "release-"));
  const url =
    "https://github.com/SELLERXP/saaas/archive/refs/heads/wassal-core.zip";
  const zip = path.join(work, "source.zip");
  console.log("Downloading WASSAL DZ...");
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error("GitHub HTTP " + response.status);
  fs.writeFileSync(zip, Buffer.from(await response.arrayBuffer()));
  if (windows)
    run(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath .\\source.zip -DestinationPath .",
      ],
      { cwd: work },
    );
  else run("unzip", ["-q", zip], { cwd: work });
  const folder = path.join(work, "saaas-wassal-core");
  if (!fs.existsSync(path.join(folder, "package-lock.json")))
    throw Error("Invalid archive");
  run(windows ? "npm.cmd" : "npm", ["ci", "--no-audit", "--no-fund"], {
    cwd: folder,
    shell: windows,
  });
  const data = path.join(root, "data");
  const old = path.resolve(".local-db");
  if (
    !fs.existsSync(data) &&
    fs.existsSync(path.join(old, "PG_VERSION")) &&
    fs.existsSync("server/schema.sql") &&
    fs.existsSync("package.json") &&
    JSON.parse(fs.readFileSync("package.json", "utf8")).name === "wassal-dz"
  ) {
    console.log("Copying previous data from " + old);
    const temp = path.join(work, "previous-data");
    fs.cpSync(old, temp, { recursive: true, errorOnExist: true, force: false });
    fs.renameSync(temp, data);
  }
  console.log("Local data: " + data);
  fs.writeFileSync(path.join(root, "current.txt"), folder);
  if (windows)
    fs.writeFileSync(
      path.join(root, "START.cmd"),
      '@echo off\r\nset "DATA_DIR=%~dp0data"\r\nset "DATABASE_URL="\r\nset "PORT=3000"\r\nset "API_PORT=4100"\r\nset "WASSAL_OPEN=1"\r\nset /p WASSAL_PATH=<"%~dp0current.txt"\r\ncd /d "%WASSAL_PATH%" || exit /b 1\r\nnode run.cjs dev\r\npause\r\n',
    );
  const child = spawn(process.execPath, ["run.cjs", "dev"], {
    cwd: folder,
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: "3000",
      API_PORT: "4100",
      DATABASE_URL: "",
      DATA_DIR: data,
      WASSAL_OPEN: "1",
    },
  });
  child.on("exit", (code) => (process.exitCode = code || 0));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
