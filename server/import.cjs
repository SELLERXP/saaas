const { z } = require("zod");
const text = z.string().trim().min(1).max(120);
const order = z.object({
  customer: text,
  city: text,
  address: z.string().trim().max(300).default(""),
  phone: z
    .union([z.string(), z.number()])
    .transform((x) =>
      String(x)
        .replace(/[\s().-]/g, "")
        .replace(/^(?:\+?213|00213|0)?([567]\d{8})$/, "0$1"),
    )
    .pipe(z.string().regex(/^0[567]\d{8}$/)),
  amount: z
    .union([
      z.number(),
      z
        .string()
        .trim()
        .regex(/^\d+([.,]0+)?$/),
    ])
    .transform((x) => Number(String(x).replace(",", ".")))
    .pipe(z.number().int().min(0).max(10000000)),
  externalId: text.optional(),
});
module.exports = function ({ db, id, token, hash, check, messages }) {
  async function transaction(fn) {
    if (!process.env.DATABASE_URL && !process.env.WASSAL_DB_PROJECT) return db.transaction(fn);
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const out = await fn(client);
      await client.query("COMMIT");
      return out;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return async (company, body, single = false, machine = false) => {
    const input = single
      ? [body]
      : z.array(z.unknown()).min(1).max(500).parse(body.orders);
    const prepared = input.map((raw, index) => {
      const result = (
        machine ? order.extend({ externalId: text }) : order
      ).safeParse(raw);
      if (!result.success)
        return {
          index,
          error: result.error.issues.map((i) => i.path.join(".")).join(", "),
        };
      const p = result.data;
      const external =
        p.externalId || (!single ? "auto:" + hash(JSON.stringify(p)) : null);
      return { index, p, external };
    });
    return transaction(async (conn) => {
      const query = async (sql, ...args) => (await conn.query(sql, args)).rows;
      const [account] = await query(
        "select (active and (expires is null or expires>=current_date)) as active,cap,channel,import_key from companies where id=$1 for update",
        company,
      );
      check(account?.active && (!machine || account.import_key === machine));
      const [usage] = await query(
        "select count(*) as n from parcels where company=$1 and created>=date_trunc('month',now())",
        company,
      );
      let remaining = account.cap - Number(usage.n);
      const seen = new Set(
        (
          await query(
            "select external_id from parcels where company=$1 and external_id=any($2::text[])",
            company,
            prepared.map((x) => x.external).filter(Boolean),
          )
        ).map((x) => x.external_id),
      );
      const results = [],
        batch = [];
      for (const { index, p, external, error } of prepared) {
        const row = { index };
        results.push(row);
        if (error) {
          row.error = error;
          continue;
        }
        if (seen.has(external)) {
          row.error = "duplicate";
          continue;
        }
        if (remaining <= 0) {
          row.error = "quota";
          continue;
        }
        remaining--;
        seen.add(external);
        if (!single && body.preview === true) {
          row.valid = true;
          continue;
        }
        const secret = token();
        Object.assign(row, {
          id: id(),
          ref: "DZ-" + token().slice(0, 12).toUpperCase(),
          link: "/location/" + secret,
        });
        batch.push({
          ...p,
          id: row.id,
          ref: row.ref,
          external,
          secret: hash(secret),
          link: row.link,
        });
      }
      if (batch.length)
        await query(
          `insert into parcels(id,company,ref,customer,phone,city,address,amount,external_id,token,expires)
 select x.id,$1,x.ref,x.customer,x.phone,x.city,x.address,x.amount,x.external,x.secret,now()+interval '48 hours'
 from jsonb_to_recordset($2::jsonb) as x(id uuid,ref text,customer text,phone text,city text,address text,amount int,external text,secret text)`,
          company,
          JSON.stringify(batch),
        );
      await messages.enqueue(query, company, account.channel, batch);
      if (single) {
        check(!results[0].error, results[0].error === "quota" ? 409 : 400);
        return results[0];
      }
      return { results, created: batch.length };
    });
  };
};
