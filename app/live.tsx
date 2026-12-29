import { useState, useEffect } from "react";
import { Radio, Truck, Clock3, Navigation, PackageCheck } from "lucide-react";
import type { Translate, Data } from "./console";
import { api, isDemo } from "./api";
export type Position = {
  driver: string;
  name: string;
  lat: number;
  lng: number;
  accuracy: number;
  updated: string;
};
export function Share({ enabled, t }: { enabled: boolean; t: Translate }) {
  const [on, set] = useState(false),
    [status, S] = useState("");
  useEffect(() => {
    if (!on || !enabled) {
      set(false);
      return;
    }
    let busy = false,
      active = true,
      last = 0;
    const stop = () => {
      if (document.hidden) set(false);
    };
    document.addEventListener("visibilitychange", stop);
    const watch = navigator.geolocation.watchPosition(
      async (p) => {
        if (
          !active ||
          busy ||
          Date.now() - last < 10000 ||
          Date.now() - p.timestamp > 30000
        )
          return;
        last = Date.now();
        busy = true;
        try {
          const { latitude: lat, longitude: lng, accuracy } = p.coords;
          await api("position", { lat, lng, accuracy, consent: true });
          if (active)
            S(
              "± " +
                Math.round(accuracy) +
                " m · " +
                new Date().toLocaleTimeString(),
            );
        } catch {
          if (active) {
            S("GPS error");
            set(false);
          }
        } finally {
          busy = false;
        }
      },
      () => {
        if (active) {
          S("GPS error");
          set(false);
        }
      },
      { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 },
    );
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watch);
      document.removeEventListener("visibilitychange", stop);
      api("position", { stop: true }).catch(() => {});
    };
  }, [on, enabled]);
  if (!enabled) return null;
  return (
    <div className="box spread">
      <div>
        <strong>
          {t("Position en tournée", "موقعك أثناء الجولة", "Route location")}
        </strong>
        <small>
          {on
            ? status || "GPS…"
            : status === "GPS error"
              ? t("GPS indisponible", "تعذر تحديد الموقع", "GPS unavailable")
              : t(
                  "Visible par votre entreprise pendant la livraison, écran actif.",
                  "تشوفه شركتك أثناء التوصيل والشاشة مفتوحة.",
                  "Shared with your company during delivery while visible.",
                )}
        </small>
      </div>
      <button
        className={on ? "" : "light"}
        onClick={() => {
          if (!navigator.geolocation) return S("GPS error");
          S("");
          set(!on);
        }}
      >
        <Radio />
        {on
          ? t("Arrêter", "إيقاف المشاركة", "Stop sharing")
          : t("Partager le GPS", "مشاركة الموقع", "Share GPS")}
      </button>
    </div>
  );
}
type Tracking = {
  name: string;
  ref: string;
  amount: number;
  km: number | null;
  minutes: number | null;
  stops: number | null;
  status: string;
};
export function Track({
  token,
  t,
  labels,
}: {
  token: string;
  t: Translate;
  labels: Record<string, string>;
}) {
  const [p, P] = useState<Tracking>(),
    [err, E] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const r = await api("track/" + token);
        if (active) {
          P(r);
          E("");
        }
      } catch (e) {
        if (active) {
          P(undefined);
          E((e as Error).message);
        }
      }
    };
    load();
    const timer = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [token]);
  if (!p)
    return (
      <div className="panel narrow">
        {err
          ? t(
              "Suivi indisponible ou expiré",
              "رابط التتبّع منتهي أو غير متاح",
              "Tracking unavailable or expired",
            )
          : "…"}
      </div>
    );
  return (
    <section className="panel narrow tracker">
      <div>
        <small>
          <i />
          {p.name} · {p.ref}
        </small>
        <h2>{labels[p.status]}</h2>
        {p.status === "delivered" ? <PackageCheck /> : <Truck />}
      </div>
      {p.status === "transit" && p.km != null && (
        <>
          <div className="trackstats">
            <b>
              <Clock3 />≈ {p.minutes} min
            </b>
            <b>
              <Navigation />≈ {p.km} km
            </b>
          </div>
          <p>
            {t(
              "Estimation à vol d’oiseau, hors trafic.",
              "تقدير حسب المسافة المباشرة دون حركة المرور.",
              "Straight-line estimate without traffic.",
            )}
          </p>
        </>
      )}
      {p.stops != null && (
        <p>
          {t("Arrêts avant vous", "توقفات قبلك", "Stops ahead")} · {p.stops}
        </p>
      )}
      <strong>COD · {p.amount.toLocaleString()} DZD</strong>
      <p>
        {t(
          "Lien privé · 48 h",
          "رابط خاص · 48 ساعة",
          "Private link · 48 hours",
        )}
      </p>
    </section>
  );
}
export function Messaging({
  data,
  t,
  save,
}: {
  data: Data;
  t: Translate;
  save: (channel: string) => void;
}) {
  const states: Record<string, string> = {
    accepted: t(
      "Accepté par le fournisseur",
      "قبله المزوّد",
      "Provider accepted",
    ),
    pending: t("En attente", "في الانتظار", "Pending"),
    simulated: t("Simulation", "محاكاة", "Simulated"),
    cancelled: t("Annulé", "ملغى", "Cancelled"),
    failed: t("Échec", "فشل", "Failed"),
    sending: t("Envoi…", "جار الإرسال", "Sending"),
    disabled: t("Désactivé", "معطّل", "Disabled"),
  };
  return (
    <>
      <section className="box">
        <h3>
          {t(
            "Envoi automatique du lien de localisation",
            "إرسال رابط الموقع تلقائياً",
            "Automatic location requests",
          )}
        </h3>
        <p>
          {isDemo()
            ? t(
                "Simulation uniquement. Aucun envoi réel.",
                "محاكاة فقط، لا تُرسل أي رسالة حقيقية.",
                "Simulation only. No real messages.",
              )
            : t(
                "Activez uniquement pour les destinataires consentants. Les frais opérateur s’appliquent.",
                "فعّل فقط للمستلمين الموافقين. تطبّق رسوم المزوّد.",
                "Use only with recipient consent. Provider fees apply.",
              )}
        </p>
        <div className="row">
          {["off", "sms", "whatsapp"].map((k) => (
            <button
              key={k}
              disabled={k !== "off" && !data.channels.includes(k)}
              className={data.u.channel === k ? "" : "light"}
              onClick={() => {
                if (
                  k === "off" ||
                  isDemo() ||
                  confirm(
                    t(
                      "Activer les envois payants ?",
                      "تفعيل الرسائل المدفوعة؟",
                      "Enable paid sending?",
                    ),
                  )
                )
                  save(k);
              }}
            >
              {k === "off" ? states.disabled : k === "sms" ? "SMS" : "WhatsApp"}
            </button>
          ))}
        </div>
        {!data.channels.length && (
          <small>
            {t(
              "Configurez le fournisseur et le domaine HTTPS du serveur.",
              "يلزم إعداد المزوّد وعنوان HTTPS في الخادم.",
              "Configure provider and HTTPS origin on the server.",
            )}
          </small>
        )}
      </section>
      <section className="box">
        <h3>{t("Derniers envois", "آخر الرسائل", "Recent requests")}</h3>
        {!data.messages.length
          ? "—"
          : data.messages.map((m) => (
              <div key={m.id} className="item">
                <b>{m.ref}</b>
                <span>{m.channel}</span>
                <span>{states[m.state]}</span>
                <small>{new Date(m.created).toLocaleString()}</small>
              </div>
            ))}
      </section>
    </>
  );
}
