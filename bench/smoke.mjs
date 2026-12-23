// Every scenario at 2 requests a second for 4 seconds, all at once: does each route answer, and rightly?
import { SCENARIOS } from "./scenarios.js";
import { args } from "./lib.mjs";
import { step } from "./step.mjs";
const o = args();
const names = o.only ? String(o.only).split(",") : Object.keys(SCENARIOS);
const rows = await Promise.all(names.map((what) => step({ target: o.target, inputs: o.inputs }, { what, mode: "rate", rate: 2, seconds: 4 }).catch((e) => ({ what, error: e.message }))));
let failed = 0;
for (const r of rows) {
  if (r.error || r.done === 0 || r.badPercent > 0) failed++;
  console.log(r.error ? `${r.what}: ${r.error}` : `${r.what.padEnd(28)} ${String(r.done).padStart(3)} done  p50 ${String(r.ms.p50).padStart(7)} ms  bad ${r.badPercent} %  ${r.answerBytes} B ${JSON.stringify(r.wrong)}${r.note ?? ""}`);
}
console.log(failed ? `${failed} scenarios failed` : "every scenario answered rightly");
process.exitCode = failed ? 1 : 0;
