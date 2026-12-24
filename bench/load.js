// The k6 script of every load step. One scenario or one mix, at a fixed arrival rate or with a fixed number of callers.
//   -e TARGET=… -e INPUTS=<folder> -e WHAT=<scenario or mix> -e MODE=rate|callers -e RATE=… -e CALLERS=… -e SECONDS=… -e OUT=… -e LATEST=<address of bench/follow.mjs>
import http from "k6/http";
import { check } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";
import { SharedArray } from "k6/data";
import exec from "k6/execution";
import { MIXES, SCENARIOS } from "./scenarios.js";

const T = __ENV.TARGET;
const LATEST = __ENV.LATEST;
const WHAT = __ENV.WHAT;
const MODE = __ENV.MODE || "rate";
const SECONDS = Number(__ENV.SECONDS || 10);
const RATE = Number(__ENV.RATE || 1);
const CALLERS = Number(__ENV.CALLERS || 1);
const IN = __ENV.INPUTS;
const list = (name) => new SharedArray(name, () => JSON.parse(open(`${IN}/inputs.json`))[name]);
const D = { heights: list("heights"), transactions: list("transactions"), contracts: list("contracts"), addresses: list("addresses"), tokens: list("tokens") };
const calls = new SharedArray("calls", () => [JSON.parse(open(`${IN}/inputs.json`)).calls]);
const top = new SharedArray("top", () => [JSON.parse(open(`${IN}/inputs.json`)).head]);

const parts = MIXES[WHAT] ? MIXES[WHAT].parts : { [WHAT]: 1 };
const names = Object.keys(parts);
for (const n of names) if (!SCENARIOS[n]) throw new Error(`no scenario ${n}`);
const total = names.reduce((s, n) => s + parts[n], 0);
const bodies = {};
for (const n of names) {
  const s = SCENARIOS[n];
  if (!s.call) continue;
  // k6 lets a caller open only files the first pass (__VU 0) opened; each caller then keeps one body in memory.
  for (let i = 0; i < 4; i++) if (__VU === 0 || i === __VU % 4) bodies[n] = open(`${IN}/bodies/${s.call}-${s.size}-${i}.bin`, "b");
}

const heavy = names.some((n) => SCENARIOS[n].size === "full" || SCENARIOS[n].kind === "file");
const most = Number(__ENV.MAXVUS || (heavy ? 400 : 3000));
// Callers for one second of requests: a shorter pause of the server then shows in the response times, not as requests that
// could not be started.
const ready = Math.min(most, Math.max(10, Math.ceil(RATE)));
const exact = Number.isInteger(RATE) ? { rate: RATE, timeUnit: "1s" } : { rate: Math.max(1, Math.round(RATE * 10)), timeUnit: "10s" };
const thresholds = {};
for (const n of names) {
  if (SCENARIOS[n].gzip) thresholds[`data_received{ep:${n}}`] = ["count>=0"];
  for (const m of ["took", "answer_bytes", "bad"]) thresholds[`${m}{ep:${n}}`] = [m === "bad" ? "rate>=0" : "max>=0"];
}
export const options = {
  scenarios: {
    load: MODE === "callers"
      ? { executor: "constant-vus", vus: CALLERS, duration: `${SECONDS}s`, gracefulStop: "15s", exec: "load" }
      : { executor: "constant-arrival-rate", ...exact, duration: `${SECONDS}s`, preAllocatedVUs: ready, maxVUs: most, gracefulStop: "15s", exec: "load" },
    probe: { executor: "constant-arrival-rate", rate: 4, timeUnit: "1s", duration: `${SECONDS}s`, preAllocatedVUs: 4, maxVUs: 60, gracefulStop: "15s", exec: "probe" },
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max", "count"],
  thresholds,
  noConnectionReuse: false,
  insecureSkipTLSVerify: false,
};
const took = new Trend("took", true);
const probeTook = new Trend("probe_took", true);
const answerBytes = new Trend("answer_bytes");
const sentBytes = new Counter("sent_bytes");
const bad = new Rate("bad");
const statuses = {};
for (const s of ["0", "400", "404", "410", "413", "429", "500", "502", "503", "504", "other", "wrong"]) statuses[s] = new Counter(`status_${s}`);

const pick = (l) => l[Math.floor(Math.random() * l.length)];
function choose() {
  let x = Math.random() * total;
  for (const n of names) { x -= parts[n]; if (x < 0) return n; }
  return names[names.length - 1];
}

export function load() {
  const n = choose();
  const s = SCENARIOS[n];
  // k6 counts the bytes a caller receives under these tags.
  exec.vu.metrics.tags.ep = n;
  // The latest manifest, from the one that follows the chain for all callers, so a call names the latest height. An older
  // one is answered another way (on the CPU).
  const manifest = s.area ? http.get(`${LATEST}/${s.area}`).json() : null;
  const r = s.request({ D, top: top[0], pick, manifest, calls: calls[0] });
  const headers = { ...r.headers, ...(s.gzip ? { "Accept-Encoding": "gzip" } : {}) };
  const params = { headers, responseType: s.kind === "file" || s.kind === "call" || s.gzip ? "binary" : "text", timeout: "30s", tags: { ep: n } };
  const res = s.call
    ? http.post(`${T}${r.path}`, bodies[n], { ...params, headers: { "Content-Type": "application/octet-stream" } })
    : http.get(`${T}${r.path}`, params);
  let ok = res.status === 200 || res.status === 206;
  const length = res.body ? (typeof res.body === "string" ? res.body.length : res.body.byteLength) : 0;
  let status = String(res.status);
  if (ok && r.bytes !== undefined && length !== r.bytes) { ok = false; status = "wrong"; }
  if (ok && s.call) {
    // The answer carries the SHA-256 of the request it answers.
    const got = new Uint8Array(res.body, 36, 32);
    const want = calls[0][s.call].firstRequestSha256[__VU % 4];
    for (let i = 0; i < 32 && ok; i++) if (got[i] !== parseInt(want.substr(2 * i, 2), 16)) { ok = false; status = "wrong"; }
  }
  if (ok && s.kind !== "file" && s.kind !== "call") {
    // Every answer is JSON, but a contract's state: its bytes, which start with their format's name, or JSON from an older server.
    const start = typeof res.body === "string" ? res.body.slice(0, 9) : String.fromCharCode(...new Uint8Array(res.body).subarray(0, 9));
    const type = res.headers["Content-Type"] || "";
    if (!(type.startsWith("application/json") ? start[0] === "{" : s.gzip && type === "application/octet-stream" && start === "midnight:")) { ok = false; status = "wrong"; }
  }
  took.add(res.timings.duration, { ep: n });
  if (!s.gzip) answerBytes.add(length, { ep: n });
  if (s.call) sentBytes.add(bodies[n].byteLength);
  bad.add(!ok, { ep: n });
  if (!ok) (statuses[status] || statuses.other).add(1);
}

export function probe() {
  const res = http.get(`${T}/chain/head`, { timeout: "30s", tags: { ep: "probe" } });
  probeTook.add(res.timings.duration);
}

export function handleSummary(data) {
  return { [__ENV.OUT]: JSON.stringify(data.metrics) };
}
