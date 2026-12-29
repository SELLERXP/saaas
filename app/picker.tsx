import type { Position } from "./live";
import SearchAddress from "./search";
import { useState, useEffect, useRef } from "react";
import type { Map as GeoMap } from "leaflet";
import { LocateFixed, CheckCircle } from "lucide-react";
import { api } from "./api";
type Point = { lat: number; lng: number; accuracy?: number; ref?: string };
export default function Picker({
  token,
  points,
  positions,
  t,
}: {
  token?: string;
  points?: Point[];
  positions?: Position[];
  t: (a: string, b: string, c: string) => string;
}) {
  const el = useRef<HTMLDivElement>(null),
    map = useRef<GeoMap | null>(null);
  const [pin, P] = useState<Point>(),
    [info, I] = useState<{
      name: string;
      city: string;
      ref: string;
      address?: string;
    }>(),
    [err, E] = useState(""),
    [done, D] = useState(false);
  useEffect(() => {
    if (token)
      api("location/" + token)
        .then(I)
        .catch(() => E("link"));
  }, [token]);
  const [tracking, follow] = useState("");
  const key = JSON.stringify(points?.map((p) => [p.lat, p.lng, p.ref]));
  const liveKey = JSON.stringify(positions);
  const vehicles = useRef<import("leaflet").LayerGroup | null>(null);
  useEffect(() => {
    let closed = false;
    import("leaflet").then((L) => {
      if (closed || !el.current) return;
      const m = (map.current = L.map(el.current, {
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      }).setView([36.75, 3.06], 10));
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
        referrerPolicy: "origin",
      }).addTo(m);
      const icon = L.divIcon({ className: "dot", iconSize: [22, 22] });
      if (points) {
        for (const p of points)
          L.marker(p, { icon })
            .addTo(m)
            .bindTooltip(p.ref || "");
        if (points.length)
          m.fitBounds(
            points.map((p) => [p.lat, p.lng]),
            { animate: false, maxZoom: 15, padding: [30, 30] },
          );
      } else m.on("click", (e) => P({ lat: e.latlng.lat, lng: e.latlng.lng }));
    });
    return () => {
      closed = true;
      map.current?.stop();
      map.current?.remove();
      map.current = null;
    };
  }, [key, done, !!info]);
  useEffect(() => {
    if (!positions) return;
    let closed = false;
    import("leaflet").then((L) => {
      if (closed || !map.current) return;
      vehicles.current?.remove();
      const layer = (vehicles.current = L.layerGroup().addTo(map.current));
      for (const v of positions) {
        const title = document.createElement("span");
        title.textContent = v.name + " · ±" + Math.round(v.accuracy) + " m";
        L.marker(v, {
          icon: L.divIcon({ className: "fleet", iconSize: [26, 26] }),
          zIndexOffset: 1000,
        })
          .bindTooltip(title)
          .addTo(layer);
      }
    });
    return () => {
      closed = true;
      vehicles.current?.remove();
      vehicles.current = null;
    };
  }, [liveKey, key]);

  useEffect(() => {
    let clear = () => {};
    if (pin)
      import("leaflet").then((L) => {
        if (!map.current) return;
        const marker = L.marker(pin, {
          draggable: true,
          icon: L.divIcon({ className: "dot", iconSize: [24, 24] }),
        }).addTo(map.current);
        marker.on("dragend", () => {
          const { lat, lng } = marker.getLatLng();
          P({ lat, lng });
        });
        clear = () => marker.remove();
      });
    return () => clear();
  }, [pin]);
  function gps() {
    E("");
    if (!navigator.geolocation) return E("gps");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        P({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy });
        map.current?.setView([c.latitude, c.longitude], 17);
      },
      () => E("gps"),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  }
  const search = (
    <SearchAddress
      initial={info ? [info.address, info.city].filter(Boolean).join(", ") : ""}
      t={t}
      select={async ({ lat, lng, label }) => {
        const L = await import("leaflet");
        if (!map.current) return;
        map.current.setView([lat, lng], 16);
        if (points) {
          const text = document.createElement("span");
          text.textContent = label;
          L.popup().setLatLng([lat, lng]).setContent(text).openOn(map.current);
        } else P({ lat, lng });
      }}
    />
  );
  if (points)
    return (
      <>
        {search}
        {!!positions?.length && (
          <div className="row fleetlist">
            {positions.map((v) => (
              <button
                className="light"
                key={v.driver}
                onClick={() => map.current?.setView([v.lat, v.lng], 15)}
              >
                <i />
                {v.name} · {new Date(v.updated).toLocaleTimeString()}
              </button>
            ))}
          </div>
        )}
        {!points.length && (
          <p>
            {t(
              "Aucune position confirmée.",
              "لا توجد مواقع مؤكدة بعد.",
              "No confirmed locations yet.",
            )}
          </p>
        )}
        <div className="geo" ref={el} />
      </>
    );
  return (
    <section className="panel narrow">
      {done ? (
        <>
          <CheckCircle />
          <h2>
            {t(
              "Position enregistrée",
              "تم تأكيد العنوان",
              "Location confirmed",
            )}
          </h2>
          {tracking && (
            <a className="btn" href={tracking}>
              {t("Suivre mon colis", "تتبّع طردي", "Track my delivery")}
            </a>
          )}
        </>
      ) : err === "link" ? (
        t(
          "Lien indisponible ou expiré",
          "الرابط غير متاح أو منتهي",
          "Unavailable or expired link",
        )
      ) : !info ? (
        "…"
      ) : (
        <form
          method="post"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const confirmation = await api("location/" + token, {
                ...pin,
                consent: true,
                note: new FormData(e.currentTarget).get("note"),
              });
              follow(confirmation.link);
              D(true);
            } catch {
              E("save");
            }
          }}
        >
          <b>
            {info.name} · {info.ref}
          </b>
          <h2>{info.city}</h2>
          {search}
          <button type="button" onClick={gps}>
            <LocateFixed />
            {t(
              "Utiliser ma position actuelle",
              "تحديد موقعي الحالي",
              "Use my current location",
            )}
          </button>
          {err && (
            <b>
              {err === "gps"
                ? t("GPS indisponible", "الموقع غير متاح", "GPS unavailable")
                : t(
                    "Vérifiez le point en Algérie et le lien",
                    "تحقق من النقطة والرابط",
                    "Check Algerian location and link",
                  )}
            </b>
          )}
          {t(
            "Touchez la carte pour placer ou déplacer le point.",
            "اضغط على الخريطة لتحديد أو تعديل الموقع.",
            "Tap the map to set or move the pin.",
          )}
          <div ref={el} className="geo" />
          {pin && (
            <small dir="ltr">
              {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}{" "}
              {pin.accuracy && " ± " + Math.round(pin.accuracy) + " m"}
            </small>
          )}
          <textarea
            name="note"
            maxLength={500}
            placeholder={t(
              "Bâtiment, étage, repère…",
              "المبنى، الطابق، معلم قريب…",
              "Building, floor, landmark…",
            )}
          />
          <label>
            <input type="checkbox" required />{" "}
            {t(
              "Je partage cette adresse avec le transporteur et mon livreur pour ce colis.",
              "أوافق على مشاركة العنوان مع الشركة والسائق لتوصيل هذا الطرد.",
              "Share this address with the carrier and driver for this delivery.",
            )}
          </label>
          <button disabled={!pin}>
            {t(
              "Confirmer mon adresse de livraison",
              "تأكيد وإرسال موقع التسليم",
              "Confirm delivery address",
            )}
          </button>
        </form>
      )}
      <p>Powered by WASSAL DZ</p>
    </section>
  );
}
