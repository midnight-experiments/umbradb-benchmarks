// One load step: runs k6 and gives its figures.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { follow } from "./follow.mjs";
import { MIXES, SCENARIOS } from "./scenarios.js";

const script = fileURLToPath(new URL("./load.js", import.meta.url));
const round = (x, n = 1) => (x === undefined || x === null ? null : Number(x.toFixed(n)));

/** `load`: { what, mode: "rate" | "callers", rate, callers, seconds }. */
export async function step({ target, inputs, k6 = "k6" }, load) {
  const names = MIXES[load.what] ? Object.keys(MIXES[load.what].parts) : [load.what];
  const areas = [...new Set(names.map((n) => SCENARIOS[n]?.area).filter(Boolean))];
  const follower = areas.length ? await follow(target, areas) : null;
  const dir = mkdtempSync(join(tmpdir(), "umbradb-bench-"));
  const out = join(dir, "summary.json");
  const env = { TARGET: target, INPUTS: inputs, WHAT: load.what, MODE: load.mode, RATE: load.rate ?? 1, CALLERS: load.callers ?? 1, SECONDS: load.seconds, OUT: out, ...(follower ? { LATEST: follower.url } : {}) };
  const argv = ["run", "--no-usage-report", "--quiet", "--no-color", ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]), script];
  const from = Date.now() / 1000;
  let text = "";
  await new Promise((resolve, reject) => {
    const child = spawn(k6, argv, { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (d) => { text += d; });
    child.stderr.on("data", (d) => { text += d; });
    child.on("error", reject);
    child.on("close", resolve);
  }).finally(() => follower?.close());
  let m;
  try { m = JSON.parse(readFileSync(out, "utf8")); } catch { throw new Error(`k6 gave no summary for ${load.what}:\n${text.slice(-1500)}`); }
  finally { rmSync(dir, { recursive: true, force: true }); }
  const v = (name) => m[name]?.values ?? {};
  const took = v("took");
  const done = took.count ?? 0;
  const wrong = {};
  for (const name of Object.keys(m)) if (name.startsWith("status_") && v(name).count) wrong[name.slice(7)] = v(name).count;
  // k6 unpacks a compressed answer and does not say how long it was: those count as they arrived, with their headers.
  const received = (ep) => (SCENARIOS[ep].gzip ? v(`data_received{ep:${ep}}`).count : v(`answer_bytes{ep:${ep}}`).avg * v(`answer_bytes{ep:${ep}}`).count) || 0;
  const parts = {};
  if (MIXES[load.what]) {
    for (const ep of Object.keys(MIXES[load.what].parts)) {
      const t = v(`took{ep:${ep}}`);
      if (t.count) parts[ep] = { count: t.count, p50: round(t.med), p99: round(t["p(99)"]), bad: round((v(`bad{ep:${ep}}`).rate ?? 0) * 100, 3), bytes: Math.round(received(ep) / t.count) };
    }
  }
  return {
    ...load, from, to: Date.now() / 1000, done, perSecond: round(done / load.seconds, 2), dropped: v("dropped_iterations").count ?? 0,
    badPercent: round((v("bad").rate ?? 0) * 100, 3), wrong,
    ms: { p50: round(took.med, 2), p90: round(took["p(90)"], 1), p95: round(took["p(95)"], 1), p99: round(took["p(99)"], 1), max: round(took.max, 1) },
    probeMs: { p50: round(v("probe_took").med, 1), p99: round(v("probe_took")["p(99)"], 1), max: round(v("probe_took").max, 1) },
    answerBytes: Math.round(names.reduce((sum, ep) => sum + received(ep), 0) / Math.max(1, done)), sentBytes: Math.round((v("sent_bytes").count ?? 0) / Math.max(1, done)),
    ...(Object.keys(parts).length ? { parts } : {}),
    ...(done === 0 ? { note: text.slice(-600) } : {}),
  };
}
export const kindOf = (what) => (MIXES[what] ? "mix" : SCENARIOS[what].kind);
