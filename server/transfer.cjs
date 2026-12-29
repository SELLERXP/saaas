const { Pool } = require("pg");
const tables = [
  "plans",
  "companies",
  "users",
  "sessions",
  "parcels",
  "events",
  "leads",
  "bills",
  "tickets",
  "positions",
  "outbox",
];
async function target() {
  const {
    WASSAL_DB_PROJECT: project,
    WASSAL_DB_REGION: region,
    WASSAL_DB_PASSWORD: password,
  } = process.env;
  if (!project || !password || !/^[a-z]+-[a-z]+-\d$/.test(region))
    throw Error("Incomplete database configuration");
  for (const n of [1, 0, 2, 3]) {
    const pool = new Pool({
      host: "aws-" + n + "-" + region + ".pooler.supabase.com",
      user: "wassal_app." + project,
      password,
      database: "postgres",
      port: 5432,
      ssl: {
        rejectUnauthorized: true,
        ca: require("node:fs").readFileSync(
          __dirname + "/supabase-ca.crt",
          "utf8",
        ),
      },
      max: 4,
      connectionTimeoutMillis: 7000,
      onConnect: async (c) => {
        await c.query("set search_path to wassal");
      },
    });
    pool.on("error", () => console.warn("Database client disconnected"));
    try {
      const {
        rows: [state],
      } = await pool.query("select * from wassal.transfer where id=1");
      if (state) return { pool, state };
    } catch (e) {
      console.warn("DB route", n, e.code || "unreachable");
    }
    await pool.end();
  }
  throw Error("Target unavailable");
}
async function copy(source, dest, schema) {
  const src = await source.connect();
  let dst;
  try {
    dst = await dest.connect();
    await dst.query("begin");
    const {
      rows: [state],
    } = await dst.query("select * from wassal.transfer where id=1 for update");
    if (!state.approved || state.completed)
      throw Error("Invalid transfer state");
    await src.query("begin isolation level repeatable read");
    await src.query("set local lock_timeout='5s'");
    await src.query("lock table " + tables.join(",") + " in share mode");
    await dst.query(schema);
    const counts = {};
    for (const t of tables) {
      const {
        rows: [{ data }],
      } = await src.query(
        "select coalesce(jsonb_agg(to_jsonb(a)),'[]')::text data from " +
          t +
          " a",
      );
      if (t === "plans") await dst.query("delete from plans");
      const { rowCount } = await dst.query(
        "insert into " +
          t +
          " select * from jsonb_populate_recordset(null::" +
          t +
          ",$1::jsonb)",
        [data],
      );
      const {
        rows: [{ ok }],
      } = await dst.query(
        "select (select count(*) from " +
          t +
          ")=jsonb_array_length($1::jsonb) and not exists (select value from jsonb_array_elements($1::jsonb) except all select to_jsonb(a) from " +
          t +
          " a) ok",
        [data],
      );
      if (!ok) throw Error("Copy mismatch");
      counts[t] = rowCount;
      if (["events", "leads", "bills", "tickets", "outbox"].includes(t))
        await dst.query(
          "select setval(pg_get_serial_sequence('" +
            t +
            "','id'),coalesce(max(id),1),max(id) is not null) from " +
            t,
        );
    }
    await dst.query(
      "update wassal.transfer set completed=true,counts=$1 where id=1",
      [counts],
    );
    await dst.query("commit");
  } finally {
    await src.query("rollback").catch(() => {});
    src.release(true);
    if (dst) dst.release(true);
  }
}
module.exports = { target, copy };
