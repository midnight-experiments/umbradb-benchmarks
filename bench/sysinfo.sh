#!/bin/sh
# The machine's description as one JSON object. Reads only. Runs on the server's host.
cpu=$(lscpu 2>/dev/null | sed -n 's/^Model name: *//p' | head -1); threads=$(nproc); cores=$(lscpu -p=core 2>/dev/null | grep -v '^#' | sort -u | wc -l)
mem=$(awk '/MemTotal/{printf "%.0f",$2/1048576}' /proc/meminfo)
gpu=$(nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>/dev/null | head -1)
root=$(df -BG --output=source,size,avail / | tail -1 | tr -s ' ')
printf '{"cpu":"%s","threads":%s,"cores":%s,"memoryGiB":%s,"gpu":"%s","rootDisk":"%s","kernel":"%s","load":"%s"}\n' "$cpu" "$threads" "$cores" "$mem" "$gpu" "$root" "$(uname -r)" "$(cut -d' ' -f1-3 /proc/loadavg)"
