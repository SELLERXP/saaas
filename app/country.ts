// Natural Earth, public domain, 1:10m Admin 0 Countries (DZA exterior ring).
// https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_countries.geojson
import ring from "./algeria.json";
export function insideAlgeria(lat: number, lng: number) {
  if (!(lat >= 18 && lat <= 38 && lng >= -9 && lng <= 12)) return false;
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [x, y] = ring[i - 1],
      [xx, yy] = ring[i];
    if (y > lat !== yy > lat && lng < x + ((xx - x) * (lat - y)) / (yy - y))
      inside = !inside;
    // Allow ~1 km for simplified coastlines and GPS drift.
    const dx = xx - x,
      dy = yy - y;
    const t = Math.max(
      0,
      Math.min(1, ((lng - x) * dx + (lat - y) * dy) / (dx * dx + dy * dy || 1)),
    );
    if (Math.hypot(lng - x - t * dx, lat - y - t * dy) < 0.01) return true;
  }
  return inside;
}
