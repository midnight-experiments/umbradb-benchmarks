// How many instances, and what they cost, from a result file and the operator's own numbers.
//   node bench/sizing.mjs --result FILE --requests-per-day 1000000 [--mix mix-all] [--peak 5] [--headroom 0.6]
//     [--instance-price 200 --egress-price 0.09]     (a month; a GB)
import { readFileSync } from "node:fs";
import { args } from "./lib.mjs";
const o = args();
const data = JSON.parse(readFileSync(String(o.result), "utf8"));
const mix = String(o.mix ?? "mix-all"), s = data.scenarios[mix];
if (!s) throw new Error(`${o.result} has no ${mix}`);
if (!s.holds) throw new Error(`no rate held for ${mix} in ${o.result}: it cannot be sized from that run`);
const day = Number(o["requests-per-day"] ?? 1e6), peak = Number(o.peak ?? 5), headroom = Number(o.headroom ?? 0.6);
const average = day / 86400, atPeak = average * peak, safe = s.holds * headroom;
const instances = Math.max(1, Math.ceil(atPeak / safe));
const egress = (day * 30 * s.crowd.answerBytes) / 1e9, ingress = (day * 30 * s.crowd.sentBytes) / 1e9;
const r = { mix, requestsPerDay: day, averagePerSecond: +average.toFixed(1), peakPerSecond: +atPeak.toFixed(1), holdsPerSecond: s.holds, plannedPerSecond: +safe.toFixed(1), instances, withSpare: instances + 1, egressGBPerMonth: Math.round(egress), ingressGBPerMonth: Math.round(ingress) };
if (o["instance-price"]) {
  r.monthly = Math.round((instances + 1) * Number(o["instance-price"]) + egress * Number(o["egress-price"] ?? 0));
  r.perMillionRequests = +(r.monthly / ((day * 30) / 1e6)).toFixed(2);
}
console.log(JSON.stringify(r, null, 1));
