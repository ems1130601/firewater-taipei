import Dexie, { Table } from "dexie";
import meta from "../public/data/metadata.json";
import { H, decode } from "./core";
type Pack = { name: string; importedAt: string; version: string; rows: H[] };
const db = new Dexie("firewater");
db.version(1).stores({ packs: "name" });
const packs: Table<Pack, string> = db.table("packs");
export const read = () => packs.toArray();
export const current = (v: string) => v === meta.version;
export async function load() {
  const res = await fetch("data/points.json?v=" + meta.version, {
    cache: "no-store",
  });
  if (!res.ok) throw Error();
  const bytes = await res.arrayBuffer();
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== meta.digest) throw Error("版本不符");
  const a: H[] = JSON.parse(new TextDecoder().decode(bytes)).map(decode);
  if (
    a.length !== meta.count ||
    a.some((h) => !(h.p[0] > 24 && h.p[0] < 26 && h.p[1] > 120 && h.p[1] < 123))
  )
    throw Error();
  return a;
}
export async function save(scope: string, remove = false) {
  const names = Object.keys(meta.coverage).filter((n) => n.startsWith(scope));
  if (remove) return packs.bulkDelete(names);
  const data = await load();
  const next = names.map((name) => ({
    name,
    importedAt: meta.importedAt,
    version: meta.version,
    rows: data.filter((h) => h.area.startsWith(name)),
  }));
  if (
    next.some(
      (a) =>
        a.rows.length !== meta.coverage[a.name as keyof typeof meta.coverage],
    )
  )
    throw Error();
  await db.transaction("rw", packs, () =>
    packs.bulkPut(next.filter((a) => a.rows.length)),
  );
}
