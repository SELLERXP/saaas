const { test } = require("node:test"),
  assert = require("node:assert/strict");
test("recipient consent, isolation, dispatch and COD", async (t) => {
  const proc = require("child_process").spawn(
    process.execPath,
    ["server/main.cjs"],
    {
      env: {
        ...process.env,
        DATABASE_URL: "",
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
  await call("", loc, point);
  await call("", loc, point, 410);
  assert.equal((await call(b, "dashboard")).parcels.length, 0);
  await call(b, url + "/assign", { driver: other.id }, 409);
  await call(a, url + "/assign", { driver: other.id }, 409);
  await call(a, url + "/assign", { driver: d.id });
  const driver = (await call("", "login", auth("driver"))).cookie;
  await call(driver, url + "/status", { status: "delivered", paid: true }, 409);
  await call(driver, url + "/status", { status: "transit" });
  await call(driver, url + "/status", { status: "delivered", paid: true });
  assert.equal((await call(a, "dashboard")).parcels[0].paid, true);
  const owner = (await call("", "login", auth("owner"))).cookie;
  await call(owner, "companies/" + (await call(a, "dashboard")).u.company, {
    cap: 10,
    active: false,
  });
  await call(a, "drivers", auth("blocked"), 403);
});
