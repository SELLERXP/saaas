import { useState } from "react";
import { Search } from "lucide-react";
type Match = { lat: number; lng: number; label: string };
export default function SearchAddress({
  initial = "",
  select,
  t,
}: {
  initial?: string;
  select: (p: Match) => void;
  t: (a: string, b: string, c: string) => string;
}) {
  const [query, Q] = useState(initial),
    [matches, M] = useState<Match[]>([]),
    [msg, E] = useState(""),
    [busy, B] = useState(false);
  async function search() {
    if (busy || !query.trim()) return;
    B(true);
    E("");
    M([]);
    try {
      const url = new URL("https://photon.komoot.io/api/");
      url.search = new URLSearchParams({
        q: query.trim(),
        limit: "8",
        bbox: "-9,18,12,38",
      }).toString();
      const r = await fetch(url, {
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(9000),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      const hits: Match[] = [];
      for (const f of data.features) {
        const a = f.properties,
          [lng, lat] = f.geometry.coordinates;
        if (a.countrycode?.toUpperCase() !== "DZ") continue;
        hits.push({
          lat,
          lng,
          label: [
            ...new Set(
              [a.housenumber, a.street, a.name, a.city, a.state].filter(
                Boolean,
              ),
            ),
          ].join(", "),
        });
      }
      M(hits);
      if (!hits.length)
        E(
          t(
            "Essayez la commune ou un repère.",
            "جرّب البلدية أو معلماً قريباً.",
            "Try the town or a landmark.",
          ),
        );
    } catch {
      E(
        t(
          "Recherche indisponible. Utilisez la carte.",
          "البحث غير متاح. استعمل الخريطة.",
          "Search unavailable. Use the map.",
        ),
      );
    } finally {
      B(false);
    }
  }
  return (
    <div className="addressSearch">
      <div className="row">
        <input
          disabled={busy}
          maxLength={300}
          placeholder={t(
            "Rue, quartier, commune…",
            "شارع، حي، بلدية…",
            "Street, district, town…",
          )}
          value={query}
          onChange={(e) => {
            Q(e.target.value);
            M([]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
        />
        <button disabled={busy || !query.trim()} type="button" onClick={search}>
          <Search />
          {busy ? "…" : t("Chercher", "بحث", "Search")}
        </button>
      </div>
      <small>
        {t(
          "Recherche externe via Photon · OpenStreetMap",
          "بحث خارجي عبر Photon · OpenStreetMap",
          "External search via Photon · OpenStreetMap",
        )}
      </small>
      {msg}
      {matches.map((p, i) => (
        <button
          key={i}
          type="button"
          className="light"
          onClick={() => {
            select(p);
            Q(p.label);
            M([]);
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
