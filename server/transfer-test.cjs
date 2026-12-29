const { Pool } = require("pg"),
  fs = require("fs");
async function run() {
  const connectionString = process.env.WASSAL_TEST_DB;
  if (!connectionString) throw Error("Provide a disposable database");
  const src = new Pool({ connectionString }),
    dest = new Pool({
      connectionString,
      onConnect: async (c) => {
        await c.query("set search_path to wassal");
      },
    });
  await src.query(
    "create schema wassal; create table wassal.transfer(id integer primary key,approved bool,completed bool,counts jsonb);insert into wassal.transfer values(1,true,false,null)",
  );
  await require("./transfer.cjs").copy(
    src,
    dest,
    fs.readFileSync(__dirname + "/schema.sql", "utf8"),
  );
  console.log((await dest.query("select * from transfer")).rows);
  await src.end();
  await dest.end();
}
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
