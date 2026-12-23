// Starts bench/sampler.py on the server's host (here, or through ssh) and gives the samples of a stretch of time.
import { spawn } from "node:child_process";
import { openSync, writeSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { median } from "./lib.mjs";

const script = fileURLToPath(new URL("./sampler.py", import.meta.url));
const quote = (s) => `'${String(s).replaceAll("'", "'\\''")}'`;

/** `host`: { ssh?, pidFile, admin, pgContainer?, database?, guard?: { unit, text } }. */
export function startSampler(host, rawFile) {
  const options = [["--pid-file", host.pidFile], ["--admin", host.admin], ["--pg-container", host.pgContainer], ["--database", host.database], ["--guard-unit", host.guard?.unit], ["--guard-text", host.guard?.text]].filter(([, v]) => v).flat();
  const child = host.ssh
    ? spawn("ssh", ["-o", "BatchMode=yes", host.ssh, `python3 -u - ${options.map(quote).join(" ")}`], { stdio: [openSync(script, "r"), "pipe", "inherit"] })
    : spawn("python3", ["-u", script, ...options], { stdio: ["ignore", "pipe", "inherit"] });
  const samples = [];
  const raw = rawFile ? openSync(rawFile, "a") : null;
  let rest = "";
  child.stdout.on("data", (d) => {
    const lines = (rest + d).split("\n");
    rest = lines.pop();
    for (const line of lines) {
      if (raw !== null) writeSync(raw, `${line}\n`);
      // The host's clock may differ from this machine's: a sample is placed by when it arrives.
      try { samples.push({ ...JSON.parse(line), at: Date.now() / 1000 }); } catch { /* a cut line */ }
    }
  });
  const max = (l) => (l.length ? Math.max(...l) : null);
  return {
    samples,
    stop: () => child.kill(),
    latest: () => samples.at(-1) ?? null,
    between(from, to) {
      const s = samples.filter((x) => x.at >= from + 1.5 && x.at <= to);
      const of = (f) => s.map(f).filter((x) => x !== null && x !== undefined);
      const mid = (f) => { const m = median(of(f)); return m === null ? null : Number(m.toFixed(2)); };
      return {
        samples: s.length, coresBusy: mid((x) => x.coresBusy), serverCores: mid((x) => x.serverCores), mainThread: mid((x) => x.mainThread), pgCores: mid((x) => x.pgCores),
        gpuPercent: mid((x) => x.gpu?.percent), gpuMiB: max(of((x) => x.gpu?.mib)), gpuWatts: mid((x) => x.gpu?.watts),
        rssMiB: max(of((x) => x.rssMiB)), readMBs: mid((x) => x.readMBs), writeMBs: mid((x) => x.writeMBs), serverWriteMBs: mid((x) => x.serverWriteMBs), iowait: mid((x) => x.iowait), rxMBs: mid((x) => x.rxMBs), txMBs: mid((x) => x.txMBs),
        pgActive: mid((x) => x.pg?.active), pgInTransaction: mid((x) => x.pg?.inTransaction), lagMax: max(of((x) => x.status?.lag)), fds: max(of((x) => x.fds)),
        availableMiB: of((x) => x.availableMiB).length ? Math.min(...of((x) => x.availableMiB)) : null, pids: [...new Set(of((x) => x.pid))],
      };
    },
  };
}
