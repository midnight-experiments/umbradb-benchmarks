// Writes REPORT.md from result files, the newest first: node bench/report.mjs --out REPORT.md FILE …
// Two runs of one machine (the same label) are also put side by side.
// Every figure comes from a result file. SIZING's rule is applied by bench/sizing.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { comparison } from "./compare.mjs";
import { SCENARIOS, MIXES, LIMITS } from "./scenarios.js";

const argv = process.argv.slice(2);
const out = argv[argv.indexOf("--out") + 1];
const files = argv.filter((a, i) => a.endsWith(".json") && argv[i - 1] !== "--out").map((f) => JSON.parse(readFileSync(f, "utf8"))).sort((a, b) => Number(b.server.head) - Number(a.server.head));
const buildOf = (data) => data.build ?? data.server.date;
const n = (x, d = 0) => (x === null || x === undefined ? "–" : Number(x).toLocaleString("en-US", { maximumFractionDigits: d }));
const size = (b) => (b >= 1e6 ? `${n(b / 1e6, 2)} MB` : b >= 1e3 ? `${n(b / 1e3, 1)} KB` : `${b} B`);
const ms = (x) => (x === null || x === undefined ? "–" : x < 10 ? `${n(x, 1)} ms` : x < 1000 ? `${n(x)} ms` : `${n(x / 1000, 2)} s`);
/** What was full with many callers: the resources at their bound. A result whose bound the samples cannot name says it itself (`full`). */
export function full(s, host) {
  if (s.full) return s.full;
  const c = s.crowd.host;
  if (!c) return "not sampled";
  const link = (host.linkMBs ?? 117) * 0.85;
  const at = [];
  if (Math.max(c.txMBs ?? 0, c.rxMBs ?? 0) >= link) at.push("network link");
  if (c.mainThread >= 0.9) at.push("main thread");
  if (c.gpuPercent >= 85) at.push("GPU");
  if (c.serverCores >= 0.6 * host.threads) at.push(`processor (${n(c.serverCores)} of ${host.threads} threads)`);
  if ((c.pgInTransaction ?? 0) + (c.pgActive ?? 0) >= 9.5) at.push("10 database sessions");
  return at.join(", ") || "none at its bound";
}
const lines = [];
const row = (...c) => lines.push(`| ${c.join(" | ")} |`);
for (const [i, after] of files.entries()) {
  const before = files.slice(i + 1).find((f) => f.label === after.label);
  if (!before) continue;
  lines.push(`## ${after.label}: what changed`, "", `Before: ${buildOf(before)}. After: ${buildOf(after)}.`, "", "\"Same\" means within the difference two runs of unchanged routes show: 10 % for the capacity, 25 % for the rate that holds.", "", ...comparison(before, after, ["before", "after"]), "");
  if (after.repeats) lines.push(`Many callers again, three times right after that run: ${Object.entries(after.repeats).map(([w, v]) => `\`${w}\` ${v.map((x) => n(x)).join(", ")}`).join("; ")}.`, "");
}
for (const data of files) {
  const h = data.host;
  lines.push(`## ${data.label}, ${data.server.date}, ${buildOf(data)}`, "", `${h.cpu}, ${h.cores} cores and ${h.threads} threads, ${h.memoryGiB} GiB${h.gpu ? `, ${h.gpu.split(",")[0]}` : ""}. ${data.about}`, "");
  for (const kind of ["lookup", "list", "file", "call", "mix"]) {
    const names = Object.keys({ ...SCENARIOS, ...MIXES }).filter((w) => data.scenarios[w]?.kind === kind);
    if (!names.length) continue;
    lines.push(`### ${{ lookup: "Lookups", list: "Lists and states", file: "Files", call: "Private-sync calls", mix: "Mixed traffic" }[kind]}`, "", `A rate holds while the slowest 1 % of answers stays under ${ms(LIMITS[kind])}.`, "");
    row(kind === "mix" ? "Mix" : "Route", "Answer", "One caller, p50", "Capacity, per second", "Holds, per second", "p99 there", "Full at the limit", "At 1.5 × the capacity, p50");
    row("---", "---", "---", "---", "---", "---", "---", "---");
    for (const w of names) {
      const s = data.scenarios[w];
      row(MIXES[w] ? MIXES[w].about : `\`${w}\``, size(s.crowd.answerBytes), ms(s.alone.ms.p50), n(s.crowd.perSecond), `**${s.holds === null ? "none found" : n(s.holds, 1)}**`, ms(s.p99), full(s, h), `${ms(s.overload.ms.p50)}${s.overload.badPercent > 0 ? `, ${n(s.overload.badPercent, 1)} % failed` : ""}`);
    }
    lines.push("");
  }
  if (data.footprint) {
    lines.push("### Footprint", ""); row("What", "Figure"); row("---", "---");
    for (const [k, v] of Object.entries(data.footprint)) row(k, v);
    lines.push("");
  }
  if (data.followers) {
    lines.push("### WebSocket followers", "", "Connections that follow the heights. The delay is from the first follower that hears of a block to each other one.", "");
    row("Followers", "Refused or lost", "Delay, p50", "Delay, p99", "`/chain/head` meanwhile, p50"); row("---", "---", "---", "---", "---");
    for (const f of data.followers) row(n(f.followers), n(f.failed + f.closed), ms(f.spreadMs?.p50), ms(f.spreadMs?.p99), ms(f.headMs.p50));
    lines.push("");
  }
}
writeFileSync(out, `# Report\n\nWritten by \`bench/report.mjs\` from the files in \`results/\`. No figure is typed by hand.\n\n- **Capacity**: what many callers at once got, with no limit on the response time.\n- **Holds**: the highest fixed rate at which the slowest 1 % of answers stays under the section's limit, three runs.\n- How it is measured: [docs/method.md](docs/method.md).\n\n${lines.join("\n")}`);
