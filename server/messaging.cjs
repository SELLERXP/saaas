const {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} = require("node:crypto");
function messaging(env, simulate, request = fetch) {
  const key = Buffer.from(env.MESSAGE_KEY || "", "hex");
  const base = env.PUBLIC_ORIGIN || "";
  const enabled =
    !simulate &&
    env.AUTO_MESSAGES === "enabled" &&
    key.length === 32 &&
    /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base);
  const channels = simulate ? ["sms", "whatsapp"] : [];
  if (enabled && env.TWILIO_SID && env.TWILIO_AUTH && env.TWILIO_FROM)
    channels.push("sms");
  if (
    enabled &&
    env.WA_TOKEN &&
    env.WA_PHONE_ID &&
    env.WA_TEMPLATE &&
    /^v\d+\.\d+$/.test(env.WA_VERSION)
  )
    channels.push("whatsapp");
  const seal = (raw) => {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key, iv);
    const body = Buffer.concat([cipher.update(raw), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
  };
  const open = (payload) => {
    const data = Buffer.from(payload, "base64"),
      cipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
    cipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([
      cipher.update(data.subarray(28)),
      cipher.final(),
    ]).toString();
  };
  async function enqueue(query, company, channel, items) {
    if (channel === "off" || !items.length) return;
    const jobs = items.map((p) => ({
      parcel: p.id,
      token_hash: p.secret,
      payload: !simulate && channels.includes(channel) ? seal(p.link) : null,
    }));
    const state = simulate
      ? "simulated"
      : channels.includes(channel)
        ? "pending"
        : "disabled";
    await query(
      `insert into outbox(company,parcel,channel,token_hash,payload,state)
 select $1,j.parcel,$2,j.token_hash,j.payload,$3 from jsonb_to_recordset($4::jsonb) as j(parcel uuid,token_hash text,payload text) on conflict(token_hash) do nothing`,
      company,
      channel,
      state,
      JSON.stringify(jobs),
    );
  }
  async function deliver(channel, phone, ref, path) {
    if (simulate || !channels.includes(channel)) throw Error("disabled");
    const number = phone.replace(/^0/, "213"),
      link = base + path;
    const sms = channel === "sms";
    const uri = sms
      ? "https://api.twilio.com/2010-04-01/Accounts/" +
        env.TWILIO_SID +
        "/Messages.json"
      : "https://graph.facebook.com/" +
        env.WA_VERSION +
        "/" +
        env.WA_PHONE_ID +
        "/messages";
    const headers = sms
      ? {
          Authorization:
            "Basic " +
            Buffer.from(env.TWILIO_SID + ":" + env.TWILIO_AUTH).toString(
              "base64",
            ),
        }
      : {
          Authorization: "Bearer " + env.WA_TOKEN,
          "Content-Type": "application/json",
        };
    const body = sms
      ? new URLSearchParams({
          From: env.TWILIO_FROM,
          To: "+" + number,
          Body:
            "WASSAL DZ " +
            ref +
            " · Confirmez votre adresse de livraison : " +
            link,
        })
      : JSON.stringify({
          messaging_product: "whatsapp",
          to: number,
          type: "template",
          template: {
            name: env.WA_TEMPLATE,
            language: { code: env.WA_LANGUAGE || "fr" },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: ref },
                  { type: "text", text: link },
                ],
              },
            ],
          },
        });
    const r = await request(uri, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!r.ok) throw Error("provider");
    const ack = await r.json();
    if (!(sms ? ack.sid : ack.messages?.[0]?.id))
      throw Error("no acknowledgement");
  }
  async function tick(one) {
    const job = await one(
      "update outbox set state='sending' where id=(select id from outbox where state='pending' order by id limit 1 for update skip locked) returning *",
    );
    if (!job) return;
    let state = "cancelled";
    try {
      const p = await one(
        "select p.phone,p.ref from parcels p join companies c on p.company=c.id where p.id=$1 and p.company=$2 and p.token=$3 and p.status='waiting' and p.expires>now() and c.channel=$4 and c.active and (c.expires is null or c.expires>=current_date)",
        job.parcel,
        job.company,
        job.token_hash,
        job.channel,
      );
      if (p && channels.includes(job.channel)) {
        await deliver(job.channel, p.phone, p.ref, open(job.payload));
        state = "accepted";
      }
    } catch {
      state = "failed";
    }
    await one(
      "update outbox set state=$1,payload=null where id=$2",
      state,
      job.id,
    );
  }
  return { channels, enqueue, tick };
}
module.exports = messaging;
