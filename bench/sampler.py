#!/usr/bin/env python3
# One JSON line a second about the server's host: processor, memory, disk, network, GPU, PostgreSQL sessions, block lag.
# Reads only. Runs on the host itself, or through ssh from the machine that makes the load:
#   ssh host python3 -u - --pid-file … --admin http://127.0.0.1:… --pg-container … < bench/sampler.py
import argparse, json, os, re, shutil, subprocess, sys, threading, time, urllib.request

p = argparse.ArgumentParser()
p.add_argument("--pid-file"); p.add_argument("--admin"); p.add_argument("--pg-container"); p.add_argument("--database")
p.add_argument("--guard-unit"); p.add_argument("--guard-text")
o = p.parse_args()
HZ, CORES = os.sysconf("SC_CLK_TCK"), os.cpu_count()
latest = {"gpu": None, "pg": None, "status": None}
warned = [None]

def read(path):
    with open(path) as f: return f.read()

def gpu():
    if not shutil.which("nvidia-smi"): return
    c = subprocess.Popen(["nvidia-smi", "--query-gpu=utilization.gpu,memory.used,power.draw", "--format=csv,noheader,nounits", "-l", "1"], stdout=subprocess.PIPE, text=True)
    children.append(c)
    for line in c.stdout:
        try: u, m, w = [float(x) for x in line.split(",")]; latest["gpu"] = {"percent": u, "mib": m, "watts": w}
        except ValueError: pass

def sessions():
    if not o.pg_container: return
    q = ("select count(*) filter (where state='active'), count(*) filter (where state like 'idle in%'), count(*) "
         "from pg_stat_activity where datname=current_database() and application_name='umbradb';\n")
    c = subprocess.Popen(["docker", "exec", "-i", o.pg_container, "psql", "-U", "postgres", "-d", o.database, "-AtqX"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    children.append(c)
    # Asked once a second from here: when this program ends, psql reaches the end of its input and closes its session.
    def ask():
        try:
            while True: c.stdin.write(q); c.stdin.flush(); time.sleep(1)
        except (BrokenPipeError, ValueError): pass
    threading.Thread(target=ask, daemon=True).start()
    for line in c.stdout:
        m = re.match(r"^(\d+)\|(\d+)\|(\d+)$", line.strip())
        if m: latest["pg"] = {"active": int(m[1]), "inTransaction": int(m[2]), "sessions": int(m[3])}

def status():
    while o.admin:
        try:
            d = json.load(urllib.request.urlopen(o.admin + "/status", timeout=5))
            latest["status"] = {"state": d["state"], "ready": d["ready"], "lag": int(d["lag"]) if d["lag"] is not None else None, "cursor": int(d["cursor"]), "node": d["node"]["connection"]}
        except Exception as e: latest["status"] = {"error": str(e)[:120]}
        time.sleep(1)

def guard():
    # Another service on this machine that the load must not disturb: when its log last said it is in trouble.
    if not (o.guard_unit and o.guard_text): return
    c = subprocess.Popen(["journalctl", "--user", "-u", o.guard_unit, "-f", "-n", "0", "-o", "cat"], stdout=subprocess.PIPE, text=True)
    children.append(c)
    for line in c.stdout:
        if o.guard_text in line: warned[0] = time.time()

def counters():
    c = {"t": time.time()}
    f = [int(x) for x in read("/proc/stat").split("\n")[0].split()[1:9]]
    c["busy"], c["iowait"] = sum(f) - f[3] - f[4], f[4]
    c["pid"] = None
    try:
        pid = int(read(o.pid_file)); s = read(f"/proc/{pid}/stat").rsplit(")", 1)[1].split()
        m = read(f"/proc/{pid}/task/{pid}/stat").rsplit(")", 1)[1].split()
        c.update(pid=pid, process=int(s[11]) + int(s[12]), main=int(m[11]) + int(m[12]), rss=int(s[21]) * os.sysconf("SC_PAGE_SIZE"))
        c["fds"] = len(os.listdir(f"/proc/{pid}/fd"))
        c["wrote"] = int(re.search(r"^write_bytes: (\d+)", read(f"/proc/{pid}/io"), re.M)[1])
    except Exception: pass
    if cgroup:
        try: c["pgcpu"] = int(re.search(r"usage_usec (\d+)", read(cgroup + "/cpu.stat"))[1])
        except Exception: pass
    r = w = 0
    for line in read("/proc/diskstats").split("\n"):
        x = line.split()
        if len(x) > 9 and re.match(r"^(sd[a-z]+|nvme\d+n\d+|vd[a-z]+)$", x[2]): r += int(x[5]) * 512; w += int(x[9]) * 512
    c["read"], c["write"] = r, w
    rx = tx = 0
    for line in read("/proc/net/dev").split("\n")[2:]:
        x = line.replace(":", " ").split()
        if x and re.match(r"^(en|eth)", x[0]): rx += int(x[1]); tx += int(x[9])
    c["rx"], c["tx"] = rx, tx
    return c

children, cgroup = [], None
if o.pg_container:
    i = subprocess.run(["docker", "inspect", o.pg_container, "--format", "{{.Id}}"], capture_output=True, text=True).stdout.strip()
    for d in (f"/sys/fs/cgroup/system.slice/docker-{i}.scope", f"/sys/fs/cgroup/docker/{i}"):
        if os.path.exists(d): cgroup = d
for f in (gpu, sessions, status, guard): threading.Thread(target=f, daemon=True).start()
try:
    a = counters()
    while True:
        time.sleep(1); b = counters(); dt = b["t"] - a["t"]
        mem = dict(re.findall(r"(\w+):\s+(\d+)", read("/proc/meminfo")))
        rate = lambda k, by=1: round((b[k] - a[k]) / dt / by, 2) if k in a and k in b and a["pid"] == b["pid"] else None
        print(json.dumps({"t": b["t"], "cores": CORES, "coresBusy": rate("busy", HZ), "iowait": rate("iowait", HZ), "pid": b["pid"],
            "serverCores": rate("process", HZ), "mainThread": rate("main", HZ), "rssMiB": round(b["rss"] / 2**20) if "rss" in b else None, "fds": b.get("fds"),
            "pgCores": rate("pgcpu", 1e6), "serverWriteMBs": rate("wrote", 1e6), "readMBs": rate("read", 1e6), "writeMBs": rate("write", 1e6), "rxMBs": rate("rx", 1e6), "txMBs": rate("tx", 1e6),
            "availableMiB": int(mem["MemAvailable"]) // 1024, "swapUsedMiB": (int(mem["SwapTotal"]) - int(mem["SwapFree"])) // 1024,
            "load5": os.getloadavg()[1], "clock": time.strftime("%H:%M"), "warnedAgo": round(b["t"] - warned[0], 1) if warned[0] else None, **latest}), flush=True)
        a = b
except (BrokenPipeError, KeyboardInterrupt): pass
finally:
    for c in children: c.kill()
