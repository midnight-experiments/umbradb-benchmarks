// The k6 script of every load step. One scenario or one mix, at a fixed arrival rate or with a fixed number of callers.
//   -e TARGET=… -e INPUTS=<folder> -e WHAT=<scenario or mix> -e MODE=rate|callers -e RATE=… -e CALLERS=… -e SECONDS=… -e OUT=…
import http from "k6/http";
import { check } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";
import { SharedArray } from "k6/data";
import exec from "k6/execution";
import { MIXES, SCENARIOS } from "./scenarios.js";

const T = __ENV.TARGET;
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

export function setup() {
  const manifests = {};
  for (const area of ["shielded", "dust"]) {
    if (names.some((n) => SCENARIOS[n].area === area)) manifests[area] = http.get(`${T}/${area}/manifest`).json();
  }
  return { manifests, at: Date.now() };
}

const pick = (l) => l[Math.floor(Math.random() * l.length)];
let fresh = null;
function choose() {
  let x = Math.random() * total;
  for (const n of names) { x -= parts[n]; if (x < 0) return n; }
  return names[names.length - 1];
}

export function load(data) {
  const n = choose();
  const s = SCENARIOS[n];
  // As a wallet that follows the chain: every answer's X-Umbra-Height tells of a new block, and the manifest is then
  // read again, so calls name the latest height. An older one is answered another way (on the CPU).
  if (s.area && fresh === null) fresh = { at: data.at, manifests: data.manifests, seen: 0 };
  if (s.area && (fresh.seen > fresh.manifests[s.area].height || Date.now() - fresh.at > 60000) && Date.now() - (fresh.tried || 0) > 100) {
    fresh.tried = Date.now();
    const got = http.get(`${T}/${s.area}/manifest`, { tags: { ep: "manifest" } });
    if (got.status === 200) { fresh.manifests = { ...fresh.manifests, [s.area]: got.json() }; fresh.at = Date.now(); }
  }
  const m = s.area ? fresh.manifests : null;
  const r = s.request({ D, top: top[0], pick, manifest: s.area ? m[s.area] : null, calls: calls[0] });
  const params = { headers: r.headers || {}, responseType: s.kind === "file" || s.kind === "call" ? "binary" : "text", timeout: "30s", tags: { ep: n } };
  const res = s.call
    ? http.post(`${T}${r.path}`, bodies[n], { ...params, headers: { "Content-Type": "application/octet-stream" } })
    : http.get(`${T}${r.path}`, params);
  if (fresh !== null) fresh.seen = Math.max(fresh.seen, Number(res.headers["X-Umbra-Height"] || 0));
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
  if (ok && s.kind !== "file" && s.kind !== "call" && res.body[0] !== "{") { ok = false; status = "wrong"; }
  took.add(res.timings.duration, { ep: n });
  answerBytes.add(length, { ep: n });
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
