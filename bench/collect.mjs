// Collects the inputs of a run from the server's own API: heights, transactions, contracts, addresses and tokens of the
// chain, drawn with a fixed seed, and encrypted private-sync calls built with UmbraDB's client.
//
//   node bench/collect.mjs --target http://host:port --out inputs/<name> [--seed 1] [--ranges 150]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { instantiateIpirClient } from "../vendor/umbradb-client/client.js";
import { args, getBytes, getJson, seeded, sha256 } from "./lib.mjs";

const o = args();
const target = String(o.target).replace(/\/$/, "");
const out = String(o.out);
const random = seeded(Number(o.seed ?? 1));
const ranges = Number(o.ranges ?? 150);
const BODIES = 4;
mkdirSync(join(out, "bodies"), { recursive: true });
const pick = (list) => list[Math.floor(random() * list.length)];
const log = (line) => console.log(`collect: ${line}`);

const head = await getJson(`${target}/chain/head`);
const top = Number(head.height);
const spec = await getJson(`${target}/openapi.json`).catch(() => null);
const has = (path) => spec === null || spec.paths[path] !== undefined;
log(`head ${top}`);

// Transactions, contracts (one entry for each action, so a busy contract is drawn more often) and addresses.
const transactions = new Set();
const actions = [];
const addresses = [];
const starts = Array.from({ length: ranges }, () => Math.floor(random() * Math.max(1, top - 40)));
const pages = new Array(ranges);
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < ranges) {
    const i = next++;
    pages[i] = await getJson(`${target}/chain/blocks?from=${starts[i]}&to=${starts[i] + 39}&include=contracts,unshielded&skip=empty`);
  }
}));
for (const page of pages) {
  for (const block of page.blocks) {
    for (const tx of block.transactions ?? []) if (tx.kind === "regular") transactions.add(tx.hash);
    for (const action of block.contracts?.actions ?? []) if (action.address) actions.push(action.address);
    for (const side of ["created", "spent"]) {
      for (const row of block.unshielded?.[side] ?? []) {
        const owner = Object.values(row).find((v) => typeof v === "string" && v.startsWith("mn_addr"));
        if (owner) addresses.push(owner);
      }
    }
  }
}
log(`${transactions.size} transactions, ${actions.length} contract actions, ${addresses.length} address rows`);

const tokens = [];
if (has("/token-metadata/tokens")) {
  let cursor = null;
  do {
    const page = await getJson(`${target}/token-metadata/tokens?limit=100${cursor ? `&cursor=${cursor}` : ""}`);
    for (const t of page.items) tokens.push({ contract: t.contractAddress, domainSep: t.domainSep, kind: t.kind });
    cursor = page.nextCursor ?? null;
  } while (cursor && tokens.length < 1000);
}
log(`${tokens.length} described tokens`);

const heights = Array.from({ length: 5000 }, () => Math.floor(random() * top));
const keep = (list, n) => (list.length <= n ? list : Array.from({ length: n }, () => pick(list)));

// Private-sync calls: a full call and a one-request call for each name, and one answer decoded.
const setupId = (rows) => {
  const text = (s) => Buffer.from(s, "ascii");
  const u64 = (...v) => { const b = Buffer.alloc(8 * v.length); v.forEach((x, i) => b.writeBigUInt64LE(BigInt(x), 8 * i)); return b; };
  return Buffer.from(sha256(Buffer.concat([
    text("ipir-sp/native/v1/setup"), text("/umbradb-without-columns-v1/"), text("reinspiring-native-experimental-v1"),
    u64(2048, 2 ** 54, 2 ** 16, 19, 2, 16, 0), text("/two-mask-one-key-v1/"), text("/rounded-public-masks-v1/"),
    u64(29, rows, 49, 22), Buffer.alloc(64),
  ])), "hex");
};
const calls = {};
const wasm = readFileSync(new URL("../vendor/umbradb-client/ipir-sp-client.wasm", import.meta.url));
for (const [area, names] of [["shielded", ["commitments"]], ["dust", ["paths", "first-coins", "generation-paths"]]]) {
  if (!has(`/${area}/manifest`)) continue;
  const manifest = await getJson(`${target}/${area}/manifest`);
  const ipir = await instantiateIpirClient(wasm);
  for (const name of names) {
    const shape = manifest[name];
    if (!shape) continue;
    if (shape.tables !== 1) { log(`${area}/${name} has ${shape.tables} tables: not covered, left out`); continue; }
    const { rows, cols } = shape;
    const at = `${target}/${area}/${manifest.height}`;
    const genesis = `genesis=${manifest.genesis}`;
    const blocks = [];
    for (let b = 0; b < cols / manifest.profile.ring; b++) blocks.push(Buffer.from(await getBytes(`${at}/masks/${name}/0/${b}?${genesis}`)));
    const masks = Buffer.concat([Buffer.from("RNP3"), setupId(rows), ...blocks.map((b) => b.subarray(0, 7424)), ...blocks.map((b) => b.subarray(7424))]);
    const table = ipir.client({ rows, cols, masks: new Uint8Array(masks) });
    const R = manifest.profile.callRequests;
    const full = [];
    let first = null;
    for (let i = 0; i < BODIES; i++) {
      const requests = [];
      for (let r = 0; r < R; r++) {
        const request = table.request(Math.floor(Math.random() * rows));
        if (first === null) first = request;
        else request.state.free();
        requests.push(Buffer.from(request.bytes));
      }
      const body = Buffer.concat(requests);
      writeFileSync(join(out, "bodies", `${area}-${name}-full-${i}.bin`), body);
      writeFileSync(join(out, "bodies", `${area}-${name}-short-${i}.bin`), requests[0]);
      full.push(sha256(requests[0]));
    }
    const post = (body, query) => getBytes(`${at}/query/${name}?${genesis}${query}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body });
    const answer = await post(Buffer.from(first.bytes), "&counts=1");
    const cells = table.decode(first.state, answer);
    if (cells.length !== cols) throw new Error(`${area}/${name}: decoded ${cells.length} cells, not ${cols}`);
    calls[`${area}-${name}`] = {
      area, name, rows, cols, requestsInFull: R, fullBytes: R * table.requestBytes, shortBytes: table.requestBytes,
      answerBytes: table.responseBytes, firstRequestSha256: full, bodies: BODIES,
    };
    log(`${area}/${name}: ${rows} × ${cols}, one answer decoded`);
    table.free();
  }
}

const inputs = {
  collectedAt: new Date().toISOString(), target, seed: Number(o.seed ?? 1), head: top,
  heights, transactions: keep([...transactions], 5000), contracts: keep(actions, 3000), addresses: keep(addresses, 3000), tokens, calls,
  distinct: { contracts: new Set(actions).size, addresses: new Set(addresses).size },
};
writeFileSync(join(out, "inputs.json"), JSON.stringify(inputs));
log(`written to ${out}: ${inputs.transactions.length} transactions, ${inputs.distinct.contracts} contracts, ${inputs.distinct.addresses} addresses`);
