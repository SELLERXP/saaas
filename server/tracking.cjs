const { z } = require("zod");
const point = z.object({
  lat: z.number().min(18).max(38),
  lng: z.number().min(-9).max(12),
  accuracy: z.number().nonnegative().max(500),
  consent: z.literal(true),
});
async function share({ one, rows, check, u, b }) {
  check(u.role === "driver");
  if (b.stop === true) {
    await rows("delete from positions where driver=$1", u.id);
    return {};
  }
  check(u.active && u.available);
  const { lat, lng, accuracy } = point.parse(b);
  const saved = await one(
    `insert into positions(driver,company,lat,lng,accuracy)
 select $1,$2,$3,$4,$5 where exists(select 1 from parcels where driver=$1 and company=$2 and status='transit')
 on conflict(driver) do update set lat=excluded.lat,lng=excluded.lng,accuracy=excluded.accuracy,updated=now() returning updated`,
    u.id,
    u.company,
    lat,
    lng,
    accuracy,
  );
  check(saved, 409);
  return saved;
}
async function track({ one, check, digest }) {
  const parcel = await one(
    `select p.ref,c.name,p.status,p.amount,p.lat,p.lng,v.lat as y,v.lng as x,
 (select count(*)::int from parcels q where q.company=p.company and q.driver=p.driver and q.status in ('transit','assigned') and q.stop_no<p.stop_no) as stops,p.stop_no
 from parcels p join companies c on c.id=p.company left join positions v on v.driver=p.driver and v.company=p.company and v.updated>now()-interval '60 seconds' and p.status='transit' and c.active
 where p.tracking_hash=$1 and p.tracking_until>now()`,
    digest,
  );
  check(parcel, 410);
  const { ref, name, status, amount, y, x, lat, lng, stops, stop_no } = parcel;
  const km =
    y == null
      ? null
      : Math.round(
          111 *
            Math.hypot(lat - y, (lng - x) * Math.cos((y * Math.PI) / 180)) *
            2,
        ) / 2;
  return {
    ref,
    name,
    status,
    amount,
    km,
    stops: stop_no && ["assigned", "transit"].includes(status) ? stops : null,
    minutes:
      km == null ? null : Math.max(5, 5 * Math.ceil((km * 3 + stops * 5) / 5)),
  };
}
module.exports = { share, track };
