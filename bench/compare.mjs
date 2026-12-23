// What changed between two runs of one machine, as a table: node bench/compare.mjs BEFORE.json AFTER.json [--labels "before,after"]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { args } from "./lib.mjs";
import { MIXES } from "./scenarios.js";

// Two runs of routes whose code did not change differ by less than this (docs/method.md, "Comparing two builds").
const CAPACITY = 0.1, HOLDS = 0.25;
const n = (x) => (x === null || x === undefined ? "—" : x >= 100 ? Math.round(x).toLocaleString("en-US") : String(Number(x.toFixed(1))));
const ms = (x) => (x === null || x === undefined ? "—" : x >= 1000 ? `${(x / 1000).toFixed(2)} s` : x >= 10 ? `${Math.round(x)} ms` : `${x.toFixed(1)} ms`);
const change = (x, y, noise) => {
  if (!x || !y) return x === y ? "—" : y ? "now holds" : "**no longer holds**";
  return Math.abs(y / x - 1) <= noise ? "same" : `**${(y / x).toFixed(y / x >= 3 ? 1 : 2)} ×**`;
};
export function comparison(before, after, [b, a]) {
  const lines = [`| Route or mix | Holds, ${b} | ${a} | Change | Capacity, ${b} | ${a} | Change | \`/chain/head\` meanwhile, p50, ${b} | ${a} |`, `|${" --- |".repeat(9)}`];
  for (const [w, x] of Object.entries(before.scenarios)) {
    const y = after.scenarios[w];
    if (!y) continue;
    lines.push(`| ${MIXES[w] ? MIXES[w].about.split(":")[0] : `\`${w}\``} | ${n(x.holds)} | ${n(y.holds)} | ${change(x.holds, y.holds, HOLDS)} | ${n(x.crowd.perSecond)} | ${n(y.crowd.perSecond)} | ${change(x.crowd.perSecond, y.crowd.perSecond, CAPACITY)} | ${ms(x.crowd.probeMs?.p50)} | ${ms(y.crowd.probeMs?.p50)} |`);
  }
  return lines;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [before, after] = process.argv.slice(2, 4).map((f) => JSON.parse(readFileSync(f, "utf8")));
  console.log(comparison(before, after, String(args(process.argv.slice(4)).labels ?? "before,after").split(",")).join("\n"));
}
