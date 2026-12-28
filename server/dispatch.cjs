// Group by preferred commune and workload, then order each driver's active stops.
function distance(a, b) {
  if (!a) return 0;
  const cos = Math.cos(((a.lat + b.lat) * Math.PI) / 360);
  return Math.hypot(a.lat - b.lat, (a.lng - b.lng) * cos);
}
function plan(parcels, drivers) {
  const teams = drivers.map((d) => ({
    ...d,
    stops: parcels.filter((p) => p.driver === d.id),
  }));
  const pending = parcels.filter((p) => p.status === "ready");
  const normalize = (s) =>
    s
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  for (const p of pending) {
    const candidates = teams.filter(
      (d) =>
        d.available &&
        (!d.zone ||
          d.zone.split(",").some((z) => normalize(z) === normalize(p.city))),
    );
    const score = (d) =>
      d.stops.length + Math.min(0.95, distance(d.stops.at(-1), p) * 8);
    candidates.sort((a, b) => score(a) - score(b));
    if (candidates.length) candidates[0].stops.push(p);
  }
  const out = [];
  for (const d of teams) {
    let previous;
    let stop = 0;
    while (d.stops.length) {
      const next = d.stops.reduce((a, b) =>
        distance(previous, a) <= distance(previous, b) ? a : b,
      );
      d.stops.splice(d.stops.indexOf(next), 1);
      out.push({
        id: next.id,
        driver: d.id,
        stop: ++stop,
        fresh: next.status === "ready",
      });
      previous = next;
    }
  }
  return out;
}
module.exports = plan;
