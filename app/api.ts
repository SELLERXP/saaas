export async function api(path: string, data?: object) {
  const r = await fetch(
    "/api/v1/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
