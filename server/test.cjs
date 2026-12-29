const { test } = require("node:test"),
  assert = require("node:assert/strict");
test("recipient consent, isolation, dispatch and COD", async (t) => {
  const proc = require("child_process").spawn(
    process.execPath,
    ["server/main.cjs"],
    {
      env: {
        ...process.env,
        AUTO_MESSAGES: "",
        WASSAL_DEMO: "",
        DATABASE_URL: process.env.WASSAL_TEST_DB || "",
        API_PORT: 4141,
        DATA_DIR: "memory://",
        OWNER_EMAIL: "owner@example.com",
        OWNER_PASSWORD: "only-for-tests",
      },
    },
  );
  t.after(() => proc.kill());
  proc.stderr.pipe(process.stderr);
  await new Promise((resolve, reject) => {
    proc.stdout.once("data", resolve);
    proc.on("exit", reject);
  });
  async function call(cookie, path, data, status = 200) {
    const r = await fetch("http://127.0.0.1:4141/api/v1/" + path, {
      headers: {
        ...(cookie.startsWith("wdz_")
          ? { authorization: "Bearer " + cookie }
          : { cookie }),
        "content-type": "application/json",
      },
      method: data ? "POST" : "GET",
      body: JSON.stringify(data),
    });
    const body = await r.json();
    assert.equal(r.status, status, path + JSON.stringify(body));
    return { ...body, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  }
  assert.equal((await call("", "health")).service, "wassal-dz");
  const auth = (name) => ({
    name,
    email: name + "@example.com",
    password: "only-for-tests",
  });
  const a = (await call("", "register", auth("alpha"))).cookie,
    b = (await call("", "register", auth("beta"))).cookie;
  const d = await call(a, "drivers", auth("driver")),
    other = await call(b, "drivers", auth("other"));
  const item = {
    customer: "Z",
    city: "Oran",
    phone: 555555555,
    address: "Rue 1",
    amount: "2300",
    externalId: "A001",
  };
  const batch = { orders: [item, item, { ...item, phone: "abc" }] };
  const imp = "parcels/import";
  const preview = await call(a, imp, { ...batch, preview: true });
  assert.equal(preview.created, 0);
  assert.equal(preview.results[1].error, "duplicate");
  assert.equal(preview.results[2].error, "phone");
  const { secret } = await call(a, "parcels/key", {});
  await call(secret, "dashboard", undefined, 403);
  const imported = await call(secret, imp, batch);
  assert.equal(imported.created, 1);
  assert.equal(
    (await call("", imported.results[0].link.slice(1))).address,
    "Rue 1",
  );
  assert.equal((await call(a, imp, batch)).created, 0);
  await call(a, "parcels/key", { revoke: true });
  await call(secret, imp, batch, 401);
  const p = await call(a, "parcels", {
    customer: "Client",
    city: "Alger",
    phone: "0555555555",
    amount: 1000,
  });
  const loc = p.link.slice(1),
    url = "parcels/" + p.id;
  assert.equal((await call("", loc)).name, "alpha");
  const point = { lat: 36.74, lng: 3.1, consent: true };
  await call("", loc, { ...point, consent: false }, 400);
  const tracking = (await call("", loc, point)).link.slice(1);
  assert.equal((await call("", tracking)).km, null);
  await call(a, "channel", { channel: "sms" }, 403);
  await call(a, "position", { ...point, accuracy: 20 }, 403);
  await call("", loc, point, 410);
  assert.equal((await call(b, "dashboard")).parcels.length, 0);
  await call(b, url + "/assign", { driver: other.id }, 409);
  await call(a, url + "/assign", { driver: other.id }, 409);
  await call(a, url + "/assign", { driver: d.id });
  const driver = (await call("", "login", auth("driver"))).cookie;
  await call(driver, url + "/status", { status: "delivered", paid: true }, 409);
  const gps = { lat: 36.78, lng: 3.11, accuracy: 25, consent: true };
  await call(driver, "position", gps, 409);
  await call(driver, url + "/status", { status: "transit" });
  await call(driver, "position", { ...gps, consent: false }, 400);
  await call(driver, "position", gps);
  assert.equal((await call(a, "dashboard")).positions.length, 1);
  assert.equal((await call(b, "dashboard")).positions.length, 0);
  const snapshot = await call("", tracking);
  assert.ok(snapshot.km > 0);
  assert.equal(snapshot.lat, undefined);
  await call(driver, "position", { stop: true });
  assert.equal((await call("", tracking)).km, null);
  await call(driver, "position", gps);
  await call(driver, url + "/status", { status: "delivered", paid: true });
  assert.equal((await call(a, "dashboard")).parcels[0].paid, true);
  assert.equal((await call(a, "dashboard")).positions.length, 0);
  assert.equal((await call("", tracking)).status, "delivered");
  const owner = (await call("", "login", auth("owner"))).cookie;
  const cid = (await call(a, "dashboard")).u.company;
  await call("", "switch", { role: "owner" }, 401);
  await call(driver, "dispatch", {}, 403);
  await call(a, "settle/" + p.id, {});
  await call(b, "settle/" + p.id, {}, 409);
  await call(a, "availability/" + d.id, { available: true, zone: "Oran" });
  const extra = await call(a, "parcels", {
    customer: "Test",
    city: "Oran",
    amount: 300,
    phone: "0555555555",
  });
  await call("", extra.link.slice(1), point);
  assert.equal((await call(a, "dispatch", {})).assigned, 1);
  assert.equal(
    (await call(driver, "dashboard")).parcels.find((x) => x.id === extra.id)
      .stop_no,
    1,
  );
  await call(owner, "companies/" + cid, {
    name: "Atlas",
    plan: "Starter",
    cap: 1000,
    expires: null,
    active: true,
    trial: false,
  });
  await call(owner, "bills", { company: cid });
  await call(owner, "bills", { company: cid }, 409);
  const invoice = (await call(a, "dashboard")).bills[0];
  assert.equal(invoice.amount, 5000);
  assert.equal((await call(b, "dashboard")).bills.length, 0);
  await call(owner, "bills/" + invoice.id, {});
  assert.ok((await call(a, "dashboard")).bills[0].paid);
  await call(driver, "tickets", { body: "help" });
  const ticket = (await call(owner, "dashboard")).tickets[0];
  await call(owner, "tickets/" + ticket.id, { reply: "OK" });
  assert.equal((await call(driver, "dashboard")).tickets[0].reply, "OK");
  assert.equal((await call(b, "dashboard")).tickets.length, 0);
  await call(owner, "companies/" + (await call(a, "dashboard")).u.company, {
    cap: 10,
    active: false,
  });
  await call(a, "drivers", auth("blocked"), 403);
});
test("outbox encryption, provider formats, simulation, no live messages", async () => {
  const factory = require("./messaging.cjs");
  const config = {
    AUTO_MESSAGES: "enabled",
    MESSAGE_KEY: "a".repeat(64),
    PUBLIC_ORIGIN: "https://example.test",
    TWILIO_SID: "fake",
    TWILIO_FROM: "test",
    TWILIO_AUTH: "stub",
    WA_TOKEN: "stub",
    WA_PHONE_ID: "000",
    WA_TEMPLATE: "test",
    WA_VERSION: "v23.0",
  };
  for (const channel of ["sms", "whatsapp"]) {
    let job,
      ack,
      sent = 0;
    const m = factory(config, false, async (url, o) => {
      sent++;
      assert.ok(String(o.body).includes("213555555555"));
      assert.ok(
        decodeURIComponent(String(o.body)).includes(
          "https://example.test/location/unique",
        ),
      );
      return {
        ok: true,
        json: async () => ({ sid: "id", messages: [{ id: "id" }] }),
      };
    });
    await m.enqueue(
      async (sql, c, ch, state, raw) => {
        job = { ...JSON.parse(raw)[0], channel: ch, state };
      },
      "c",
      channel,
      [{ link: "/location/unique", id: "1", secret: "hash" }],
    );
    assert.ok(!job.payload.includes("unique"));
    await m.tick(async (sql, s) =>
      sql.includes("skip locked")
        ? job
        : sql.includes("select p.phone")
          ? { phone: "0555555555", ref: "DZ" }
          : (ack = s),
    );
    assert.equal(sent, 1);
    assert.equal(ack, "accepted");
  }
  await factory({}, true).enqueue(
    async (sql, c, ch, state) => assert.equal(state, "simulated"),
    "c",
    "sms",
    [{ id: "1", link: "test" }],
  );
});
