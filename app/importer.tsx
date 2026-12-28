import { useState } from "react";
import { FileSpreadsheet, Download, KeyRound } from "lucide-react";
import Papa from "papaparse";
import { api, isDemo } from "./api";
type Result = { error?: string; link?: string; ref?: string; valid?: boolean };
const aliases: Record<string, string[]> = {
  customer: [
    "customer",
    "nom",
    "destinataire",
    "client",
    "name",
    "nom complet",
    "الاسم",
    "المستلم",
    "اسم الزبون",
    "الزبون",
  ],
  phone: [
    "phone",
    "tel",
    "telephone",
    "mobile",
    "numéro",
    "رقم الهاتف",
    "الهاتف",
  ],
  city: ["city", "commune", "ville", "المدينة", "البلدية"],
  amount: ["amount", "montant", "prix", "cod", "total", "المبلغ", "السعر"],
  address: ["address", "adresse", "العنوان"],
  externalId: [
    "externalId",
    "ref",
    "reference",
    "id",
    "tracking",
    "رقم الطلب",
    "كود",
  ],
};
const norm = (x: string) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s_-]/g, "");
function download(rows: string[][], name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      ["\ufeff", Papa.unparse(rows, { delimiter: ";", escapeFormulae: true })],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Importer({
  t,
  refresh,
}: {
  t: (fr: string, ar: string, en: string) => string;
  refresh: () => Promise<void>;
}) {
  const [sheet, S] = useState<string[][]>([]),
    [cols, C] = useState<Record<string, number>>({}),
    [results, R] = useState<Result[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [saved, D] = useState(false),
    [secret, K] = useState("");
  const fields = Object.keys(aliases),
    names = [
      t("Client", "المستلم", "Customer"),
      t("Téléphone", "الهاتف", "Phone"),
      t("Commune", "البلدية", "Town"),
      "COD · DZD",
      t("Adresse", "العنوان", "Address"),
      t("Réf. externe", "رقم الطلب", "Order ID"),
    ];
  const orders = sheet
    .slice(1)
    .map((row) =>
      Object.fromEntries(fields.map((f) => [f, row[cols[f]] || undefined])),
    );
  const valid = results.filter((x) => !x.error).length;
  async function file(f: File) {
    B(true);
    E("");
    R([]);
    S([]);
    D(false);
    try {
      if (f.size > 2 * 1024 * 1024) throw Error();
      let data: unknown[][];
      if (/\.xlsx$/i.test(f.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        data = await readSheet(f);
      } else {
        const parsed = Papa.parse<string[]>(await f.text(), {
          skipEmptyLines: "greedy",
        });
        if (parsed.errors.length) throw Error();
        data = parsed.data;
      }
      const rows = data
        .map((row) => Array.from(row, (x) => String(x ?? "").trim()))
        .filter((r) => r.some(Boolean));
      if (rows.length < 2 || rows.length > 501 || rows[0].length > 100)
        throw Error();
      S(rows);
      C(
        Object.fromEntries(
          fields.map((k) => [
            k,
            rows[0].findIndex((h) =>
              aliases[k].some((a) => norm(a) === norm(h)),
            ),
          ]),
        ),
      );
    } catch {
      E(
        t(
          "Vérifiez le format et les limites du fichier.",
          "راجع صيغة الملف وحجمه وعدد الطلبات.",
          "Check file format and limits.",
        ),
      );
    } finally {
      B(false);
    }
  }
  async function submit(preview: boolean) {
    B(true);
    E("");
    try {
      if (
        new Set(Object.values(cols).filter((n) => n >= 0)).size !==
        Object.values(cols).filter((n) => n >= 0).length
      )
        throw Error();
      const out = await api("parcels/import", { orders, preview });
      R(out.results);
      if (!preview) {
        D(true);
        await refresh();
      }
    } catch {
      E(
        t(
          "Vérifiez les colonnes, la connexion et les droits.",
          "تحقق من الأعمدة والاتصال والصلاحيات.",
          "Check columns, connection and permissions.",
        ),
      );
    } finally {
      B(false);
    }
  }
  async function key(revoke: boolean) {
    if (
      !confirm(
        t(
          "Invalider la clé précédente ?",
          "إلغاء المفتاح السابق؟",
          "Invalidate the previous key?",
        ),
      )
    )
      return;
    try {
      const r = await api("parcels/key", { revoke });
      K(r.secret || "");
      E(revoke ? t("Clé révoquée", "تم الإلغاء", "Revoked") : "");
    } catch {
      E("API unavailable");
    }
  }
  return (
    <section className="panel bulk">
      <div className="row">
        <FileSpreadsheet />
        <h3>{t("Importer des colis", "استيراد الطرود", "Import parcels")}</h3>
        <button
          className="light"
          onClick={() =>
            download(
              [
                fields,
                [
                  "Client Test",
                  "0555555555",
                  "Oran",
                  "1500",
                  "Centre",
                  "TEST-01",
                ],
              ],
              "wassal-template",
            )
          }
        >
          <Download />
          {t("Modèle CSV", "نموذج CSV", "CSV template")}
        </button>
      </div>
      <label className="upload">
        Excel (.xlsx) · CSV UTF-8 · 500 {t("colis", "طرد", "orders")} · 2 MB
        <input
          type="file"
          disabled={busy}
          accept=".xlsx,.csv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) file(f);
            e.target.value = "";
          }}
        />
      </label>
      {sheet.length > 0 && (
        <>
          {!saved && (
            <>
              <div className="mapping">
                {fields.map((k, i) => (
                  <label key={k}>
                    {names[i]} {i < 4 ? "*" : ""}
                    <select
                      disabled={busy}
                      value={cols[k]}
                      onChange={(e) => {
                        C({ ...cols, [k]: +e.target.value });
                        R([]);
                      }}
                    >
                      <option value={-1}>—</option>
                      {sheet[0].map((v, j) => (
                        <option key={j} value={j}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <p>
                {t(
                  "Sans référence, deux lignes identiques comptent pour un seul colis.",
                  "بدون رقم طلب، السطور المتطابقة تُحسب طرداً واحداً.",
                  "Without an order ID, identical rows count once.",
                )}
              </p>
            </>
          )}
          {results.length > 0 && (
            <h3>
              {valid} / {orders.length} ·{" "}
              {saved
                ? t("Importés", "تم الاستيراد", "Imported")
                : t("Valides", "صالحة", "Valid")}
            </h3>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  {names.map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                  <th>{t("Résultat", "النتيجة", "Result")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o, i) => {
                  const r = results[i];
                  return (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      {fields.map((k) => (
                        <td key={k}>{o[k]}</td>
                      ))}
                      <td>
                        {r?.error ? (
                          <strong>
                            {r.error === "duplicate"
                              ? t("Doublon", "مكرر", "Duplicate")
                              : r.error === "quota"
                                ? t(
                                    "Quota atteint",
                                    "تجاوز الحد",
                                    "Quota reached",
                                  )
                                : r.error
                                    .split(", ")
                                    .map((k) => names[fields.indexOf(k)] || k)
                                    .join(", ")}
                          </strong>
                        ) : (
                          r?.ref || (r?.valid ? "✓" : "—")
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!saved ? (
            <button
              disabled={
                busy ||
                fields.slice(0, 4).some((k) => cols[k] < 0) ||
                (results.length > 0 && !valid)
              }
              onClick={() => submit(!results.length)}
            >
              {results.length
                ? t(
                    "Importer les lignes valides",
                    "استيراد السطور الصالحة",
                    "Import valid rows",
                  )
                : t("Vérifier", "معاينة والتحقق", "Preview")}
            </button>
          ) : (
            valid > 0 && (
              <button
                onClick={() =>
                  download(
                    [
                      ["externalId", "ref", "phone", "link"],
                      ...results.flatMap((r, i) =>
                        r.link
                          ? [
                              [
                                orders[i].externalId || "",
                                r.ref!,
                                orders[i].phone!,
                                location.origin + r.link,
                              ],
                            ]
                          : [],
                      ),
                    ],
                    "wassal-links",
                  )
                }
              >
                <Download />
                {t(
                  "Exporter les liens privés · 48 h",
                  "تحميل الروابط الخاصة · 48 ساعة",
                  "Export private links · 48 h",
                )}
              </button>
            )
          )}
        </>
      )}
      {error && <strong>{error}</strong>}
      <details>
        <summary>
          <KeyRound size={16} /> API ·{" "}
          {t("Import automatique", "استيراد تلقائي", "Automatic import")}
        </summary>
        <pre dir="ltr">
          {"POST " +
            location.origin +
            (isDemo() ? "/sandbox" : "/api") +
            "/v1/parcels/import\nAuthorization: Bearer <KEY>\nContent-Type: application/json\n\n" +
            JSON.stringify(
              {
                orders: [
                  {
                    externalId: "ORD-001",
                    customer: "Client Test",
                    phone: "0555555555",
                    city: "Oran",
                    address: "Centre",
                    amount: 1500,
                  },
                ],
              },
              null,
              2,
            )}
        </pre>
        <p>
          {t(
            "Clé privée côté serveur uniquement. Copiez-la maintenant.",
            "مفتاح خاص للخادم فقط. انسخه الآن.",
            "Server-only secret. Copy it now.",
          )}
        </p>
        {secret && (
          <input readOnly value={secret} onFocus={(e) => e.target.select()} />
        )}
        <div className="row">
          <button onClick={() => key(false)}>
            {t("Nouvelle clé", "مفتاح جديد", "New key")}
          </button>
          <button className="light" onClick={() => key(true)}>
            {t("Révoquer", "إلغاء المفتاح", "Revoke")}
          </button>
        </div>
      </details>
    </section>
  );
}
