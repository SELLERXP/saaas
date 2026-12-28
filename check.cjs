const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 930 } });
    p.setDefaultTimeout(60000);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("response", (r) => {
      if (r.url().includes("/api/"))
        console.log(r.status(), r.url().split("/").slice(3, 6).join("/"));
    });
    const base = process.env.BASE_URL || "http://127.0.0.1:3000";
    await p.goto(base);
    await p.waitForSelector("body[data-ready]");
    await p.screenshot({ path: "/tmp/web.png" });
    await p.setViewportSize({ width: 390, height: 890 });
    await p.locator("header select").selectOption("1");
    await p.waitForSelector("html[dir=rtl]");
    await p.screenshot({ path: "/tmp/ar.png" });
    await p.locator("header select").selectOption("0");
    await p.goto(base + "/register");
    await p.waitForSelector("body[data-ready]");
    async function fill(obj) {
      for (const k in obj) await p.fill("[name=" + k + "]", obj[k]);
      await p.locator("form button").last().click();
    }
    await fill({
      name: "Test Alger",
      email: Date.now() + "@example.com",
      password: "password-test",
    });
    await p.waitForURL("**/dashboard");
    await p.locator(".heading button").last().click();
    await fill({
      customer: "Client",
      city: "Alger",
      phone: "0555555555",
      amount: "400",
    });
    const link = await p.locator("[readonly]").inputValue();
    await p.goto(link);
    await p.locator(".leaflet-container").click();
    await p.check("[type=checkbox]");
    await p.locator("form button").last().click();
    await p.getByText("Position enregistrée").waitFor();
    await p.goto(base + "/dashboard");
    await p.locator("[data-nav='2']").click();
    const driver = {
      email: "d" + Date.now() + "@example.com",
      password: "password-test",
    };
    await fill({ ...driver, name: "Livreur" });
    await p.getByText(driver.email).waitFor();
    await p.locator("[data-nav='0']").click();
    await p.locator(".shipment select").selectOption({ label: "Livreur" });
    await p.getByText("Attribué", { exact: true }).last().waitFor();
    await p.locator("header button").last().click();
    await p.waitForURL(base + "/");
    await p.goto(base + "/login");
    await p.waitForSelector("body[data-ready]");
    await fill(driver);
    await p.locator("[data-nav='0']").click();
    await p.locator(".shipment button").first().click();
    p.on("dialog", (d) => d.accept());
    await p.locator(".shipment button").filter({ hasText: "Livré" }).click();
    await p
      .locator(".shipment b")
      .getByText("Livré")
      .or(p.locator(".shipment b").filter({ hasText: "Livré" }))
      .first()
      .waitFor();
    await p.screenshot({ path: "/tmp/driver.png" });
    console.log("verified");
  } finally {
    await browser.close();
  }
})();
