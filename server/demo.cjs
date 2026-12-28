// Only called with a new, disposable in-memory database.
module.exports = async ({ account, rows, id, token }) => {
  const password = token();
  const roles = {
    owner: { email: "owner@example.test", password },
    admin: { email: "admin@example.test", password },
    driver: { email: "driver@example.test", password },
  };
  await account({ ...roles.owner, name: "Wassal DZ" }, "owner", null);
  const company = id();
  for (const [index, name] of [
    "Atlas Express",
    "Oran Transit",
    "Cirta Colis",
  ].entries()) {
    const c = index ? id() : company;
    await rows(
      "insert into companies(id,name,plan,cap,expires,trial) values($1,$2,$3,$4,current_date+30,$5)",
      c,
      name,
      index ? "Starter" : "Business",
      index ? 1000 : 5000,
      index === 2,
    );
    if (index < 2)
      await rows(
        "insert into bills(company,period,plan,amount,paid) select id,date_trunc('month',now())::date,plan,$2,case when $3 then now() end from companies where id=$1",
        c,
        index ? 5000 : 15000,
        index === 0,
      );
  }
  await account({ ...roles.admin, name: "Amel Mansouri" }, "admin", company);
  const d = await account(
    { ...roles.driver, name: "Amine Benali" },
    "driver",
    company,
  );
  const alt = await account(
    { email: "sara@example.test", name: "Sara Khaldi", password },
    "driver",
    company,
  );
  const cities = [
    ["Hydra", 36.747, 3.04],
    ["Kouba", 36.73, 3.08],
    ["El Biar", 36.77, 3.03],
    ["Bab Ezzouar", 36.72, 3.18],
  ];
  for (let i = 0; i < 32; i++) {
    const [city, lat, lng] = cities[i % 4];
    const status =
      [
        "waiting",
        "ready",
        "assigned",
        "transit",
        "delivered",
        "failed",
        "ready",
        "assigned",
        "transit",
        "waiting",
        "ready",
      ][i] || "delivered";
    const located = status !== "waiting";
    await rows(
      `insert into parcels(id,company,ref,customer,phone,city,amount,status,driver,lat,lng,consent,paid,created,reason)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,case when $12 then now() end,$13,now()-$14::int*interval '1 day',$15)`,
      id(),
      company,
      "DZ-" + (4820 - i),
      ["Nadia B.", "Karim T.", "Yasmine A.", "Sofiane M.", "Lina D."][i % 5],
      "05550000" + String(i).padStart(2, "0"),
      city,
      800 + (i % 7) * 450,
      status,
      ["ready", "waiting"].includes(status)
        ? null
        : i % 3 === 1
          ? alt.id
          : d.id,
      located ? lat + i * 0.0003 : null,
      located ? lng + i * 0.0002 : null,
      located,
      status === "delivered",
      i < 7 ? 0 : 1 + (i % 6),
      status === "failed" ? "Absent" : null,
    );
  }
  await rows(
    "insert into leads(name,email) values('Sahara Express','contact@example.test')",
  );
  await rows(
    "insert into tickets(company,author,body) values($1,$2,'Comment importer mes colis ?')",
    company,
    d.id,
  );
  return roles;
};
