const { z } = require("zod");
const plan = require("./dispatch.cjs");
const integer = z.number().int().min(0).max(100000000);
const name = z.string().trim().min(1).max(120);
const message = z.string().trim().min(1).max(1000);
module.exports = async function ops({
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
}) {
  const owner = u.role === "owner",
    admin = u.role === "admin",
    c = u.company;
  const audit = async (event, company = c) =>
    rows(
      "insert into events(company,actor,event) values($1,$2,$3)",
      company,
      u.id,
      event,
    );
  if (!post) {
    check(route === "dashboard", 404);
    const events = await rows(
      `select e.id,e.event,e.created,a.name,p.ref from events e left join users a on a.id=e.actor left join parcels p on p.id=e.parcel where ${owner ? "true" : admin ? "e.company=$1" : "e.actor=$1"} order by e.id desc limit 60`,
      ...(owner ? [] : [admin ? c : u.id]),
    );
    const tickets = await rows(
      `select t.*,c.name from tickets t join companies c on t.company=c.id where ${owner ? "true" : admin ? "t.company=$1" : "t.author=$1"} order by t.id desc`,
      ...(owner ? [] : [admin ? c : u.id]),
    );
    const bills =
      owner || admin
        ? await rows(
            "select b.*,c.name from bills b join companies c on b.company=c.id " +
              (owner ? "" : "where b.company=$1") +
              " order by b.id desc",
            ...(owner ? [] : [c]),
          )
        : [];
    const common = { u, events, tickets, bills };
    if (owner)
      return {
        ...common,
        plans: await rows("select * from plans order by quota"),
        leads: await rows("select * from leads order by created desc"),
        companies:
          await rows(`select c.id,c.name,c.active,c.cap,c.plan,c.trial,c.expires::text,c.import_key is not null as integrated,
 (select count(*)::int from users where company=c.id and role='driver') as drivers,
 count(p.id)::int as total,count(p.lat)::int as located,count(p.id) filter(where p.created>=date_trunc('month',now()))::int as used
 from companies c left join parcels p on p.company=c.id group by c.id order by c.name`),
        days: await rows(
          "select to_char(created,'YYYY-MM-DD') AS day,count(*)::int n from parcels where created>=current_date-6 group by 1 order by 1",
        ),
        cities: await rows(
          "select city,count(*)::int n from parcels group by city order by n desc limit 10",
        ),
      };
    return {
      ...common,
      drivers: admin
        ? await rows(
            "select id,name,email,zone,available from users where company=$1 and role='driver' order by name",
            c,
          )
        : [],
      parcels: await rows(
        "select id,ref,customer,phone,city,address,external_id,amount,status,lat,lng,note,driver,created,paid,reason,settled,stop_no from parcels where company=$1 " +
          (admin ? "" : "and driver=$2") +
          " order by created desc",
        ...(admin ? [c] : [c, u.id]),
      ),
    };
  }
  if (route === "profile") {
    await rows(
      "update users set name=$1 where id=$2",
      name.parse(b.name),
      u.id,
    );
    await audit("profile");
    return {};
  }
  if (route === "tickets") {
    if (owner)
      check(
        await one(
          "update tickets set reply=$1 where id=$2 returning id",
          message.parse(b.reply),
          integer.parse(+key),
        ),
        404,
      );
    else
      await rows(
        "insert into tickets(company,author,body) values($1,$2,$3)",
        c,
        u.id,
        message.parse(b.body),
      );
    await audit("ticket");
    return {};
  }
  if (owner) {
    let company = null;
    if (route === "plans") {
      check(
        await one(
          "update plans set price=$1,quota=$2 where name=$3 returning name",
          integer.parse(b.price),
          integer.min(1).max(100000).parse(b.quota),
          name.parse(key),
        ),
        404,
      );
    } else if (route === "companies" && !key) {
      company = id();
      await rows(
        "insert into companies(id,name) values($1,$2)",
        company,
        name.parse(b.name),
      );
      try {
        await account(b, "admin", company);
      } catch (e) {
        await rows("delete from companies where id=$1", company);
        throw e;
      }
    } else if (route === "companies") {
      company = z.uuid().parse(key);
      const args = [
        company,
        z.boolean().parse(b.active),
        integer.min(1).max(100000).parse(b.cap),
      ];
      let extra = "";
      if (b.name !== undefined) {
        const tier = z
          .enum(["Starter", "Business", "Pro", "Enterprise"])
          .nullable()
          .parse(b.plan);
        extra = ",name=$4,plan=$5,trial=$6,expires=$7";
        args.push(
          name.parse(b.name),
          tier,
          z.boolean().parse(b.trial),
          z.iso.date().nullable().parse(b.expires),
        );
      }
      check(
        await one(
          "update companies set active=$2,cap=$3" +
            extra +
            " where id=$1 returning id",
          ...args,
        ),
        404,
      );
    } else if (route === "bills" && !key) {
      company = z.uuid().parse(b.company);
      check(
        await one(
          "insert into bills(company,period,plan,amount) select c.id,date_trunc('month',now())::date,p.name,p.price from companies c join plans p on c.plan=p.name where c.id=$1 and not c.trial returning id",
          company,
        ),
        409,
      );
    } else if (route === "bills") {
      const bill = await one(
        "update bills set paid=now() where id=$1 and paid is null returning company",
        integer.parse(+key),
      );
      check(bill, 409);
      company = bill.company;
    } else if (route === "revoke") {
      company = z.uuid().parse(key);
      await rows("update companies set import_key=null where id=$1", company);
    } else check(false, 403);
    await audit(route, company);
    return {};
  }
  if (route === "availability") {
    check(admin || key === u.id);
    const zone = admin ? z.string().trim().max(250).parse(b.zone) : u.zone;
    check(
      await one(
        "update users set zone=$1,available=$2 where role='driver' and id=$3 and company=$4 returning id",
        zone,
        z.boolean().parse(b.available),
        z.uuid().parse(key),
        c,
      ),
      404,
    );
    await audit(route);
    return {};
  }
  if (route === "settle" || route === "return") {
    check(admin);
    const query =
      route === "settle"
        ? "settled=now() where paid and settled is null"
        : "status='returned' where status='failed'";
    check(
      await one(
        "update parcels set " +
          query +
          " and id=$1 and company=$2 returning id",
        z.uuid().parse(key),
        c,
      ),
      409,
    );
    await audit(route);
    return {};
  }
  if (route === "dispatch") {
    check(admin && u.active);
    const parcels = await rows(
      "select id,lat,lng,status,city,driver from parcels where company=$1 and lat is not null and status in ('assigned','ready','transit') order by (status='transit') desc,created,id",
      c,
    );
    const drivers = await rows(
      "select id,zone,available from users where company=$1 and role='driver' order by id",
      c,
    );
    const stops = plan(parcels, drivers);
    const changes = await rows(
      `update parcels p set stop_no=s.stop,driver=s.driver,status=case when s.fresh then 'assigned' else p.status end
 from jsonb_to_recordset($2::jsonb) as s(id uuid,driver uuid,stop int,fresh boolean)
 where p.company=$1 and p.id=s.id and ((s.fresh and p.status='ready') or (not s.fresh and p.status in ('assigned','transit') and p.driver=s.driver)) returning s.fresh`,
      c,
      JSON.stringify(stops),
    );
    await audit(route);
    return { assigned: changes.filter((x) => x.fresh).length };
  }
};
