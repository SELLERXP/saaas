export async function api(path: string, data?: object) {
  const headers = new Headers();
  if (data) headers.set("Content-Type", "application/json");
  if (isDemo())
    headers.set(
      "x-demo-view",
      location.pathname === "/super-admin"
        ? "owner"
        : location.pathname === "/driver"
          ? "driver"
          : "admin",
    );
  const r = await fetch(
    (isDemo() ? "/sandbox/v1/" : "/api/v1/") + path,
    data
      ? {
          method: "POST",
          headers,
          body: JSON.stringify(data),
        }
      : { cache: "no-store", headers },
  );
  if (!r.ok) throw Error(String(r.status));
  const result = await r.json();
  if (isDemo()) {
    if (result.link) result.link += "?demo=1";
    for (const row of result.results || []) if (row.link) row.link += "?demo=1";
  }
  return result;
}

export function isDemo() {
  return (
    process.env.NEXT_PUBLIC_DEMO === "yes" &&
    typeof window !== "undefined" &&
    (location.pathname === "/demo" ||
      new URLSearchParams(location.search).get("demo") === "1")
  );
}
export function routeFor(role: string) {
  return role === "owner"
    ? "/super-admin"
    : role === "driver"
      ? "/driver"
      : "/dashboard";
}
