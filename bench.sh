#!/usr/bin/env bash
# The benchmark's one command. See README.md.
set -euo pipefail
cd "$(dirname "$0")"
usage() { cat <<'U'
./bench.sh --target URL --host NAME [--label TEXT] [--about TEXT] [--build TEXT] [--host-file FILE] [--groups LIST] [--name NAME] [--fresh]

  --target URL       the module API of a running UmbraDB, for example http://192.168.1.10:8091
  --host NAME        a short name for the result files
  --label TEXT       the machine's name in the report, for example "Ryzen 7 2700X + RTX 2060"
  --about TEXT       the build, the network and what else runs on the machine, for the report
  --build TEXT       the UmbraDB build, for example its commit
  --host-file FILE   how to sample the server's machine (docs/hosts.md); without it only the client's figures are taken
  --groups LIST      lookups,lists,files,calls,mixes,followers (default: all, one after another)
  --name NAME        the name of this run's result files (default: the host and the build, or today's date without --build)
  --fresh            collect the inputs again
U
}
NAME= BUILD= TARGET= HOST= ABOUT= LABEL= HOSTFILE= GROUPS_=lookups,lists,files,calls,mixes,followers FRESH=
while [ $# -gt 0 ]; do case "$1" in
  --target) TARGET=$2; shift 2;; --host) HOST=$2; shift 2;; --label) LABEL=$2; shift 2;; --about) ABOUT=$2; shift 2;; --host-file) HOSTFILE=$2; shift 2;;
  --groups) GROUPS_=$2; shift 2;; --name) NAME=$2; shift 2;; --build) BUILD=$2; shift 2;; --fresh) FRESH=1; shift;; -h|--help) usage; exit 0;; *) echo "not an option: $1" >&2; usage >&2; exit 2;; esac; done
[ -n "$TARGET" ] && [ -n "$HOST" ] || { usage >&2; exit 2; }
for tool in node k6; do command -v $tool >/dev/null || { echo "$tool is not installed (docs/hosts.md)" >&2; exit 1; }; done
NAME=${NAME:-$HOST-${BUILD:-$(date -u +%F)}}; NAME=${NAME//[^A-Za-z0-9._-]/-}
IN="$PWD/inputs/$HOST"; RAW="results/raw/$NAME"
[ ! -e "results/$NAME.json" ] || { echo "results/$NAME.json exists: give this run another --name" >&2; exit 1; }
mkdir -p "$RAW"
if [ -n "$FRESH" ] || [ ! -f "$IN/inputs.json" ]; then node bench/collect.mjs --target "$TARGET" --out "$IN"; fi
node bench/smoke.mjs --target "$TARGET" --inputs "$IN" | tee "$RAW/smoke.log"
what() { case "$1" in
  lookups) echo chain-head,chain-block,chain-transaction,chain-parameters,contracts-deploy,tokens-one,shielded-manifest;;
  lists) echo chain-blocks-20,chain-blocks-range,contracts-state,contracts-states,contracts-events,unshielded-outputs,unshielded-changes,tokens-list,chain-blocks-default,contracts-states-default,contracts-events-default,unshielded-outputs-default,unshielded-changes-default,tokens-list-default;;
  files) echo shielded-file,shielded-file-tail,shielded-masks;;
  calls) echo shielded-commitments-short,shielded-commitments-full,shielded-commitments-short-past,shielded-commitments-full-past,dust-first-coins-short,dust-generation-paths-short,dust-paths-short,dust-paths-full;;
  mixes) echo mix-explorer,mix-dapp,mix-wallet-public,mix-wallet-private,mix-no-states,mix-all;;
  *) echo "no group $1" >&2; exit 2;; esac; }
for group in ${GROUPS_//,/ }; do
  if [ "$group" = followers ]; then
    node bench/followers.mjs --target "$TARGET" --out "$RAW/followers.json" | tee "$RAW/followers.log"
  else
    node bench/find-limit.mjs --target "$TARGET" --inputs "$IN" ${HOSTFILE:+--host-file "$HOSTFILE"} --what "$(what "$group")" --out "$RAW/$group.json" | tee "$RAW/$group.log"
  fi
done
echo "raw results: $RAW"
if [ -n "$HOSTFILE" ]; then
  LOGIN=$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).ssh ?? ""' "$HOSTFILE")
  if [ -n "$LOGIN" ]; then ssh -o BatchMode=yes "$LOGIN" sh -s < bench/sysinfo.sh > "$RAW/host.json"; else sh bench/sysinfo.sh > "$RAW/host.json"; fi
  node bench/footprint.mjs --host-file "$HOSTFILE" > "$RAW/footprint.json"
  node bench/merge.mjs --raw "$RAW" --target "$TARGET" --host-info "$RAW/host.json" --label "${LABEL:-$HOST}" --about "${ABOUT:-}" ${BUILD:+--build "$BUILD"} --out "results/$NAME.json"
  node bench/report.mjs --out REPORT.md results/*.json
fi
