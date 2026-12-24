// Joins a run's raw group files and the machine's description into the one result file of a machine and a build.
//   node bench/merge.mjs --target URL --raw results/raw/<host>-<build> --host-info FILE --label TEXT --about TEXT --build TEXT --out results/<host>-<build>.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { args } from "./lib.mjs";
const o = args();
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const head = await fetch(`${String(o.target).replace(/\/$/, "")}/chain/head`);
const server = { version: head.headers.get("x-umbra-version"), configHash: head.headers.get("x-umbra-config-hash"), head: (await head.json()).height, date: new Date().toISOString().slice(0, 10) };
const out = { label: o.label, about: o.about, ...(o.build ? { build: String(o.build) } : {}), host: read(String(o["host-info"])), server, scenarios: {} };
for (const g of ["lookups", "lists", "files", "calls", "mixes"]) {
  const f = join(String(o.raw), `${g}.json`);
  if (existsSync(f)) Object.assign(out.scenarios, read(f).scenarios);
}
const f = join(String(o.raw), "followers.json");
if (existsSync(f)) out.followers = read(f).followers;
const foot = join(String(o.raw), "footprint.json");
if (existsSync(foot)) out.footprint = read(foot);
writeFileSync(String(o.out), JSON.stringify(out, null, 1));
