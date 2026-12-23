// Finds how many requests a second each scenario or mix holds.
//   node bench/find-limit.mjs --target URL --inputs DIR --host-file FILE --what a,b,c --out results/x.json
// For each: one caller alone; many callers at once (the capacity); fixed rates around the capacity until the highest
// that passes is known; that rate three times; then 1.5 times the capacity, to see how it fails.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { basename, dirname, join } from "node:path";
import { heldBy, isHeavy } from "./guard.mjs";
import { args, median, sleep } from "./lib.mjs";
import { LIMITS } from "./scenarios.js";
import { startSampler } from "./sampler.mjs";
import { kindOf, step } from "./step.mjs";

const o = args();
const whats = String(o.what).split(",");
const host = o["host-file"] ? JSON.parse(readFileSync(o["host-file"], "utf8")) : null;
const out = String(o.out);
mkdirSync(join(dirname(out), "raw"), { recursive: true });
const sampler = host ? startSampler(host, join(dirname(out), "raw", `${basename(out, ".json")}.host.jsonl`)) : null;
const at = { target: String(o.target).replace(/\/$/, ""), inputs: String(o.inputs) };
const result = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { target: at.target, scenarios: {} };
const SEARCH = Number(o.search ?? 5), CONFIRM = Number(o.confirm ?? 8), REPEATS = Number(o.repeats ?? 3);
const say = (line) => console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);

async function settle() {
  const from = Date.now();
  for (let good = 0; good < 2;) {
    const t = performance.now();
    const ok = await fetch(`${at.target}/chain/head`, { signal: AbortSignal.timeout(20_000) }).then(async (r) => { await r.text(); return r.ok; }, () => false);
    const lag = sampler?.latest()?.status?.lag;
    good = ok && performance.now() - t < 100 && (lag === undefined || lag === null || lag <= 1) ? good + 1 : 0;
    if (Date.now() - from > 120_000) { say("the server did not settle in 2 minutes"); return (Date.now() - from) / 1000; }
    if (good < 2) await sleep(300);
  }
  return (Date.now() - from) / 1000;
}
/** A step during which the server's disk stalled is made again, twice at most; what the stall did is kept in `stalled`. */
async function measure(load) {
  const stalled = [];
  for (;;) {
    const s = await once(load);
    if ((s.host?.iowait ?? 0) < 3 || stalled.length === 2) return stalled.length ? { ...s, stalled } : s;
    say("  the server's disk stalled during that step: again");
    stalled.push({ perSecond: s.perSecond, p50: s.ms.p50, p99: s.ms.p99, iowait: s.host.iowait });
  }
}
let heavyEndedAt = null;
async function quiet() {
  for (let said = null; ;) {
    // A busy load machine would make the answers look slow.
    const why = loadavg()[0] > 0.75 * availableParallelism() ? `this machine's own load is ${loadavg()[0].toFixed(1)}` : heldBy(host?.guard, sampler?.latest(), heavyEndedAt);
    if (why === null) return;
    const kind = why.replace(/[\d.]+/g, "");
    if (kind !== said) { say(`  waiting: ${why}`); said = kind; }
    await sleep(1000);
  }
}
async function once(load) {
  await quiet();
  const settled = await settle();
  const s = await step(at, load);
  s.settleSeconds = Number(settled.toFixed(1));
  s.clientLoad = Number(loadavg()[0].toFixed(1));
  if (sampler) s.host = sampler.between(s.from, s.from + load.seconds + 1);
  const h = s.host;
  if (h && isHeavy(h, sampler.latest()?.cores ?? Infinity)) heavyEndedAt = Date.now() / 1000;
  say(`  ${load.mode === "callers" ? `${load.callers} callers` : `${load.rate}/s`}: ${s.perSecond}/s  p50 ${s.ms.p50}  p99 ${s.ms.p99} ms  bad ${s.badPercent} % ${JSON.stringify(s.wrong)}  dropped ${s.dropped}  head p99 ${s.probeMs.p99} ms`
    + (h ? `  main ${h.mainThread}  server ${h.serverCores}  pg ${h.pgCores}  gpu ${h.gpuPercent}%  tx ${h.txMBs} rx ${h.rxMBs} MB/s  sessions ${h.pgInTransaction}+${h.pgActive}  lag ${h.lagMax}` : ""));
  return s;
}
const passes = (s, limit) => s.done > 0 && s.badPercent < 0.1 && s.ms.p99 <= limit && s.perSecond >= 0.95 * s.rate && s.dropped <= 0.01 * s.rate * s.seconds && (s.host?.lagMax ?? 0) <= 3;
const tidy = (r) => (r >= 100 ? Math.round(r / 5) * 5 : r >= 20 ? Math.round(r) : Math.max(0.5, Math.round(r * 2) / 2));

if (sampler) for (let i = 0; i < 100 && sampler.samples.length < 2; i++) await sleep(100);
for (const what of whats) {
  const kind = kindOf(what), limit = LIMITS[kind];
  say(`${what} (${kind}, p99 limit ${limit} ms)`);
  const r = { kind, limitMs: limit, startedAt: new Date().toISOString() };
  r.alone = await measure({ what, mode: "callers", callers: 1, seconds: 4 });
  r.crowd = await measure({ what, mode: "callers", callers: kind === "call" || kind === "file" ? 24 : 64, seconds: 6 });
  const capacity = r.crowd.perSecond;
  let good = 0, bad = Infinity;
  r.search = [];
  let rate = tidy(capacity * 0.9);
  for (let i = 0; i < 6 && rate > 0; i++) {
    const s = await measure({ what, mode: "rate", rate, seconds: SEARCH });
    s.passed = passes(s, limit);
    r.search.push(s);
    if (s.passed) good = Math.max(good, rate); else bad = Math.min(bad, rate);
    const next = bad === Infinity ? tidy(good * 1.25) : good === 0 ? tidy(bad * 0.65) : tidy((good + bad) / 2);
    if (next === good || next === bad || (good > 0 && bad < Infinity && bad / good <= 1.12)) break;
    rate = next;
  }
  for (let tries = 0; tries < 6 && good > 0; tries++) {
    r.confirm = [];
    for (let i = 0; i < REPEATS; i++) {
      const s = await measure({ what, mode: "rate", rate: good, seconds: CONFIRM });
      s.passed = passes(s, limit);
      r.confirm.push(s);
      if (r.confirm.filter((x) => !x.passed).length > REPEATS / 2) break;
    }
    if (r.confirm.filter((x) => x.passed).length > REPEATS / 2) break;
    say(`  ${good}/s did not hold`);
    good = lower(good);
  }
  r.holds = r.confirm && r.confirm.filter((x) => x.passed).length > REPEATS / 2 ? good : null;
  r.p99 = r.holds ? median(r.confirm.map((x) => x.ms.p99)) : null;
  r.overload = await measure({ what, mode: "rate", rate: tidy(Math.max(capacity, good) * 1.5), seconds: SEARCH });
  r.recoverSeconds = Number((await settle()).toFixed(1));
  result.scenarios[what] = r;
  writeFileSync(out, JSON.stringify(result, null, 1));
  say(`${what}: holds ${r.holds}/s (p99 ${r.p99} ms), capacity ${capacity}/s, recovered in ${r.recoverSeconds} s`);
}
function lower(rate) { return tidy(rate * 0.8); }
sampler?.stop();
