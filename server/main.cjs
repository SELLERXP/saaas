require("reflect-metadata");
const { NestFactory } = require("@nestjs/core"),
  { Module } = require("@nestjs/common");
const {
    randomUUID: id,
    randomBytes,
    createHash,
    scrypt,
    timingSafeEqual,
  } = require("node:crypto"),
  { z } = require("zod");
const hash = (x) => createHash("sha256").update(x).digest("hex"),
  token = () => randomBytes(32).toString("hex");
const derive = (p, s) => require("node:util").promisify(scrypt)(p, s, 64);
const str = z.string().trim().min(1).max(120),
  email = z.string().trim().email().max(180).toLowerCase();
const credentials = z.object({ email, password: z.string().min(10).max(128) });
function check(ok, status = 403) {
  if (!ok) throw Object.assign(Error(), { status });
}
async function start() {
  if (
    process.env.RENDER === "true" &&
    !process.env.DATABASE_URL &&
    !process.env.WASSAL_DB_PROJECT
  )
    throw Error("Render requires DATABASE_URL");
  const demo = process.env.WASSAL_DEMO === "isolated";
  if (
    demo &&
    (process.env.DATABASE_URL || process.env.DATA_DIR !== "memory://")
  )
    throw Error("Demo requires isolated memory storage");

  const schema = require("fs").readFileSync(__dirname + "/schema.sql", "utf8");
  const migration = require("./transfer.cjs");
  const remote =
    !demo && process.env.WASSAL_DB_PROJECT ? await migration.target() : null;
  let paused = false,
    active = 0,
    working = false;
  if (remote && !remote.state.completed && !process.env.DATABASE_URL)
    throw Error("Source unavailable");
  let current = remote?.state.completed
    ? remote.pool
    : process.env.DATABASE_URL
      ? new (require("pg").Pool)({ connectionString: process.env.DATABASE_URL })
      : new (require("@electric-sql/pglite").PGlite)(
          process.env.DATA_DIR || ".local-db",
        );
  const db = {
    query: (...args) => current.query(...args),
    connect: () => current.connect(),
    transaction: (fn) => current.transaction(fn),
  };
  await db.query("select 1");
  for (const sql of schema.split(";")) if (sql.trim()) await db.query(sql);
  if (remote && !remote.state.completed) {
    const poll = setInterval(async () => {
      if (paused) return;
      try {
        if (
          !(
            await remote.pool.query(
              "select approved from wassal.transfer where id=1",
            )
          ).rows[0].approved
        )
          return;
        clearInterval(poll);
        paused = true;
        while (active || working) await new Promise((r) => setTimeout(r, 100));
        const old = current;
        await migration.copy(old, remote.pool, schema);
        current = remote.pool;
        paused = false;
        old.end().catch(() => {});
        console.log("Database transfer complete");
      } catch (e) {
        console.error("Transfer stopped", e.code || "check failed");
        if (paused) process.exit(1);
      }
    }, 5000);
  }
  const rows = async (sql, ...params) => (await db.query(sql, params)).rows;
  const one = async (...a) => (await rows(...a))[0];
  async function account(data, role, company) {
    const { email, password } = credentials.parse(data),
      salt = token();
    return one(
      "insert into users values($1,$2,$3,$4,$5,$6) returning id",
      id(),
      company,
      email,
      str.parse(data.name),
      role,
      salt + ":" + (await derive(password, salt)).toString("hex"),
    );
  }
  if (
    !demo &&
    process.env.OWNER_PASSWORD &&
    !(await one("select id from users where role='owner'"))
  )
    await account(
      {
        name: "Wassal",
        email: process.env.OWNER_EMAIL,
        password: process.env.OWNER_PASSWORD,
      },
      "owner",
      null,
    );
  const messages = require("./messaging.cjs")(process.env, demo);
  const { share, track } = require("./tracking.cjs");
  const clearPosition = () =>
    rows(
      "delete from positions where updated<now()-interval '60 seconds' or not exists(select 1 from parcels where driver=positions.driver and status='transit')",
    );
  await clearPosition();
  setInterval(
    () =>
      paused || clearPosition().catch(() => console.warn("GPS cleanup failed")),
    30000,
  ).unref();
  if (!demo) {
    setInterval(async () => {
      if (working || paused) return;
      working = true;
      try {
        await messages.tick(one);
      } catch {
        console.warn("Outbox unavailable");
      } finally {
        working = false;
      }
    }, 1500).unref();
  }
  const importOrders = require("./import.cjs")({
    db,
    id,
    token,
    hash,
    check,
    messages,
  });
  const roles = demo
    ? await require("./demo.cjs")({ account, rows, id, token })
    : null;
  class Api {}
  Module({})(Api);
  const app = await NestFactory.create(Api, { logger: false });
  const express = require("express");
  app.use("/api/v1/health", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.method !== "HEAD")
      return res.sendStatus(405);
    try {
      await db.query("select 1");
      res.json({ service: "wassal-dz", ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });
  app.use(
    "/api/v1",
    require("express-rate-limit").rateLimit({ windowMs: 60000, limit: 600 }),
    express.json({ limit: "2mb" }),
    async (req, res) => {
      res.set("Cache-Control", "no-store");
      if (paused) return res.status(503).json({ error: 503 });
      active++;
      try {
        let b = req.body || {},
          send = (x) => res.json(x || { ok: true }),
          path = req.path.split("/"),
          [, route, key, action] = path,
          post = req.method === "POST";
        try {
          check(post || req.method === "GET", 405);
          if (post && req.headers.origin)
            check(
              new URL(req.headers.origin).host ===
                (req.headers["x-forwarded-host"] || req.headers.host),
            );
          if (post) check(req.is("application/json"), 415);
          if (req.headers.authorization) {
            check(post && req.path === "/parcels/import");
            const digest = hash(
              req.headers.authorization.replace(/^Bearer /, ""),
            );
            const company = await one(
              "select id from companies where import_key=$1 and active",
              digest,
            );
            check(company, 401);
            return send(await importOrders(company.id, b, false, digest));
          }
          if (post && route === "demo") {
            await rows(
              "insert into leads(name,email) values($1,$2)",
              str.parse(b.name),
              email.parse(b.email),
            );
            return send();
          }
          const cookieName = demo
            ? "wdz_demo_" +
              z
                .enum(["owner", "admin", "driver"])
                .parse(req.headers["x-demo-view"] || "admin")
            : "wdz";
          if (post && route === "sample-recipient" && demo) {
            const admin = await one(
              "select company from users where email=$1",
              roles.admin.email,
            );
            return send(
              await importOrders(
                admin.company,
                {
                  customer: "Yasmina K.",
                  city: "Hydra",
                  address: "Alger",
                  phone: "0555000085",
                  amount: 2400,
                },
                true,
              ),
            );
          }
          if (post && route === "switch" && demo) {
            b = roles[z.enum(["admin", "owner", "driver"]).parse(b.role)];
            route = "login";
          }
          if (post && route === "register") {
            const c = id();
            credentials.parse(b);
            await rows(
              "insert into companies(id,name) values($1,$2)",
              c,
              str.parse(b.name),
            );
            try {
              await account(b, "admin", c);
            } catch (e) {
              await rows("delete from companies where id=$1", c);
              throw e;
            }
          }
          if (post && ["register", "login"].includes(route)) {
            const auth = credentials.parse(b),
              user = await one(
                "select * from users where email=$1",
                auth.email,
              );
            const [salt, digest] = user?.password.split(":") || [
              token(),
              "00".repeat(64),
            ];
            check(
              timingSafeEqual(
                await derive(auth.password, salt),
                Buffer.from(digest, "hex"),
              ) && user,
              401,
            );
            const s = token();
            await rows(
              "insert into sessions values($1,$2,now()+interval '12 hours')",
              hash(s),
              user.id,
            );
            res.cookie(demo ? "wdz_demo_" + user.role : cookieName, s, {
              httpOnly: true,
              sameSite: "lax",
              secure: process.env.SECURE_COOKIE === "true",
              path: "/",
              maxAge: 43200000,
            });
            return send({ role: user.role });
          }
          if (route === "track" && !post && key)
            return send(await track({ one, check, digest: hash(key) }));
          if (route === "location" && key) {
            const where =
              "token=$1 and expires>now() and status='waiting' and company in (select id from companies where active and (expires is null or expires>=current_date))";
            if (!post) {
              const info = await one(
                "select ref,city,address,(select name from companies where id=company) as name from parcels where " +
                  where,
                hash(key),
              );
              check(info, 410);
              return send(info);
            }
            const p = z
              .object({
                lat: z.number().min(18).max(38),
                lng: z.number().min(-9).max(12),
                accuracy: z.number().nonnegative().optional(),
                note: z.string().max(500).default(""),
                consent: z.literal(true),
              })
              .parse(b);
            const tracking = token();
            const result = await one(
              "update parcels set tracking_hash=$6,tracking_until=now()+interval '48 hours',lat=$2,lng=$3,accuracy=$4,note=$5,consent=now(),token=null,status='ready' where " +
                where +
                " returning id",
              hash(key),
              p.lat,
              p.lng,
              p.accuracy ?? null,
              p.note,
              hash(tracking),
            );
            check(result, 410);
            return send({ link: "/track/" + tracking });
          }
          const sh = hash(
            req.headers.cookie?.match(
              new RegExp("(?:^|; )" + cookieName + "=([^;]+)"),
            )?.[1] || "",
          );
          const u = await one(
            "select u.id,u.name,u.role,u.email,u.zone,u.available,u.company,c.name as brand,c.channel,c.plan,c.cap,c.expires::text,c.trial,(c.active and (c.expires is null or c.expires>=current_date)) as active from users u join sessions s on s.uid=u.id left join companies c on c.id=u.company where s.hash=$1 and s.expires>now()",
            sh,
          );
          check(u, 401);
          if (route === "position" && post)
            return send(await share({ one, rows, check, u, b }));
          if (route === "channel" && post) {
            check(
              u.role === "admin" &&
                u.active &&
                [...messages.channels, "off"].includes(b.channel),
            );
            await rows(
              "update companies set channel=$1 where id=$2",
              b.channel,
              u.company,
            );
            return send();
          }
          if (route === "logout" && post) {
            if (u.role === "driver")
              await rows("delete from positions where driver=$1", u.id);
            await rows("delete from sessions where hash=$1", sh);
            res.clearCookie(cookieName);
            return send();
          }
          const operation = await require("./operations.cjs")({
            u,
            b,
            route,
            key,
            rows,
            one,
            check,
            post,
            account,
            id,
          });
          if (operation) {
            if (route === "dashboard" && u.role === "admin") {
              operation.channels = messages.channels;
              operation.messages = await rows(
                "select o.id,p.ref,o.channel,o.state,o.created from outbox o join parcels p on p.id=o.parcel where o.company=$1 order by o.id desc limit 50",
                u.company,
              );
              operation.positions = u.active
                ? await rows(
                    "select v.driver,v.lat,v.lng,v.accuracy,v.updated,d.name from positions v join users d on v.driver=d.id where v.company=$1 and d.available and v.updated>now()-interval '60 seconds' and exists(select 1 from parcels p where p.driver=d.id and p.status='transit')",
                    u.company,
                  )
                : [];
            }
            if (route === "availability" && !b.available)
              await rows(
                "delete from positions where driver=$1 and company=$2",
                key,
                u.company,
              );
            return send(operation);
          }
          const c = u.company,
            admin = u.role === "admin";
          check(
            post &&
              (u.active ||
                (!admin &&
                  action === "status" &&
                  ["delivered", "failed"].includes(b.status))),
          );
          if (route === "drivers" && admin)
            return send(await account(b, "driver", c));
          check(route === "parcels", 404);
          const t = token(),
            link = "/location/" + t;
          if (admin && !key) return send(await importOrders(c, b, true));
          if (admin && key === "import") return send(await importOrders(c, b));
          if (admin && key === "key") {
            const secret = b.revoke ? null : "wdz_" + token();
            await rows(
              "update companies set import_key=$2 where id=$1",
              c,
              secret ? hash(secret) : null,
            );
            return send({ secret });
          }
          z.uuid().parse(key);
          let updated;
          if (admin && action === "location-request")
            updated = await one(
              "update parcels set token=$3,expires=now()+interval '48 hours' where id=$1 and company=$2 and status='waiting' returning id",
              key,
              c,
              hash(t),
            );
          if (admin && action === "assign")
            updated = await one(
              "update parcels set driver=$3,status='assigned',stop_no=null,reason=null where id=$1 and company=$2 and status in ('ready','assigned','failed') and exists(select 1 from users where id=$3 and company=$2 and role='driver' and available) returning id",
              key,
              c,
              z.uuid().parse(b.driver),
            );
          if (!admin && action === "status") {
            const status = z
              .enum(["transit", "delivered", "failed"])
              .parse(b.status);
            updated = await one(
              "update parcels set status=$4,reason=$5,paid=$6 where id=$1 and company=$2 and driver=$3 and status=$7 returning id",
              key,
              c,
              u.id,
              status,
              status === "failed" ? str.parse(b.reason) : null,
              status === "delivered" && z.literal(true).parse(b.paid),
              status === "transit" ? "assigned" : "transit",
            );
          }
          check(updated, 409);
          if (action === "location-request")
            await messages.enqueue(rows, c, u.channel, [
              { id: key, secret: hash(t), link },
            ]);
          if (action === "status" && b.status !== "transit")
            await clearPosition();
          await rows(
            "insert into events(company,actor,parcel,event) values($1,$2,$3,$4)",
            c,
            u.id,
            key,
            action === "status" ? b.status : action,
          );
          return send(action === "location-request" ? { link } : undefined);
        } catch (e) {
          const code =
            e instanceof z.ZodError
              ? 400
              : e.code === "23505"
                ? 409
                : e.status || 500;
          if (code === 500) console.error(e.message);
          res.status(code).json({ error: code });
        }
      } finally {
        active--;
      }
    },
  );
  await app.listen(Number(process.env.API_PORT || 4100), "127.0.0.1");
  console.log("API ready");
}
start();
