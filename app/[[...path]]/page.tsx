"use client";
import Importer from "../importer";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  Box,
  ArrowRight,
  ArrowUpRight,
  Globe2,
  MapPin,
  Route,
  Truck,
  Navigation,
  Check,
  Link2,
  ShieldCheck,
  MapPinned,
  Users,
  LogOut,
  Plus,
  Phone,
  LocateFixed,
  Copy,
  ChevronRight,
  PackageCheck,
  Moon,
  Sun,
  Package,
  Radio,
  Clock,
} from "lucide-react";
import Picker from "../picker";
import { api } from "../api";
type Parcel = {
  id: string;
  ref: string;
  customer: string;
  city: string;
  address?: string;
  external_id?: string;
  phone: string;
  lat: number;
  lng: number;
  status: string;
  note: string;
  amount: number;
  paid: boolean;
  driver: string;
  reason: string;
};
type Person = { id: string; name: string; email: string };
type Company = Person & { cap: number; active: boolean; total: number };
type Data = {
  u: Person & { role: string; brand: string; active: boolean };
  drivers: Person[];
  parcels: Parcel[];
  companies: Company[];
  leads: Person[];
};
function Logo() {
  return (
    <a className="logo" href="/" dir="ltr">
      <svg width="38" height="42" viewBox="0 0 40 44">
        <path
          fill="#059669"
          d="M20 43Q1 29 1 19A19 19 0 1 1 39 19Q39 29 20 43"
        />
        <path
          d="M10 14L20 9 30 14V25L20 31 10 25Z M10 14L20 20 30 14M20 20V31"
          stroke="white"
          strokeWidth="2.2"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      WASSAL <em>DZ</em>
    </a>
  );
}
export default function Page() {
  const path = usePathname(),
    [lang, L] = useState(0),
    [dark, D] = useState(false),
    [info, I] = useState<Data>(),
    [err, E] = useState(""),
    [done, F] = useState(false),
    [busy, B] = useState(false),
    [step, S] = useState(2),
    [tab, T] = useState(0),
    [filter, H] = useState(""),
    [link, K] = useState(""),
    [query, Q] = useState("");
  const t = (fr: string, ar: string, en: string) => [fr, ar, en][lang],
    loc = path.startsWith("/location/"),
    dash = path === "/dashboard",
    login = path === "/login",
    register = path === "/register";
  const steps = [
    t("Envoyez le lien", "أرسل الرابط", "Send the link"),
    t("Confirmez la position", "تأكيد الموقع", "Confirm the pin"),
    t("Guidez le livreur", "وجّه السائق", "Guide the driver"),
  ];
  const labels: Record<string, string> = {
    waiting: t("Position requise", "بانتظار الموقع", "Awaiting pin"),
    ready: t("À attribuer", "جاهز للتعيين", "Ready"),
    assigned: t("Attribué", "تم التعيين", "Assigned"),
    transit: t("En livraison", "قيد التوصيل", "In transit"),
    delivered: t("Livré", "تم التسليم", "Delivered"),
    failed: t("Échec", "تعذّر التسليم", "Failed"),
  };
  const error = (e: Error) =>
    E(
      (
        {
          "401": t(
            "Identifiants incorrects",
            "بيانات الدخول غير صحيحة",
            "Invalid credentials",
          ),
          "410": t(
            "Lien expiré ou déjà utilisé",
            "رابط منتهي أو مستخدم",
            "Link expired or used",
          ),
          "409": t(
            "Conflit ou limite atteinte",
            "تعارض أو تجاوز الحد",
            "Conflict or limit reached",
          ),
        } as Record<string, string>
      )[e.message] ||
        t(
          "Vérifiez les données et la connexion",
          "تحقق من البيانات والاتصال",
          "Check details and connection",
        ),
    );
  async function refresh() {
    I(await api("dashboard"));
  }
  useEffect(() => {
    document.body.dataset.ready = "true";
    L(Number(localStorage.lang || 0));
    D(localStorage.dark === "true");
    if (!dash) return;
    const load = () =>
      refresh().catch((e) =>
        e.message === "401" ? location.replace("/login") : error(e),
      );
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [dash]);
  useEffect(() => {
    document.documentElement.lang = ["fr", "ar", "en"][lang];
    document.documentElement.dir = lang === 1 ? "rtl" : "ltr";
  }, [lang]);
  async function act(url: string, data: object = {}, form?: HTMLFormElement) {
    if (busy) return;
    B(true);
    E("");
    try {
      const r = await api(url, data);
      if (login || register || url === "logout") {
        location.href = url === "logout" ? "/" : "/dashboard";
        return;
      }
      if (r.link) K(location.origin + r.link);
      if (dash) {
        await refresh();
        form?.reset();
        T(0);
        H("");
        Q("");
      } else F(true);
    } catch (e) {
      error(e as Error);
    } finally {
      B(false);
    }
  }
  const field = (name: string, label: string, type = "text") => (
    <label>
      {label}
      <input
        name={name}
        required
        type={type}
        min={0}
        minLength={type === "password" ? 10 : 1}
        placeholder={
          type === "tel" ? "0555123456" : type === "password" ? "10+" : label
        }
      />
    </label>
  );
  const submit = (route: string) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    act(
      route,
      Object.fromEntries(new FormData(e.currentTarget)),
      e.currentTarget,
    );
  };
  const demo = t("Demander une démo", "اطلب عرضًا", "Request a demo"),
    connect = t("Connexion", "دخول", "Sign in"),
    create = t("Créer un compte", "إنشاء حساب", "Create account"),
    how = t("Comment ça marche", "كيف تعمل", "How it works"),
    features = t("Fonctionnalités", "المزايا", "Features"),
    name = t("Entreprise", "الشركة", "Company"),
    pass = t("Mot de passe", "كلمة المرور", "Password");
  const cta = (
    <a className="btn" href="/request-demo">
      {demo}
      <ArrowUpRight size={18} />
    </a>
  );
  const u = info?.u,
    admin = u?.role === "admin",
    parcels = info?.parcels || [],
    tabs = [
      t("Colis", "الطرود", "Parcels"),
      t("Carte", "الخريطة", "Map"),
      t("Livreurs", "السائقون", "Drivers"),
      t("Import Excel / API", "استيراد Excel / API", "Excel / API"),
      t("Nouveau colis", "طرد جديد", "New parcel"),
    ];
  const visible = parcels.filter(
    (p) =>
      (!filter || p.status === filter) &&
      [p.customer, p.ref, p.city, p.address, p.external_id, p.phone]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const success = (
    <section className="panel">
      <Check />
      {t(
        "Merci, votre demande est enregistrée.",
        "شكراً، تم تسجيل طلبك.",
        "Thank you, your request was saved.",
      )}
    </section>
  );
  return (
    <main className={dark ? "dark" : ""}>
      <header>
        <div className="wrap bar">
          <Logo />
          {path === "/" && (
            <nav>
              <a href="#product">{t("Produit", "المنتج", "Product")}</a>
              <a href="#features">{features}</a>
              <a href="#how">{how}</a>
            </nav>
          )}
          <div className="row">
            <button
              className="plain"
              onClick={() => {
                D(!dark);
                localStorage.dark = !dark;
              }}
              aria-label="Theme"
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <label className="row">
              <Globe2 />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => {
                  localStorage.lang = e.target.value;
                  L(+e.target.value);
                }}
              >
                {["FR", "عربي", "EN"].map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {dash ? (
              <button className="plain" onClick={() => act("logout")}>
                <LogOut />
              </button>
            ) : (
              !loc && (
                <>
                  <a href="/login">{connect}</a>
                  {cta}
                </>
              )
            )}
          </div>
        </div>
      </header>
      {err && (
        <div role="alert" onClick={() => E("")}>
          {err} ×
        </div>
      )}
      {path === "/" ? (
        <>
          <div className="wrap hero" id="product">
            <article>
              <small>
                <i />
                {t(
                  "Livraison du dernier kilomètre · Algérie",
                  "توصيل الميل الأخير · الجزائر",
                  "Last-mile delivery · Algeria",
                )}
              </small>
              <h1>
                {t(
                  "Chaque colis, directement",
                  "كل طرد يوصل",
                  "Every parcel, straight",
                )}{" "}
                <em>
                  {t("à la bonne adresse.", "لباب الدار", "to the right door.")}
                </em>
              </h1>
              <p>
                {t(
                  "Collectez la position exacte de vos clients, organisez vos zones et guidez vos livreurs jusqu’à la porte.",
                  "احصل على موقع زبائنك بدقة، نظّم مناطق التوصيل ووجّه سائقيك حتى باب الدار.",
                  "Collect precise customer locations, organize delivery zones and guide drivers right to the door.",
                )}
              </p>
              <div className="row">
                {cta}
                <a href="#how" className="btn light">
                  {t(
                    "Découvrir la plateforme",
                    "اكتشف المنصة",
                    "Explore platform",
                  )}
                  <ArrowRight />
                </a>
              </div>
            </article>
            <div className="mapart" dir="ltr">
              <div className="maplabel">
                <Radio />
                {t("Tournée · Alger", "جولة · الجزائر", "Route · Algiers")}
              </div>
              <div className="zoom">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    onClick={() => S(i)}
                    className={step === i ? "active" : ""}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button
                aria-label="Destination"
                onClick={() => S(1)}
                className="pin"
              >
                <MapPin fill="#059669" color="white" />
              </button>
              <button
                aria-label="Driver"
                className="vehicle"
                style={{
                  left: [18, 34, 50][step] + "%",
                  top: [69, 52, 43][step] + "%",
                }}
                onClick={() => S((step + 1) % 3)}
              >
                <Navigation fill="white" />
              </button>
              <div className="float">
                <div className="tile">
                  <Package />
                </div>
                <div>
                  <b>DZ-2026-0842</b>
                  <br />
                  <span>
                    {[labels.waiting, labels.ready, labels.transit][step]}
                  </span>
                </div>
                <button onClick={() => S((step + 1) % 3)} aria-label="Next">
                  <ChevronRight />
                </button>
              </div>
            </div>
          </div>
          <section className="band" id="features">
            <div className="wrap trio">
              {[MapPinned, Route, Truck].map((Icon, i) => (
                <div key={i}>
                  <Icon />
                  <b>
                    {
                      [
                        t(
                          "Adresses GPS précises",
                          "عناوين دقيقة",
                          "Precise GPS addresses",
                        ),
                        t(
                          "Distribution par zone",
                          "توزيع حسب المنطقة",
                          "Zone dispatch",
                        ),
                        t(
                          "Navigation chauffeur",
                          "ملاحة السائق",
                          "Driver navigation",
                        ),
                      ][i]
                    }
                  </b>
                </div>
              ))}
            </div>
          </section>
          <section className="wrap space" id="how">
            <h2>{how}</h2>
            <div className="trio">
              {steps.map((s, i) => (
                <button
                  key={s}
                  className="panel"
                  onClick={() => {
                    S(i);
                    location.hash = "product";
                  }}
                >
                  <em>0{i + 1}</em>
                  {s}
                  <ArrowUpRight />
                </button>
              ))}
            </div>
            <a className="btn" href="/register">
              {create}
              <ArrowRight />
            </a>
          </section>
        </>
      ) : loc ? (
        <Picker token={path.split("/")[2]} t={t} />
      ) : !dash ? (
        <section className="panel narrow">
          {done ? (
            success
          ) : (
            <form
              method="post"
              onSubmit={submit(
                login ? "login" : register ? "register" : "demo",
              )}
            >
              <h2>{login ? connect : register ? create : demo}</h2>
              {!login && field("name", name)}
              {field("email", "Email", "email")}
              {(login || register) && field("password", pass, "password")}
              <button disabled={busy}>
                {login ? connect : register ? create : demo}
                <ArrowRight />
              </button>
              <a href={register ? "/login" : "/register"}>
                {register ? connect : create}
              </a>
            </form>
          )}
        </section>
      ) : !info ? (
        <p>…</p>
      ) : (
        <section className="wrap space">
          <small>
            {u?.brand || "WASSAL DZ"} / {u?.role}
          </small>
          <h2>{u?.name}</h2>
          {u?.role === "owner" ? (
            <>
              <h3>{name}</h3>
              {info.companies.map((c) => (
                <form
                  method="post"
                  className="panel row"
                  key={c.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    act("companies/" + c.id, {
                      cap: Number(d.get("cap")),
                      active: d.has("active"),
                    });
                  }}
                >
                  <b>
                    {c.name} · {c.total}
                  </b>
                  <label>
                    Quota
                    <input
                      type="number"
                      min="1"
                      name="cap"
                      defaultValue={c.cap}
                    />
                  </label>
                  <label>
                    Active
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={c.active}
                    />
                  </label>
                  <button>
                    <Check />
                  </button>
                </form>
              ))}
              <h3>Démo</h3>
              {info.leads.map((l) => (
                <p key={l.id}>
                  {l.name} · {l.email}
                </p>
              ))}
            </>
          ) : (
            <>
              {!u?.active && (
                <p>
                  {t("Compte suspendu", "الحساب موقوف", "Account suspended")}
                </p>
              )}
              <div className="trio metrics">
                {[tabs[0], labels.delivered, "COD · DZD"].map((v, i) => (
                  <section className="panel" key={v}>
                    {v}
                    <h2>
                      {
                        [
                          parcels.length,
                          parcels.filter((p) => p.paid).length,
                          parcels
                            .reduce((a, p) => a + (p.paid ? p.amount : 0), 0)
                            .toLocaleString(),
                        ][i]
                      }
                    </h2>
                  </section>
                ))}
              </div>
              <div className="row tabs">
                {tabs.slice(0, admin ? 5 : 2).map((v, i) => (
                  <button
                    key={v}
                    className={tab === i ? "" : "light"}
                    onClick={() => {
                      T(i);
                      E("");
                    }}
                  >
                    {i === 4 && <Plus />}
                    {v}
                  </button>
                ))}
              </div>
              {link && (
                <section className="panel">
                  <b>
                    {t(
                      "Lien privé · 48 h",
                      "رابط خاص · 48 ساعة",
                      "Private link · 48 h",
                    )}
                  </b>
                  <input
                    readOnly
                    value={link}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="row">
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          F(true);
                          setTimeout(() => F(false), 2200);
                        } catch {
                          E("Copy manually");
                        }
                      }}
                    >
                      {done ? <Check /> : <Copy />}
                    </button>
                    <a
                      className="btn"
                      href={"https://wa.me/?text=" + encodeURIComponent(link)}
                    >
                      WhatsApp
                    </a>
                    <button className="light" onClick={() => K("")}>
                      ×
                    </button>
                  </div>
                </section>
              )}
              {tab === 3 ? (
                <Importer refresh={refresh} t={t} />
              ) : tab === 4 ? (
                <form
                  method="post"
                  className="panel"
                  onSubmit={submit("parcels")}
                >
                  {field("customer", t("Destinataire", "المستلم", "Recipient"))}
                  {field("phone", t("Téléphone", "الهاتف", "Phone"), "tel")}
                  {field("city", t("Commune", "البلدية", "Town"))}
                  <input
                    name="address"
                    placeholder={t("Adresse", "العنوان", "Address")}
                    maxLength={300}
                  />
                  {field("amount", "COD · DZD", "number")}
                  <button disabled={busy}>
                    {tabs[4]}
                    <Plus />
                  </button>
                </form>
              ) : tab === 2 ? (
                <>
                  <form
                    method="post"
                    className="panel"
                    onSubmit={submit("drivers")}
                  >
                    {field("name", t("Nom", "الاسم", "Name"))}
                    {field("email", "Email", "email")}
                    {field("password", pass, "password")}
                    <button disabled={busy}>
                      <Plus />
                      {tabs[2]}
                    </button>
                  </form>
                  {info.drivers.map((d) => (
                    <section className="panel" key={d.id}>
                      {d.name} · {d.email}
                    </section>
                  ))}
                </>
              ) : (
                <>
                  <div className="row tools">
                    <input
                      placeholder={t("Recherche…", "بحث…", "Search…")}
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                    />
                    <select value={filter} onChange={(e) => H(e.target.value)}>
                      <option value="">{t("Tous", "الكل", "All")}</option>
                      {Object.entries(labels).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  {tab === 1 ? (
                    <Picker points={visible.filter((p) => p.lat)} t={t} />
                  ) : !visible.length ? (
                    <p>{t("Aucun colis", "لا توجد طرود", "No parcels")}</p>
                  ) : (
                    visible.map((p) => (
                      <section className="panel shipment" key={p.id}>
                        <div>
                          <small>
                            {p.ref}{" "}
                            {p.external_id?.startsWith("auto:")
                              ? ""
                              : p.external_id}
                          </small>
                          <h3>
                            {p.customer} · {p.city}
                          </h3>
                          <div>{p.address}</div>
                          {p.note} {p.reason}
                          <div className="row">
                            <a href={"tel:" + p.phone}>{p.phone}</a> ·{" "}
                            {p.amount} DZD
                          </div>
                        </div>
                        <b>{labels[p.status]}</b>
                        <div className="row">
                          {p.lat && (
                            <a
                              className="btn light"
                              href={
                                "https://www.google.com/maps/dir/?api=1&destination=" +
                                p.lat +
                                "," +
                                p.lng
                              }
                            >
                              <Navigation />
                              Maps
                            </a>
                          )}
                          {admin ? (
                            p.status === "waiting" ? (
                              <button
                                onClick={() =>
                                  act("parcels/" + p.id + "/location-request")
                                }
                              >
                                <Link2 />
                                {t("Renouveler", "تجديد", "Renew")}
                              </button>
                            ) : ["ready", "failed", "assigned"].includes(
                                p.status,
                              ) ? (
                              info.drivers.length ? (
                                <select
                                  value={p.driver || ""}
                                  onChange={(e) =>
                                    act("parcels/" + p.id + "/assign", {
                                      driver: e.target.value,
                                    })
                                  }
                                >
                                  <option disabled value="">
                                    {tabs[2]}
                                  </option>
                                  {info.drivers.map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <button onClick={() => T(2)}>
                                  + {tabs[2]}
                                </button>
                              )
                            ) : null
                          ) : p.status === "assigned" ? (
                            <button
                              onClick={() =>
                                act("parcels/" + p.id + "/status", {
                                  status: "transit",
                                })
                              }
                            >
                              {labels.transit}
                            </button>
                          ) : p.status === "transit" ? (
                            <>
                              <button
                                onClick={() =>
                                  confirm("COD · " + p.amount + " DZD ?") &&
                                  act("parcels/" + p.id + "/status", {
                                    status: "delivered",
                                    paid: true,
                                  })
                                }
                              >
                                {labels.delivered}
                              </button>
                              <button
                                className="light"
                                onClick={() => {
                                  const reason = prompt(
                                    t("Motif", "السبب", "Reason"),
                                  );
                                  if (reason)
                                    act("parcels/" + p.id + "/status", {
                                      status: "failed",
                                      reason,
                                    });
                                }}
                              >
                                {labels.failed}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </section>
                    ))
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
