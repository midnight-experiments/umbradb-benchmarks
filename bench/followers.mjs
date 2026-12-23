// WebSocket followers: opens N connections that follow the heights and measures when each hears of a block.
//   node bench/followers.mjs --target URL --followers 100,500,2000 --blocks 3 --out FILE [--topics chain.x]
// The delay is from the first follower's frame of a height to each other follower's (one machine, one clock).
import { writeFileSync } from "node:fs";
import { args, sleep } from "./lib.mjs";

const o = args();
const url = String(o.target).replace(/^http/, "ws").replace(/\/$/, "") + "/";
const steps = String(o.followers ?? "100,500,2000").split(",").map(Number);
const wanted = Number(o.blocks ?? 3);
const results = [];
const quantile = (v, q) => v[Math.min(v.length - 1, Math.floor(q * v.length))];
for (const n of steps) {
  const heard = new Map();
  const open = [];
  let failed = 0, subscribed = 0, closed = 0, bytes = 0, frames = 0, ending = false;
  const started = Date.now();
  const connect = () => new Promise((resolve) => {
    const ws = new WebSocket(url);
    const late = setTimeout(() => { failed++; ws.close(); resolve(); }, 15_000);
    ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", topics: [] }));
    ws.onmessage = (event) => {
      const now = performance.now();
      const m = JSON.parse(event.data);
      if (m.type === "subscribed") { subscribed++; clearTimeout(late); open.push(ws); resolve(); return; }
      if (m.type === "error") { failed++; clearTimeout(late); resolve(); return; }
      if (m.height === undefined) return;
      frames++; bytes += event.data.length;
      if (!heard.has(m.height)) heard.set(m.height, []);
      heard.get(m.height).push(now);
    };
    ws.onerror = () => { clearTimeout(late); if (!ending) failed++; resolve(); };
    ws.onclose = () => { if (!ending) closed++; };
  });
  for (let i = 0; i < n; i += 100) await Promise.all(Array.from({ length: Math.min(100, n - i) }, connect));
  const connectSeconds = (Date.now() - started) / 1000;
  heard.clear(); frames = 0; bytes = 0;
  const heads = [];
  const until = Date.now() + 45_000;
  const whole = () => [...heard.values()].filter((v) => v.length >= open.length).length;
  while (Date.now() < until && whole() < wanted) {
    const t = performance.now();
    await fetch(`${String(o.target).replace(/\/$/, "")}/chain/head`).then((r) => r.text(), () => null);
    heads.push(performance.now() - t);
    await sleep(100);
  }
  const spread = [];
  for (const times of heard.values()) { const first = Math.min(...times); for (const t of times) spread.push(t - first); }
  spread.sort((a, b) => a - b); heads.sort((a, b) => a - b);
  const r = { followers: n, subscribed, failed, closed, connectSeconds: Number(connectSeconds.toFixed(1)), heights: heard.size, whole: whole(), frames, bytesPerFrame: Math.round(bytes / Math.max(1, frames)),
    spreadMs: spread.length ? { p50: Math.round(quantile(spread, 0.5)), p99: Math.round(quantile(spread, 0.99)), max: Math.round(spread.at(-1)) } : null, headMs: { p50: Math.round(quantile(heads, 0.5)), max: Math.round(heads.at(-1)) } };
  results.push(r);
  console.log(JSON.stringify(r));
  ending = true;
  for (const ws of open) ws.close();
  await sleep(1500);
}
if (o.out) writeFileSync(String(o.out), JSON.stringify({ followers: results }, null, 1));
process.exit(0);
