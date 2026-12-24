// The server's size at rest, as one JSON object: node bench/footprint.mjs --host-file FILE > footprint.json
// Reads only. The host file's `files` lists the folders the server writes to.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { args } from "./lib.mjs";
const host = JSON.parse(readFileSync(String(args()["host-file"]), "utf8"));
const q = (s) => `'${String(s).replaceAll("'", "'\\''")}'`;
const script = `P=$(cat ${q(host.pidFile)}); echo "rss $(awk '/VmRSS/{print $2}' /proc/$P/status)"; echo "peak $(awk '/VmHWM/{print $2}' /proc/$P/status)"
echo "wrote $(awk '/^write_bytes/{print $2}' /proc/$P/io)"; echo "age $(ps -o etimes= -p $P)"
${host.files?.length ? `echo "files $(du -sbc ${host.files.map(q).join(" ")} | tail -1 | cut -f1)"` : ""}
${host.pgContainer ? `echo "db $(docker exec ${q(host.pgContainer)} psql -U postgres -d ${q(host.database)} -Atc 'select pg_database_size(current_database())')"` : ""}`;
const run = host.ssh ? spawnSync("ssh", ["-o", "BatchMode=yes", host.ssh, "sh -s"], { input: script, encoding: "utf8" }) : spawnSync("sh", ["-s"], { input: script, encoding: "utf8" });
if (run.status !== 0) throw new Error(run.stderr);
const v = Object.fromEntries(run.stdout.trim().split("\n").map((l) => l.trim().split(/\s+/)).map(([k, x]) => [k, Number(x)]));
const gb = (b) => `${(b / 1e9).toFixed(1)} GB`;
const out = {};
if (v.db) out["Database"] = gb(v.db);
if (v.files) out["The server's own files"] = `${Math.round(v.files / 1e6)} MB`;
out["Server process, memory in use"] = `${(v.rss / 2 ** 20).toFixed(1)} GiB`;
out["Server process, most memory since its start"] = `${(v.peak / 2 ** 20).toFixed(1)} GiB`;
const day = (v.wrote / v.age) * 86400 / 1e9;
out["Written to disk by the server process"] = `${day < 1 ? "under 1" : Math.round(day)} GB a day (${v.wrote < 1e8 ? "under 0.1 GB" : gb(v.wrote)} in ${(v.age / 3600).toFixed(1)} hours)`;
console.log(JSON.stringify(out, null, 1));
