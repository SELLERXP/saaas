import { Share, Messaging, type Position } from "./live";
import { useState, type ReactNode } from "react";
import {
  Bell,
  LayoutDashboard,
  Building2,
  Truck,
  Package,
  MapPinned,
  Users,
  Route,
  FileSpreadsheet,
  ChartNoAxesCombined,
  Wallet,
  Settings,
  Headphones,
  History,
  KeyRound,
  ReceiptText,
  Layers,
  ArrowUpRight,
  Plus,
  Send,
  CheckCircle2,
  MapPin,
  Clock3,
  ArrowRightLeft,
  Download,
  Search,
  RefreshCw,
  UserRound,
  Inbox,
  ShieldCheck,
  CalendarDays,
  Navigation,
  Undo2,
  Check,
  Printer,
} from "lucide-react";
import { api, routeFor, isDemo } from "./api";
import Papa from "papaparse";
export type Translate = (fr: string, ar: string, en: string) => string;
export type Person = {
  id: string;
  name: string;
  email: string;
  zone: string;
  available: boolean;
};
type Company = {
  id: string;
  name: string;
  cap: number;
  plan: string | null;
  trial: boolean;
  active: boolean;
  expires: string | null;
  total: number;
  used: number;
  located: number;
  drivers: number;
  integrated: boolean;
};
export type Parcel = {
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
  created: string;
  settled: string | null;
  stop_no: number | null;
};
type Plan = { name: string; price: number; quota: number };
type Bill = {
  id: number;
  name: string;
  period: string;
  plan: string;
  amount: number;
  paid: string | null;
};
export type Data = {
  positions: Position[];
  channels: string[];
  messages: {
    id: number;
    ref: string;
    state: string;
    channel: string;
    created: string;
  }[];
  u: Person & Company & { channel: string; role: string; brand: string };
  drivers: Person[];
  parcels: Parcel[];
  companies: Company[];
  plans: Plan[];
  leads: Person[];
  bills: Bill[];
  tickets: { id: number; name: string; body: string; reply: string }[];
  events: {
    id: number;
    name: string;
    event: string;
    ref: string;
    created: string;
  }[];
  days: { day: string; n: number }[];
  cities: { city: string; n: number }[];
};
const fmt = (n: number) => n.toLocaleString("fr-FR");
const cash = (n: number) => fmt(n) + " DZD";
const date = (x: string) => new Date(x).toLocaleDateString("fr-FR");
export function Demo({ t }: { t: Translate }) {
  const [busy, B] = useState(false),
    [err, E] = useState(false);
  async function enter(role: string) {
    B(true);
    E(false);
    try {
      if (role === "recipient") {
        const result = await api("sample-recipient", {});
        location.href = result.link;
        return;
      }
      await api("switch", { role });
      location.href = routeFor(role) + "?demo=1";
    } catch {
      E(true);
      B(false);
    }
  }
  return (
    <section className="wrap demoHub">
      <small>
        <i />
        WASSAL DZ · DEMO
      </small>
      <h1>
        {t(
          "Choisissez votre espace",
          "اختار لوحة التحكم",
          "Choose a workspace",
        )}
      </h1>
      <p>
        {t(
          "Données fictives isolées, réinitialisées au redémarrage.",
          "بيانات تجريبية معزولة تتم إعادة ضبطها عند إعادة التشغيل.",
          "Isolated sample data resets on restart.",
        )}
      </p>
      <div className="trio">
        {[ShieldCheck, Building2, Truck].map((Icon, i) => (
          <button
            disabled={busy}
            className="panel"
            key={i}
            onClick={() => enter(["owner", "admin", "driver"][i])}
          >
            <Icon />
            <h3>
              {
                [
                  t("Propriétaire", "مالك المنصة", "Owner"),
                  t("Entreprise", "شركة التوصيل", "Delivery company"),
                  t("Livreur", "السائق", "Driver"),
                ][i]
              }
            </h3>
            <span>{["Super Admin", "Atlas Express", "Amine Benali"][i]}</span>
            <ArrowUpRight />
          </button>
        ))}
      </div>
      <button
        disabled={busy}
        className="light"
        onClick={() => enter("recipient")}
      >
        <MapPin />
        {t(
          "Tester le lien du destinataire",
          "جرّب تحديد الموقع كزبون",
          "Try recipient location sharing",
        )}
      </button>
      {err && (
        <p role="alert">
          {t(
            "Démarrez le mode local et réessayez.",
            "شغّل النسخة المحلية وأعد المحاولة.",
            "Start local development and retry.",
          )}
        </p>
      )}
      <a href="/login">
        {t(
          "Connexion à mon compte",
          "دخول لحسابي الفعلي",
          "Sign into my account",
        )}
      </a>
    </section>
  );
}
type Props = {
  data: Data;
  t: Translate;
  tab: number;
  go: (n: number, status?: string, query?: string) => void;
  labels: Record<string, string>;
  refresh: () => Promise<void>;
  children: ReactNode;
};
export default function Console({
  data,
  t,
  tab,
  go,
  labels,
  refresh,
  children,
}: Props) {
  const { u, bills, events, tickets } = data,
    owner = u.role === "owner",
    admin = u.role === "admin",
    driver = u.role === "driver",
    companies = data.companies || [],
    parcels = data.parcels || [],
    drivers = data.drivers || [];
  const [busy, B] = useState(false),
    [notice, N] = useState(""),
    [search, S] = useState(""),
    [bad, F] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const live = (c: Company) => c.active && (!c.expires || c.expires >= today);
  const total = owner
    ? companies.reduce((a, c) => a + c.total, 0)
    : parcels.length;
  const located = owner
    ? companies.reduce((a, c) => a + c.located, 0)
    : parcels.filter((p) => p.lat).length;
  const collected = parcels.filter((p) => p.paid),
    sum = collected.reduce((a, p) => a + p.amount, 0);
  const active = companies.filter(live);
  const mrr = active.reduce(
    (a, c) =>
      a + (c.trial ? 0 : data.plans.find((p) => p.name === c.plan)?.price || 0),
    0,
  );
  const count = (s: string) => parcels.filter((p) => p.status === s).length;
  const rate = (a: number, b: number) =>
    b ? Math.round((a * 100) / b) + "%" : "—";
  const home = t("Vue d’ensemble", "نظرة عامة", "Overview"),
    team = t("Livreurs", "السائقون", "Drivers"),
    money = t("Encaissements", "التحصيل", "Collections"),
    customers = t("Clients", "الزبائن", "Customers"),
    reports = t("Rapports", "التقارير", "Reports"),
    company = t("Entreprises", "الشركات", "Companies"),
    plans = t("Abonnements", "الاشتراكات", "Subscriptions"),
    billing = t("Factures", "الفواتير", "Invoices"),
    newOrder = t("Nouveau colis", "طرد جديد", "New parcel"),
    parcel = t("Colis", "الطرود", "Parcels"),
    dispatch = t("Répartition", "التوزيع", "Dispatch"),
    save = t("Enregistrer", "حفظ", "Save"),
    empty = t("Aucun résultat", "لا توجد نتائج", "No results"),
    settings = t("Paramètres", "الإعدادات", "Settings"),
    support = t("Assistance", "الدعم", "Support"),
    activity = t("Activité", "سجل النشاط", "Activity"),
    create = t("Créer", "إنشاء", "Create"),
    price = t("Prix mensuel", "السعر الشهري", "Monthly price"),
    quota = t("Quota mensuel", "الحصة الشهرية", "Monthly quota"),
    trial = t("Essai", "تجريبي", "Trial"),
    enabled = t("Actif", "نشط", "Active"),
    until = t("Fin de validité", "نهاية الصلاحية", "Expires"),
    name = t("Nom", "الاسم", "Name"),
    due = t("En attente", "قيد الانتظار", "Pending"),
    paid = t("Payée", "مدفوعة", "Paid"),
    zone = t(
      "Communes séparées par une virgule. Vide = toutes.",
      "افصل البلديات بفاصلة إنجليزية. اتركها فارغة لكل المناطق.",
      "Comma-separated towns. Blank covers all.",
    );
  const nav: [number, string, typeof Truck][] = [[5, home, LayoutDashboard]];
  if (owner)
    nav.push(
      [10, company, Building2],
      [11, plans, Layers],
      [12, billing, ReceiptText],
      [13, t("Demandes de démo", "طلبات العرض", "Demo requests"), Inbox],
      [14, "API", KeyRound],
    );
  else {
    nav.push(
      [0, driver ? t("Mes colis", "طرودي", "My parcels") : parcel, Package],
      [1, t("Carte", "الخريطة", "Map"), MapPinned],
    );
    if (admin)
      nav.push(
        [2, team, Users],
        [6, dispatch, ArrowRightLeft],
        [
          3,
          t("Import Excel / API", "استيراد Excel / API", "Excel / API"),
          FileSpreadsheet,
        ],
        [7, customers, UserRound],
        [21, t("Messages", "الرسائل", "Messages"), Send],
        [15, t("Retours", "المرتجعات", "Returns"), Undo2],
      );
    nav.push(
      [8, money, Wallet],
      [9, t("Tournées", "الجولات", "Routes"), Route],
    );
    if (admin) nav.push([12, billing, ReceiptText]);
  }
  nav.push(
    [16, reports, ChartNoAxesCombined],
    [17, activity, History],
    [18, support, Headphones],
    [19, settings, Settings],
  );
  function jump(n: number, status = "", query = "") {
    N("");
    S("");
    go(n, status, query);
    window.scrollTo(0, 0);
  }
  async function change(url: string, body: object, form?: HTMLFormElement) {
    if (busy) return;
    B(true);
    N("");
    F(false);
    try {
      const result = await api(url, body);
      await refresh();
      form?.reset();
      N(
        url === "dispatch"
          ? t("Colis attribués", "طرود تم تعيينها", "Assigned") +
              " · " +
              result.assigned
          : t("Enregistré", "تم الحفظ", "Saved"),
      );
    } catch (e) {
      F(true);
      N(
        (e as Error).message === "409"
          ? t(
              "Doublon ou état modifié. Vérifiez les données.",
              "عنصر مكرر أو تغيّرت الحالة. راجع البيانات.",
              "Duplicate or changed status. Check data.",
            )
          : t(
              "Vérifiez les champs et les droits.",
              "راجع الحقول والصلاحيات.",
              "Check inputs and permissions.",
            ),
      );
    } finally {
      B(false);
    }
  }
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i - 6);
    const day = d.toISOString().slice(0, 10);
    return {
      day,
      n: owner
        ? data.days.find((x) => x.day === day)?.n || 0
        : parcels.filter((p) => p.created.startsWith(day)).length,
    };
  });
  const peak = Math.max(1, ...days.map((d) => d.n));
  const kpis: [string, string, typeof Truck, number, string?][] = owner
    ? [
        [company, fmt(companies.length), Building2, 10],
        [
          t("Abonnements payants", "اشتراكات مدفوعة", "Paid plans"),
          fmt(active.filter((c) => !c.trial && c.plan).length),
          Layers,
          11,
        ],
        [
          t("Revenu mensuel prévu", "دخل شهري متوقع", "Expected MRR"),
          cash(mrr),
          Wallet,
          12,
        ],
        [parcel, fmt(total), Package, 16],
      ]
    : [
        [parcel, fmt(total), Package, 0],
        [labels.transit, fmt(count("transit")), Truck, 0, "transit"],
        [labels.delivered, fmt(collected.length), CheckCircle2, 0, "delivered"],
        [money, cash(sum), Wallet, 8],
      ];
  const status = (p: Parcel) => (
    <span className={"badge " + p.status}>{labels[p.status]}</span>
  );
  function list(rows: Parcel[]) {
    return (
      <div>
        {!rows.length && <p>{empty}</p>}
        {rows.map((p) => (
          <button
            className="item"
            key={p.id}
            onClick={() => jump(0, "", p.ref)}
          >
            <span>
              <b>{p.ref}</b>
              <small>
                {p.customer} · {p.city}
              </small>
            </span>
            {status(p)}
            <b>{cash(p.amount)}</b>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    );
  }
  const charts = (
    <div className="charts">
      <section className="box">
        <div className="spread">
          <h3>{t("Volume des colis", "حجم الطرود", "Parcel volume")}</h3>
          <small>
            <CalendarDays />
            {t("7 derniers jours", "آخر 7 أيام", "Last 7 days")}
          </small>
        </div>
        <div className="columns" dir="ltr">
          {days.map(({ day, n }) => (
            <div key={day}>
              <strong>{n}</strong>
              <div style={{ height: Math.max(2, (120 * n) / peak) }} />
              <span>
                {day.slice(8)}/{day.slice(5, 7)}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="box">
        <h3>
          {t("Positions confirmées", "المواقع المؤكدة", "Confirmed locations")}
        </h3>
        <div
          className="ring"
          style={{
            background:
              "conic-gradient(#10b981 " +
              (total ? (located * 360) / total : 0) +
              "deg,var(--line) 0)",
          }}
        >
          <strong>{rate(located, total)}</strong>
        </div>
        <div className="spread">
          <small>
            <i />
            {located} GPS
          </small>
          <span>
            {total - located} · {due}
          </span>
        </div>
      </section>
    </div>
  );
  const find = (
    <label className="finder">
      <Search />
      <input
        value={search}
        onChange={(e) => S(e.target.value)}
        placeholder={t("Rechercher…", "بحث…", "Search…")}
      />
    </label>
  );
  const match = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  const filterCompanies = companies.filter((c) => match(c.name));
  const overview = (
    <>
      <div className="kpis">
        {kpis.map(([title, value, Icon, n, filter], i) => (
          <button className="box" key={i} onClick={() => jump(n, filter)}>
            <span>
              <Icon />
              {title}
            </span>
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      {owner &&
        companies.some(
          (c) =>
            c.expires &&
            c.expires <=
              new Date(Date.now() + 604800000).toISOString().slice(0, 10),
        ) && (
          <button className="light" onClick={() => jump(10)}>
            <Clock3 />
            {t(
              "Échéances à vérifier",
              "اشتراكات قاربت على الانتهاء أو انتهت",
              "Review expirations",
            )}
          </button>
        )}
      {!driver && charts}
      {owner ? (
        <section className="box">
          <div className="spread">
            <h3>{company}</h3>
            <button className="plain" onClick={() => jump(10)}>
              {t("Tout voir", "عرض الكل", "View all")} <ArrowUpRight />
            </button>
          </div>
          {!companies.length && <p>{empty}</p>}
          {companies.slice(0, 6).map((c) => (
            <button
              key={c.id}
              className="item"
              onClick={() => {
                jump(10);
                S(c.name);
              }}
            >
              <b>{c.name}</b>
              <span>{c.plan || "—"}</span>
              <span dir="ltr">
                {fmt(c.used)} / {fmt(c.cap)}
              </span>
              <span className={"badge " + (live(c) ? "delivered" : "failed")}>
                {live(c) ? enabled : t("Suspendu", "موقوف", "Inactive")}
              </span>
            </button>
          ))}
        </section>
      ) : (
        <>
          <div className="row shortcuts">
            {(admin
              ? ["waiting", "ready", "assigned", "failed"]
              : ["assigned", "transit", "failed"]
            ).map((s) => (
              <button className="light" key={s} onClick={() => jump(0, s)}>
                {labels[s]} · {count(s)}
              </button>
            ))}
          </div>
          <section className="box">
            <div className="spread">
              <h3>
                {driver
                  ? t("À livrer", "للتوصيل", "Delivery queue")
                  : t("Derniers colis", "آخر الطرود", "Recent parcels")}
              </h3>
              <button className="plain" onClick={() => jump(0)}>
                {parcel}
                <ArrowUpRight />
              </button>
            </div>
            {list(
              (driver
                ? parcels.filter((p) =>
                    ["assigned", "transit"].includes(p.status),
                  )
                : parcels
              ).slice(0, 6),
            )}
          </section>
        </>
      )}
    </>
  );
  const settingsForm = (
    <form
      className="box"
      onSubmit={(e) => {
        e.preventDefault();
        change("profile", { name: new FormData(e.currentTarget).get("name") });
      }}
    >
      <b>{u.email}</b>
      <label>
        {name}
        <input required name="name" defaultValue={u.name} />
      </label>
      <button>{save}</button>
    </form>
  );
  const alerts: [string, number, number, string?][] = owner
    ? [
        [support, tickets.filter((x) => !x.reply).length, 18],
        [billing, bills.filter((x) => !x.paid).length, 12],
        [company, companies.filter((x) => !live(x)).length, 10],
      ]
    : admin
      ? [
          [labels.waiting, count("waiting"), 0, "waiting"],
          [labels.ready, count("ready"), 6],
          [labels.failed, count("failed"), 15],
          [money, collected.filter((x) => !x.settled).length, 8],
        ]
      : [
          [labels.assigned, count("assigned"), 0, "assigned"],
          [labels.transit, count("transit"), 0, "transit"],
        ];
  const menu = nav.find(([n]) => n === tab);
  return (
    <div className="console">
      <aside>
        <div className="identity">
          <span>{u.name[0]}</span>
          <div>
            <b>{u.brand || "WASSAL DZ"}</b>
            <small>
              {u.name} · {u.role}
            </small>
          </div>
        </div>
        <div className="side">
          {nav.map(([n, label, Icon]) => (
            <button
              key={n}
              data-nav={n}
              className={tab === n ? "selected" : ""}
              onClick={() => jump(n)}
            >
              <Icon />
              {label}
              {n === 18 && tickets.some((x) => !x.reply) && <i />}
            </button>
          ))}
        </div>
      </aside>
      <div className="desk">
        {isDemo() && (
          <a className="demoBar" href="/demo">
            <ArrowRightLeft size={16} />{" "}
            {t(
              "Démo · Changer de rôle",
              "وضع تجريبي · تبديل الحساب",
              "Demo · Switch workspace",
            )}
          </a>
        )}
        <div className="spread heading">
          <div>
            <small>
              {owner ? "Super Admin" : u.brand} / {u.name}
            </small>
            <h2>
              {menu?.[1] ||
                (tab === 20
                  ? t("Notifications", "الإشعارات", "Notifications")
                  : newOrder)}
            </h2>
          </div>
          <div className="row">
            <button
              className="light"
              aria-label="Notifications"
              onClick={() => jump(20)}
            >
              <Bell />
              {alerts.reduce((a, x) => a + x[1], 0)}
            </button>
            <button
              className="light"
              aria-label="Refresh"
              onClick={() => refresh().catch(() => N("Connection error"))}
            >
              <RefreshCw />
            </button>
            {admin && (
              <button onClick={() => jump(4)}>
                <Plus />
                {newOrder}
              </button>
            )}
            {driver && (
              <button
                className="light"
                onClick={() =>
                  change("availability/" + u.id, { available: !u.available })
                }
              >
                {u.available
                  ? t("Disponible", "متاح", "Available")
                  : t("Indisponible", "غير متاح", "Off duty")}
              </button>
            )}
          </div>
        </div>
        {!owner && !u.active && (
          <p role="alert">
            {t(
              "Abonnement inactif",
              "الاشتراك غير نشط",
              "Inactive subscription",
            )}
          </p>
        )}
        {notice && (
          <div className={"notice " + (bad ? "bad" : "")} role="status">
            {notice}
          </div>
        )}
        {tab === 20 && (
          <section className="box">
            {alerts.map(([label, n, page, status]) => (
              <button
                key={label}
                className="item"
                onClick={() => jump(page, status)}
              >
                <b>{label}</b>
                {n}
                <ArrowUpRight />
              </button>
            ))}
          </section>
        )}
        {driver && (
          <Share
            enabled={u.active && u.available && count("transit") > 0}
            t={t}
          />
        )}
        {tab === 21 && admin && (
          <Messaging
            data={data}
            t={t}
            save={(channel) => change("channel", { channel })}
          />
        )}
        {tab === 5 && overview}
        {tab <= 4 && children}
        {tab === 10 && owner && (
          <>
            <details className="box">
              <summary>+ {company}</summary>
              <form
                className="controls"
                onSubmit={(e) => {
                  e.preventDefault();
                  change(
                    "companies",
                    Object.fromEntries(new FormData(e.currentTarget)),
                    e.currentTarget,
                  );
                }}
              >
                <label>
                  {name}
                  <input name="name" required />
                </label>
                <label>
                  Email
                  <input type="email" name="email" required />
                </label>
                <label>
                  {t("Mot de passe", "كلمة المرور", "Password")}
                  <input
                    type="password"
                    name="password"
                    minLength={10}
                    required
                  />
                </label>
                <button>{create}</button>
              </form>
            </details>
            {find}
            {filterCompanies.map((c) => (
              <CompanyEditor
                key={c.id}
                {...{
                  c,
                  plans: data.plans,
                  change,
                  name,
                  save,
                  trial,
                  enabled,
                  until,
                  quota,
                  billing,
                  team,
                  t,
                  busy,
                }}
              />
            ))}
          </>
        )}
        {tab === 11 && owner && (
          <>
            <p>
              {t(
                "Le quota est copié lors du choix du forfait. Les nouveaux prix concernent les prochaines factures.",
                "تُنسخ الحصة عند اختيار الباقة. تسري الأسعار الجديدة على الفواتير القادمة.",
                "Quota applies when selecting a plan. New prices apply to future invoices.",
              )}
            </p>
            {data.plans.map((p) => (
              <form
                className="box controls"
                key={p.name}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  change("plans/" + p.name, {
                    price: Number(f.get("price")),
                    quota: Number(f.get("quota")),
                  });
                }}
              >
                <h3>{p.name}</h3>
                <label>
                  {price} · DZD
                  <input
                    required
                    type="number"
                    name="price"
                    min={0}
                    defaultValue={p.price}
                  />
                </label>
                <label>
                  {quota}
                  <input
                    required
                    type="number"
                    name="quota"
                    min={1}
                    max={100000}
                    defaultValue={p.quota}
                  />
                </label>
                <button>{save}</button>
              </form>
            ))}
          </>
        )}
        {tab === 12 && (
          <>
            {admin && (
              <section className="box">
                {u.plan || "—"} · {quota} {u.cap} · {until} {u.expires || "—"}
              </section>
            )}
            <section className="box">
              <h3>
                {owner
                  ? t(
                      "Paiements validés",
                      "الدفعات المؤكدة",
                      "Validated payments",
                    )
                  : billing}
              </h3>
              <h2>
                {cash(bills.reduce((a, b) => a + (b.paid ? b.amount : 0), 0))}
              </h2>
            </section>
            {bills.map((b) => (
              <section className="box spread" key={b.id}>
                <div>
                  <b>
                    #{b.id} · {b.name}
                  </b>
                  <small>
                    {b.plan} · {date(b.period)}
                  </small>
                </div>
                <b>{cash(b.amount)}</b>
                {b.paid ? (
                  <span className="badge delivered">
                    {paid} · {date(b.paid)}
                  </span>
                ) : owner ? (
                  <button
                    onClick={() =>
                      confirm(
                        t(
                          "Paiement reçu ?",
                          "استلمت الدفعة؟",
                          "Payment received?",
                        ),
                      ) && change("bills/" + b.id, {})
                    }
                  >
                    {t(
                      "Valider le paiement",
                      "تأكيد الدفع",
                      "Validate payment",
                    )}
                  </button>
                ) : (
                  due
                )}
                <button
                  className="light"
                  onClick={(e) => {
                    const el = e.currentTarget.parentElement!;
                    el.classList.add("printing");
                    window.print();
                    el.classList.remove("printing");
                  }}
                >
                  <Printer />
                </button>
              </section>
            ))}
          </>
        )}
        {tab === 13 &&
          data.leads?.map((l) => (
            <section className="box spread" key={l.id}>
              <b>{l.name}</b>
              <a href={"mailto:" + l.email}>{l.email}</a>
            </section>
          ))}
        {tab === 13 && !data.leads?.length && <p>{empty}</p>}
        {tab === 14 &&
          companies.map((c) => (
            <section className="box spread" key={c.id}>
              {c.name}
              {c.integrated ? (
                <button
                  onClick={() =>
                    confirm("Revoke API key?") && change("revoke/" + c.id, {})
                  }
                >
                  {t("Révoquer", "إلغاء المفتاح", "Revoke")}
                </button>
              ) : (
                "—"
              )}
            </section>
          ))}
        {tab === 6 && (
          <>
            <section className="box">
              <h3>
                {labels.ready} · {count("ready")}
              </h3>
              <p>
                {t(
                  "Par commune, disponibilité et charge. Ordre des arrêts par proximité géographique.",
                  "حسب البلدية والتوفر وعدد الطرود. ترتيب التوقفات حسب القرب الجغرافي.",
                  "By town, availability and workload. Stops ordered by geographic proximity.",
                )}
              </p>
              <button
                disabled={busy || !drivers.some((d) => d.available)}
                onClick={() => change("dispatch", {})}
              >
                <Route />
                {t(
                  "Distribuer et ordonner",
                  "توزيع وترتيب",
                  "Assign and order",
                )}
              </button>
            </section>
            <section className="box">
              {list(parcels.filter((p) => p.status === "ready"))}
            </section>
          </>
        )}
        {(tab === 6 || tab === 2) && admin && (
          <>
            <p>{zone}</p>
            {drivers.map((d) => (
              <form
                className="box controls"
                key={d.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  change("availability/" + d.id, {
                    zone: f.get("zone"),
                    available: f.has("available"),
                  });
                }}
              >
                <div>
                  <b>{d.name}</b>
                  <small>{d.email}</small>
                </div>
                <label>
                  {t("Zones", "المناطق", "Zones")}
                  <input
                    name="zone"
                    defaultValue={d.zone}
                    placeholder="Hydra, Kouba"
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="available"
                    defaultChecked={d.available}
                  />
                  {enabled}
                </label>
                <button>{save}</button>
              </form>
            ))}
          </>
        )}
        {tab === 7 && (
          <>
            {find}
            {Array.from(new Map(parcels.map((p) => [p.phone, p])).values())
              .filter((p) => match(p.customer + p.phone + p.city))
              .map((p) => (
                <button
                  className="box item"
                  key={p.id}
                  onClick={() => jump(0, "", p.phone)}
                >
                  <b>{p.customer}</b>
                  <span>{p.city}</span>
                  <span dir="ltr">{p.phone}</span>
                  <ArrowUpRight />
                </button>
              ))}
          </>
        )}
        {tab === 8 && (
          <>
            <section className="box">
              <h3>
                {money} · {cash(sum)}
              </h3>
              {t("À remettre", "باقي التسوية", "Outstanding")} ·{" "}
              {cash(
                collected
                  .filter((p) => !p.settled)
                  .reduce((a, p) => a + p.amount, 0),
              )}
            </section>
            {collected.map((p) => (
              <div className="box spread" key={p.id}>
                <b>
                  {p.ref} ·{" "}
                  {drivers.find((d) => d.id === p.driver)?.name || u.name}
                </b>
                {cash(p.amount)}
                {p.settled ? (
                  <small>
                    <Check /> {date(p.settled)}
                  </small>
                ) : admin ? (
                  <button
                    onClick={() =>
                      confirm(cash(p.amount) + " ?") &&
                      change("settle/" + p.id, {})
                    }
                  >
                    {t("Confirmer la remise", "تأكيد الاستلام", "Settle")}
                  </button>
                ) : (
                  due
                )}
              </div>
            ))}
          </>
        )}
        {((tab === 9 && admin && !drivers.length) ||
          (tab === 7 && !parcels.length) ||
          (tab === 14 && !companies.length)) && <p>{empty}</p>}
        {tab === 9 &&
          (driver ? [u] : drivers).map((d) => {
            const stops = parcels
              .filter(
                (p) =>
                  p.driver === d.id &&
                  ["transit", "assigned"].includes(p.status),
              )
              .sort((a, b) => (a.stop_no || 9999) - (b.stop_no || 9999));
            return (
              <div key={d.id} className="box">
                <h3>
                  {d.name} · {stops.length}
                </h3>
                {stops.map((p, i) => (
                  <div key={p.id} className="item">
                    <b>
                      {i + 1}. {p.city}
                    </b>
                    <button
                      className="plain"
                      onClick={() => jump(0, "", p.ref)}
                    >
                      {p.ref}
                    </button>
                    <a
                      className="btn"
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
                  </div>
                ))}
              </div>
            );
          })}
        {tab === 15 && (
          <>
            <section className="box">
              {list(
                parcels.filter((p) =>
                  ["failed", "returned"].includes(p.status),
                ),
              )}
            </section>
            {parcels
              .filter((p) => p.status === "failed")
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() =>
                    confirm(p.ref + " ?") && change("return/" + p.id, {})
                  }
                >
                  {p.ref} ·{" "}
                  {t("Confirmer le retour", "تأكيد الإرجاع", "Confirm return")}
                </button>
              ))}
          </>
        )}
        {tab === 16 && (
          <>
            {charts}
            {owner && (
              <section className="box">
                <div className="item">
                  {team}
                  <b>{companies.reduce((s, c) => s + c.drivers, 0)}</b>
                </div>
                <div className="item">
                  {enabled} · {company}
                  <b>{active.length}</b>
                </div>
                <div className="item">
                  GPS<b>{rate(located, total)}</b>
                </div>
              </section>
            )}
            <section className="box">
              <button
                onClick={() => {
                  const rows = owner
                    ? companies.map((c) => ({
                        name: c.name,
                        plan: c.plan,
                        total: c.total,
                        confirmed: c.located,
                        drivers: c.drivers,
                      }))
                    : parcels.map((p) => ({
                        ref: p.ref,
                        city: p.city,
                        status: p.status,
                        amount: p.amount,
                        paid: p.paid,
                        created: p.created,
                      }));
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(
                    new Blob(
                      [
                        "\ufeff",
                        Papa.unparse<Record<string, unknown>>(rows, {
                          escapeFormulae: true,
                          delimiter: ";",
                        }),
                      ],
                      { type: "text/csv" },
                    ),
                  );
                  a.download = "wassal-" + today + ".csv";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
                }}
              >
                <Download />
                CSV
              </button>
              {owner ? (
                data.cities.map((c) => (
                  <div key={c.city} className="item">
                    {c.city}
                    <b>{c.n}</b>
                  </div>
                ))
              ) : (
                <>
                  <h3>
                    {t("Taux de réussite", "نسبة النجاح", "Success rate")} ·{" "}
                    {rate(
                      count("delivered"),
                      count("delivered") + count("failed") + count("returned"),
                    )}
                  </h3>
                  {Object.keys(labels).map((s) => (
                    <button className="item" key={s} onClick={() => jump(0, s)}>
                      {labels[s]}
                      <b>{count(s)}</b>
                    </button>
                  ))}
                </>
              )}
            </section>
          </>
        )}
        {tab === 17 && (
          <section className="box">
            {!events.length && empty}
            {events.map((e) => (
              <div className="item" key={e.id}>
                <b>{e.name}</b>
                <span>
                  {labels[e.event] || e.event} {e.ref}
                </span>
                <small>{new Date(e.created).toLocaleString()}</small>
              </div>
            ))}
          </section>
        )}
        {tab === 18 && (
          <>
            {!owner && (
              <form
                className="box"
                onSubmit={(e) => {
                  e.preventDefault();
                  change(
                    "tickets",
                    { body: new FormData(e.currentTarget).get("body") },
                    e.currentTarget,
                  );
                }}
              >
                <textarea required name="body" maxLength={1000} />
                <button>
                  <Send />
                  {support}
                </button>
              </form>
            )}
            {!tickets.length && empty}
            {tickets.map((x) => (
              <section className="box" key={x.id}>
                <small>
                  #{x.id} · {x.name}
                </small>
                <h3>{x.body}</h3>
                {x.reply ||
                  (owner ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        change("tickets/" + x.id, {
                          reply: new FormData(e.currentTarget).get("reply"),
                        });
                      }}
                    >
                      <textarea required name="reply" maxLength={1000} />
                      <button>
                        <Send />
                        {save}
                      </button>
                    </form>
                  ) : (
                    due
                  ))}
              </section>
            ))}
          </>
        )}
        {tab === 19 && settingsForm}
      </div>
    </div>
  );
}
function CompanyEditor({
  c,
  plans,
  change,
  name,
  save,
  trial,
  enabled,
  until,
  quota,
  billing,
  team,
  t,
  busy,
}: {
  c: Company;
  plans: Plan[];
  change: (url: string, body: object) => void;
  name: string;
  save: string;
  trial: string;
  enabled: string;
  until: string;
  quota: string;
  billing: string;
  team: string;
  t: Translate;
  busy: boolean;
}) {
  const [cap, C] = useState(c.cap);
  return (
    <section className="box">
      <div className="spread">
        <h3>{c.name}</h3>
        <span>
          {team} · {c.drivers}　 GPS · {c.located}/{c.total}
        </span>
      </div>
      <form
        className="controls"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          change("companies/" + c.id, {
            name: f.get("name"),
            plan: f.get("plan") || null,
            active: f.has("active"),
            trial: f.has("trial"),
            expires: f.get("expires") || null,
            cap,
          });
        }}
      >
        <label>
          {name}
          <input required name="name" defaultValue={c.name} />
        </label>
        <label>
          {t("Offre", "الباقة", "Plan")}
          <select
            name="plan"
            defaultValue={c.plan || ""}
            onChange={(e) =>
              C(plans.find((p) => p.name === e.target.value)?.quota || cap)
            }
          >
            <option value="">—</option>
            {plans.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
        </label>
        <label>
          {quota} · {c.used}
          <input
            type="number"
            min={1}
            max={100000}
            required
            value={cap}
            onChange={(e) => C(+e.target.value)}
          />
        </label>
        <label>
          {until}
          <input type="date" name="expires" defaultValue={c.expires || ""} />
        </label>
        <label>
          <input name="trial" type="checkbox" defaultChecked={c.trial} />
          {trial}
        </label>
        <label>
          <input name="active" type="checkbox" defaultChecked={c.active} />
          {enabled}
        </label>
        <button disabled={busy}>{save}</button>
      </form>
      {c.plan && !c.trial && (
        <button
          className="light invoice"
          disabled={busy}
          onClick={() => change("bills", { company: c.id })}
        >
          <Plus />
          {billing} · {c.plan} ·{" "}
          {cash(plans.find((p) => p.name === c.plan)?.price || 0)}
        </button>
      )}
    </section>
  );
}
