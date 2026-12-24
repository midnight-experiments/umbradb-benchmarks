// Writes REPORT.md from result files, one section for each machine: node bench/report.mjs --out REPORT.md FILE …
// Files with the same label are of one machine: only the newest is shown.
// Every figure comes from a result file. SIZING's rule is applied by bench/sizing.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { median } from "./lib.mjs";
import { SCENARIOS, MIXES, LIMITS } from "./scenarios.js";

const argv = process.argv.slice(2);
const out = argv[argv.indexOf("--out") + 1];
const takenAt = (data) => [data.server.date, ...Object.values(data.scenarios).map((s) => s.startedAt)].sort().at(-1);
const files = argv.filter((a, i) => a.endsWith(".json") && argv[i - 1] !== "--out").map((f) => JSON.parse(readFileSync(f, "utf8")))
  .sort((a, b) => takenAt(b).localeCompare(takenAt(a))).filter((data, i, all) => all.findIndex((x) => x.label === data.label) === i);
/** The routes of the overview, in plain words. The mixes come first. */
const OVERVIEW = {
  "chain-block": "One block", "chain-transaction": "One transaction", "chain-blocks-20": "20 blocks", "contracts-state": "A contract's state",
  "unshielded-changes": "An address's recent changes", "shielded-file": "Private sync: the whole shielded file",
  "shielded-commitments-short": "Private sync: a shielded call, short", "shielded-commitments-full": "Private sync: a shielded call, full",
  "dust-paths-short": "Private sync: a Dust call, short", "dust-paths-full": "Private sync: a Dust call, full",
};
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
  if ((c.rxMBs ?? 0) >= link) at.push("incoming network link");
  if ((c.txMBs ?? 0) >= link) at.push("outgoing network link");
  if (c.mainThread >= 0.9) at.push("main thread");
  if (c.gpuPercent >= 85) at.push("GPU");
  if (c.serverCores >= 0.6 * host.threads) at.push(`processor (${n(c.serverCores)} of ${host.threads} threads)`);
  if ((c.pgInTransaction ?? 0) + (c.pgActive ?? 0) >= 9.5) at.push("10 database sessions");
  return at.join(", ") || "none at its bound";
}
const lines = [];
const row = (...c) => lines.push(`| ${c.join(" | ")} |`);
/** An assumption: the result files do not have the chain's block interval. */
const BLOCK_SECONDS = 6;
const short = (w) => (MIXES[w] ? MIXES[w].about.split(":")[0] : `\`${w}\``);
/** The bodies a server receives and sends. The network counters of its machine say what the network adds to them. */
function transferred(data) {
  const all = Object.entries(data.scenarios), figure = (x) => (x === null ? "–" : n(x, x < 10 ? 2 : 1));
  const checks = all.flatMap(([, s]) => (s.confirm ?? []).filter((c) => c.passed && c.host).map((c) => ({ kind: s.kind, ...c })));
  const small = (counter, body) => median(checks.filter((c) => c.kind === "lookup").map((c) => (c.host[counter] * 1e6) / c.perSecond - c[body]));
  const large = median(checks.filter((c) => c.sentBytes >= 1e6).map((c) => (c.host.rxMBs * 1e6) / c.perSecond / c.sentBytes - 1));
  const added = [small("txMBs", "answerBytes") === null ? null : `${n(small("txMBs", "answerBytes") / 1e3, 1)} KB out and ${n(small("rxMBs", "sentBytes") / 1e3, 1)} KB in for each request`, large === null ? null : `${n(large * 100)} % of a large body`].filter(Boolean);
  lines.push("### Data transferred", "", `In is what the server receives, out is what it sends, counting only the bodies of requests and answers. Headers and network framing come on top${added.length ? `: about ${added.join(", and about ")}` : ""}. Providers usually bill outgoing traffic: the last column is the one that costs money. Largest first, in and out together.`, "");
  row("Mix or route", "In, per request", "Out, per request", "In, MB a second at the rate that holds", "Out, MB a second at the rate that holds", "In, GB per 1 million requests", "Out, GB per 1 million requests"); row("---", "---", "---", "---", "---", "---", "---");
  const weight = ([, s]) => s.crowd.sentBytes + s.crowd.answerBytes;
  for (const mixes of [true, false]) {
    for (const [w, s] of all.filter(([w]) => Boolean(MIXES[w]) === mixes).sort((a, b) => weight(b) - weight(a))) {
      const both = [s.crowd.sentBytes, s.crowd.answerBytes];
      row(short(w), ...both.map(size), ...both.map((b) => figure(s.holds === null ? null : (b * s.holds) / 1e6)), ...both.map((b) => figure(b / 1e3)));
    }
  }
  lines.push("");
  const calls = all.filter(([, s]) => s.kind === "call");
  if (calls.length && calls.every(([, s]) => s.crowd.sentBytes > s.crowd.answerBytes)) {
    const filled = calls.filter(([, s]) => full(s, data.host).includes("incoming network link")).sort((a, b) => weight(b) - weight(a));
    lines.push(`Private-sync calls send more to the server than they get back.${filled.length ? ` These fill the incoming side of the link first: ${filled.map(([w, s]) => `${short(w)} with ${size(s.crowd.sentBytes)} in and ${size(s.crowd.answerBytes)} out`).join(", ")}.` : ""}`, "");
  }
}
const holds = (s) => `**${s.holds === null ? "none found" : n(s.holds, 1)}**`;
for (const data of files) {
  const h = data.host;
  lines.push(`## ${[data.label, data.server.date, data.build].filter(Boolean).join(", ")}`, "", `${h.cpu}, ${h.cores} cores and ${h.threads} threads, ${h.memoryGiB} GiB${h.gpu ? `, ${h.gpu.split(",")[0]}` : ""}. ${data.about}`, "");
  const main = [...Object.keys(MIXES).map((w) => [w, short(w)]), ...Object.entries(OVERVIEW).map(([w, text]) => [w, `${text} (\`${w}\`)`])].filter(([w]) => data.scenarios[w]);
  if (main.length) {
    lines.push("### Overview", "");
    row("Traffic", "Holds, per second", "Answer", "Full at the limit"); row("---", "---", "---", "---");
    for (const [w, text] of main) row(text, holds(data.scenarios[w]), size(data.scenarios[w].crowd.answerBytes), full(data.scenarios[w], h));
    lines.push("");
  }
  transferred(data);
  for (const kind of ["lookup", "list", "file", "call", "mix"]) {
    const names = Object.keys({ ...SCENARIOS, ...MIXES }).filter((w) => data.scenarios[w]?.kind === kind);
    if (!names.length) continue;
    lines.push(`### ${{ lookup: "Lookups", list: "Lists and states", file: "Files", call: "Private-sync calls", mix: "Mixed traffic" }[kind]}`, "", `A rate holds while the slowest 1 % of answers stays under ${ms(LIMITS[kind])}.`, "");
    row(kind === "mix" ? "Mix" : "Route", "Answer", "One caller, p50", "Capacity, per second", "Holds, per second", "p99 there", "Full at the limit", "At 1.5 × the capacity, p50");
    row("---", "---", "---", "---", "---", "---", "---", "---");
    for (const w of names) {
      const s = data.scenarios[w];
      row(MIXES[w] ? MIXES[w].about : `\`${w}\``, size(s.crowd.answerBytes), ms(s.alone.ms.p50), n(s.crowd.perSecond), holds(s), ms(s.p99), full(s, h), `${ms(s.overload.ms.p50)}${s.overload.badPercent > 0 ? `, ${n(s.overload.badPercent, 1)} % failed` : ""}`);
    }
    lines.push("");
  }
  if (data.footprint) {
    lines.push("### Footprint", ""); row("What", "Figure"); row("---", "---");
    for (const [k, v] of Object.entries(data.footprint)) row(k, v);
    lines.push("");
  }
  if (data.followers) {
    lines.push("### WebSocket followers", "", "Connections that follow the heights. The delay is from the first follower that hears of a block to each other one.", "", `The data is the content of the messages, without headers, for an assumed ${BLOCK_SECONDS} seconds a block.`, "");
    row("Followers", "Refused or lost", "Delay, p50", "Delay, p99", "`/chain/head` meanwhile, p50", "Out, per follower a day"); row("---", "---", "---", "---", "---", "---");
    for (const f of data.followers) row(n(f.followers), n(f.failed + f.closed), ms(f.spreadMs?.p50), ms(f.spreadMs?.p99), ms(f.headMs.p50), f.heights ? size((f.bytesPerFrame * f.frames) / f.subscribed / f.heights * (86400 / BLOCK_SECONDS)) : "–");
    lines.push("");
  }
}
writeFileSync(out, `# Report\n\nWritten by \`bench/report.mjs\` from the newest file of each machine in \`results/\`. No figure is typed by hand.\n\n- **Capacity**: what many callers at once got, with no limit on the response time.\n- **Holds**: the highest fixed rate at which the slowest 1 % of answers stays under the section's limit, checked three times.\n- **Full at the limit**: what was used up when many callers asked at once.\n- How it is measured, and how precise the figures are: [docs/method.md](docs/method.md).\n\n${lines.join("\n")}`);
