const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const base = process.env.BASE_URL || "http://127.0.0.1:3000";
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1400, height: 1050 },
    });
    const p = await context.newPage();
    await p.addInitScript(() => (localStorage.lang = "1"));
    p.setDefaultTimeout(45000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    p.on("response", (r) => {
      if (r.status() >= 400 && r.url().includes("/v1/"))
        console.log(r.status(), r.url());
    });
    for (const [i, role] of ["owner", "admin", "driver"].entries()) {
      if (i === 2) await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(base + "/demo");
      await p.waitForSelector("body[data-ready]");
      await p.locator(".demoHub button").nth(i).click();
      await p.waitForSelector(".kpis");
      console.log(role, p.url());
      await p.screenshot({ path: "/tmp/" + role + "6.png", fullPage: true });
      if (role === "admin") {
        await p.locator('[data-nav="21"]').click();
        await p.getByRole("button", { name: "SMS", exact: true }).click();
        await p.waitForSelector(".notice");
        assert.equal(await p.locator(".notice.bad").count(), 0);
      }
      if (role === "driver") {
        await p.context().grantPermissions(["geolocation"]);
        await p
          .context()
          .setGeolocation({ latitude: 36.75, longitude: 3.04, accuracy: 12 });
        const posted = p.waitForResponse((r) => r.url().endsWith("/position"));
        await p.getByRole("button", { name: "مشاركة الموقع" }).click();
        assert.equal((await posted).status(), 200);
        const admin = await p.context().newPage();
        let delivered = false;
        await admin.route("**/sandbox/v1/dashboard", async (route) => {
          const response = await route.fetch();
          const json = await response.json();
          json.parcels = [
            {
              ...json.parcels[0],
              ref: "MAP-1",
              customer: "Map Recipient",
              lat: 36.72,
              lng: 3.12,
              status: delivered ? "delivered" : "transit",
            },
          ];
          await route.fulfill({ response, json });
        });
        await admin.goto(base + "/dashboard?demo=1");
        await admin.locator('[data-nav="1"]').click();
        await admin.waitForSelector(".fleet");
        await admin.locator(".geo .dot.transit").click();
        await admin.locator(".parcelCard").getByText("Map Recipient").waitFor();
        delivered = true;
        await admin.waitForSelector(".geo .dot.delivered", { timeout: 20000 });
        const locate = admin.locator(".geo button.locate");
        await admin
          .context()
          .setGeolocation({ latitude: 52.54, longitude: 19.74, accuracy: 10 });
        await locate.click();
        await admin
          .locator(".gpsFeedback")
          .filter({ hasText: /hors|خارج|outside/ })
          .waitFor();
        assert.equal(
          await admin.locator(".geo .dot.delivered").isVisible(),
          true,
        );
        await admin
          .context()
          .setGeolocation({ latitude: 36.75, longitude: 3.04, accuracy: 12 });
        await locate.click();
        await admin.waitForSelector(".geo .leaflet-overlay-pane path");
        await admin.close();
        await p.bringToFront();
        const stop = p.getByRole("button", { name: "إيقاف المشاركة" });
        if (await stop.isVisible()) await stop.click();
        console.log("GPS + map verified");
      }
      const ids = await p
        .locator("[data-nav]")
        .evaluateAll((els) => els.map((e) => e.dataset.nav));
      for (const id of ids) {
        await p.locator('[data-nav="' + id + '"]').click();
        await p.waitForSelector('[data-nav="' + id + '"].selected');
        if (await p.evaluate(() => document.body.scrollWidth > innerWidth + 1))
          console.log("overflow", role, id);
        if (id === "6") {
          await p.locator(".desk .box button").first().click();
          await p.waitForSelector(".notice");
          console.log(await p.locator(".notice").innerText());
          assert.equal(await p.locator(".bad").count(), 0);
        }
      }
      await p.getByLabel("Notifications").click();
      await p.locator(".desk .box .item").first().waitFor();
      assert.deepEqual(errors, []);
      console.log("checked", ids.length);
    }
    for (const role of ["admin", "driver", "owner"]) {
      const response = await p.request.get(base + "/sandbox/v1/dashboard", {
        headers: { "x-demo-view": role },
      });
      assert.equal((await response.json()).u.role, role);
    }
    assert.equal(
      (await p.request.get(base + "/api/v1/dashboard")).status(),
      401,
    );
    await p.goto(base + "/demo");
    await p.waitForSelector("body[data-ready]");
    await p.addInitScript(() => {
      window.gpsCalls = 0;
      const get = navigator.geolocation.getCurrentPosition.bind(
        navigator.geolocation,
      );
      navigator.geolocation.getCurrentPosition = (...args) => {
        window.gpsCalls++;
        get(...args);
      };
    });
    await p.locator(".demoHub button").last().click();
    await p.locator(".leaflet-container").click();
    await p.waitForSelector(".geo .dot");
    assert.equal(await p.evaluate(() => window.gpsCalls), 0);
    for (const [latitude, longitude, accuracy, warning] of [
      [52.54, 19.74, 10, /خارج/],
      [36.8, 10.18, 8, /خارج/],
      [36.75, 3.04, 800, /100/],
    ]) {
      await context.setGeolocation({ latitude, longitude, accuracy });
      await p.locator(".geo button.locate").click();
      await p.locator(".gpsFeedback").filter({ hasText: warning }).waitFor();
    }
    await context.setGeolocation({
      latitude: 36.75,
      longitude: 3.04,
      accuracy: 12,
    });
    await p.locator(".geo button.locate").click();
    await p.getByText(/36.75000, 3.04000/).waitFor();
    await p.check("[type=checkbox]");
    await p.locator("form button").last().click();
    await p.getByText("تم تأكيد العنوان").waitFor();
    await p.getByText("تتبّع طردي").click();
    await p.waitForSelector(".tracker");
    const dash = await p.request.get(base + "/sandbox/v1/dashboard", {
      headers: { "x-demo-view": "admin" },
    });
    assert.equal((await dash.json()).messages[0].state, "simulated");
    assert.deepEqual(errors, []);
    console.log(
      "verified independent demo sessions, recipient confirmation and real data isolation",
    );
  } finally {
    await browser.close();
  }
})();
