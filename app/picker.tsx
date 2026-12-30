import type { Position } from "./live";
import { insideAlgeria } from "./country";
import SearchAddress from "./search";
import { useState, useEffect, useRef } from "react";
import type { Map as GeoMap } from "leaflet";
import { LocateFixed, CheckCircle } from "lucide-react";
import { api } from "./api";
type Point = {
  lat: number;
  lng: number;
  accuracy?: number;
  ref?: string;
  customer?: string;
  city?: string;
  status?: string;
};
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
  const [locating, busy] = useState(false);
  const [notice, notify] = useState("");
  const requestId = useRef(0);
  function P(point: Point) {
    requestId.current++;
    busy(false);
    notify("");
    setPin(point);
    E("");
  }
  const [pin, setPin] = useState<Point>(),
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
  const [ready, setReady] = useState(0);
  const [offline, setOffline] = useState(false);
  const key = JSON.stringify(points?.map((p) => [p.lat, p.lng, p.ref]));
  const details = JSON.stringify(
    points?.map((p) => [p.status, p.customer, p.city]),
  );
  const liveKey = JSON.stringify(positions);
  const vehicles = useRef<import("leaflet").LayerGroup | null>(null);
  useEffect(() => {
    let closed = false;
    let watcher: ResizeObserver | undefined;
    import("leaflet").then((L) => {
      if (closed || !el.current) return;
      const m = (map.current = L.map(el.current, {
        scrollWheelZoom: !token,
      }).setView([36.75, 3.06], 10));
      watcher = new ResizeObserver(() => m.invalidateSize());
      watcher.observe(el.current);
      L.control.scale({ imperial: false }).addTo(m);
      let me: import("leaflet").CircleMarker | undefined;
      let ring: import("leaflet").Circle | undefined;
      const button = L.DomUtil.create("button", "locate");
      button.type = "button";
      button.textContent = t("Ma position", "موقعي", "My location");
      m.on("locationfound", (e) => {
        me?.remove();
        ring?.remove();
        ring = L.circle(e.latlng, {
          radius: e.accuracy,
          weight: 1,
          interactive: false,
        }).addTo(m);
        me = L.circleMarker(e.latlng, {
          radius: 8,
          color: "white",
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
          .addTo(m)
          .bindTooltip("± " + Math.round(e.accuracy) + " m");
      });
      const control = new L.Control({ position: "topright" });
      control.onAdd = () => {
        L.DomEvent.disableClickPropagation(button);
        button.onclick = gps;
        return button;
      };
      control.addTo(m);

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
        referrerPolicy: "origin",
      })
        .on("tileerror", () => setOffline(true))
        .on("tileload", () => setOffline(false))
        .addTo(m);
      if (points) {
        if (points.length)
          m.fitBounds(
            points.map((p) => [p.lat, p.lng]),
            { animate: false, maxZoom: 15, padding: [30, 30] },
          );
      } else m.on("click", (e) => P({ lat: e.latlng.lat, lng: e.latlng.lng }));
      setReady((n) => n + 1);
    });
    return () => {
      closed = true;
      requestId.current++;
      busy(false);
      watcher?.disconnect();
      map.current?.stop();
      map.current?.remove();
      map.current = null;
    };
  }, [key, done, !!info, token, t("fr", "ar", "en")]);
  useEffect(() => {
    const m = map.current;
    if (!m || !points) return;
    let closed = false;
    let clear = () => {};
    import("leaflet").then((L) => {
      if (closed) return;
      const card = (p: Point) => {
        const card = document.createElement("div");
        card.className = "parcelCard";
        for (const line of [p.ref, p.customer, p.city]) {
          if (!line) continue;
          const row = document.createElement("span");
          row.textContent = line;
          card.append(row);
        }
        const go = document.createElement("a");
        go.href = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
        go.target = "_blank";
        go.rel = "noreferrer";
        go.textContent = t("Itinéraire", "الاتجاهات", "Directions");
        card.append(go);
        return card;
      };
      const layer = L.layerGroup().addTo(m);
      const draw = () => {
        layer.clearLayers();
        const zoom = m.getZoom();
        const groups: { x: number; y: number; items: Point[] }[] = [];
        for (const p of points) {
          const { x, y } = m.project(p, zoom);
          const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < 32);
          if (near) near.items.push(p);
          else groups.push({ x, y, items: [p] });
        }
        for (const { items } of groups) {
          const [first] = items;
          if (items.length === 1) {
            L.marker(first, {
              icon: L.divIcon({
                className: "dot " + (first.status || ""),
                iconSize: [22, 22],
              }),
              title: first.ref,
            })
              .addTo(layer)
              .bindPopup(card(first));
            continue;
          }
          const marker = L.marker(first, {
            icon: L.divIcon({
              className: "cluster",
              html: String(items.length),
              iconSize: [34, 34],
            }),
            title: String(items.length),
          }).addTo(layer);
          if (zoom < 17)
            marker.on("click", () => m.setView(first, Math.min(zoom + 3, 17)));
          else {
            const list = document.createElement("div");
            list.className = "parcelList";
            list.append(...items.map(card));
            marker.bindPopup(list);
          }
        }
      };
      m.on("zoomend", draw);
      draw();

      clear = () => {
        m.off("zoomend", draw);
        layer.remove();
      };
    });
    return () => {
      closed = true;
      clear();
    };
  }, [key, details, ready]);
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
  }, [liveKey, ready]);

  useEffect(() => {
    let closed = false;
    let clear = () => {};
    if (pin)
      import("leaflet").then((L) => {
        if (closed || !map.current) return;
        const marker = L.marker(pin, {
          draggable: true,
          icon: L.divIcon({ className: "dot", iconSize: [24, 24] }),
        }).addTo(map.current);
        marker.on("dragend", () => {
          const { lat, lng } = marker.getLatLng();
          P({ lat, lng });
        });
        const area = pin.accuracy
          ? L.circle(pin, {
              radius: pin.accuracy,
              weight: 1,
              color: "#047e5d",
              interactive: false,
            }).addTo(map.current)
          : null;
        clear = () => {
          marker.remove();
          area?.remove();
        };
      });
    return () => {
      closed = true;
      clear();
    };
  }, [pin, ready]);
  function gps() {
    E("");
    notify("");
    if (!navigator.geolocation) return notify("gps");
    const id = ++requestId.current;
    busy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (id !== requestId.current) return;
        busy(false);
        const { latitude: lat, longitude: lng, accuracy } = c;
        if (!insideAlgeria(lat, lng)) return notify("outside");
        if (!Number.isFinite(accuracy) || accuracy > 100)
          return notify("coarse");
        const m = map.current;
        if (!m) return;
        if (points) m.fire("locationfound", { latlng: { lat, lng }, accuracy });
        else P({ lat, lng, accuracy });
        notify("ok");
        m.setView([lat, lng], accuracy <= 30 ? 17 : 16);
      },
      (e) => {
        if (id === requestId.current) {
          busy(false);
          notify(e.code === 1 ? "denied" : "gps");
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }
  const feedback = (locating || notice) && (
    <p role="status" className="gpsFeedback">
      {locating
        ? t("Recherche de votre position…", "جاري تحديد الموقع…", "Locating…")
        : notice === "outside"
          ? t(
              "Position hors d’Algérie. Recherchez votre adresse ou réessayez avec le GPS du téléphone.",
              "الموقع خارج الجزائر. ابحث عن عنوانك أو جرّب GPS الهاتف.",
              "Location outside Algeria. Search your address or try your phone’s GPS.",
            )
          : notice === "coarse"
            ? t(
                "Précision insuffisante (plus de 100 m). Recherchez votre adresse ou réessayez dehors.",
                "الدقة ضعيفة (أكثر من 100 متر). ابحث عن العنوان أو جرّب في مكان مفتوح.",
                "Accuracy worse than 100 m. Search your address or try outdoors.",
              )
            : notice === "denied"
              ? t(
                  "Autorisez la localisation dans votre navigateur.",
                  "اسمح بتحديد الموقع في المتصفح.",
                  "Allow location access in your browser.",
                )
              : notice === "ok"
                ? t(
                    "Vérifiez votre position sur la carte.",
                    "تأكد من موقعك على الخريطة.",
                    "Check your location on the map.",
                  )
                : t(
                    "Position indisponible. Recherchez votre adresse.",
                    "الموقع غير متاح. ابحث عن عنوانك.",
                    "Location unavailable. Search your address.",
                  )}
    </p>
  );
  const mapError = t(
    "Carte indisponible. Vérifiez la connexion.",
    "تعذر تحميل الخريطة. تحقق من الاتصال.",
    "Map unavailable. Check your connection.",
  );
  const search = (
    <SearchAddress
      initial={info ? [info.address, info.city].filter(Boolean).join(", ") : ""}
      t={t}
      select={async ({ lat, lng, label }) => {
        const L = await import("leaflet");
        if (!map.current) return;
        requestId.current++;
        busy(false);
        notify("");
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
        {feedback}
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
        {offline && <p role="status">{mapError}</p>}
        <div className="geo" dir="ltr" ref={el} />
        <div className="legend">
          <span>{t("En cours", "قيد التحضير", "Open")}</span>
          <span className="transit">
            {t("En livraison", "قيد التوصيل", "In transit")}
          </span>
          <span className="delivered">
            {t("Livré", "تم التسليم", "Delivered")}
          </span>
        </div>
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
          {feedback}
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
          {offline && <p role="status">{mapError}</p>}
          <div ref={el} dir="ltr" className="geo" />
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
          <button disabled={!pin || locating}>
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
