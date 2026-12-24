// What the benchmark asks for: the scenarios (one route each) and the mixes. Used by k6 and by Node.js.
// `area` is the private-sync module whose latest manifest the request is made from. `gzip` asks for a compressed answer.
// `kind` gives the response-time limit (LIMITS) a rate has to keep.
export const LIMITS = { lookup: 250, list: 1000, file: 3000, call: 2000, mix: 1000 };

const get = (path) => ({ path });
const callOf = (area, name, size, back = 0) => ({
  kind: "call", area, call: `${area}-${name}`, size, module: area === "dust" ? "mod-dust" : "mod-shielded",
  request: ({ manifest, calls }) => {
    const c = calls[`${area}-${name}`];
    if (manifest[name].rows !== c.rows || manifest[name].cols !== c.cols) throw new Error(`${area}/${name} changed its shape: collect again`);
    return {
      path: `/${area}/${Math.max(manifest.oldestHeight, manifest.height - back)}/query/${name}?genesis=${manifest.genesis}${size === "short" ? "&counts=1" : ""}`,
      bytes: c.answerBytes * (size === "short" ? 1 : c.requestsInFull),
    };
  },
});

// A list says how long it is, so its figures do not change with the server's default length. The scenarios named `…-default`
// send no length: they show what a client gets that does not ask for one.
export const SCENARIOS = {
  "chain-head": { kind: "lookup", module: "mod-chain", request: () => get("/chain/head") },
  "chain-block": { kind: "lookup", module: "mod-chain", request: ({ D, pick }) => get(`/chain/block?height=${pick(D.heights)}`) },
  "chain-transaction": { kind: "lookup", module: "mod-chain", request: ({ D, pick }) => get(`/chain/transaction?hash=${pick(D.transactions)}`) },
  "chain-parameters": { kind: "lookup", module: "mod-chain", request: () => get("/chain/parameters") },
  "chain-blocks-20": { kind: "list", module: "mod-chain", request: ({ D, pick }) => { const h = pick(D.heights); return get(`/chain/blocks?from=${h}&to=${h + 19}`); } },
  "chain-blocks-range": { kind: "list", module: "mod-chain", request: ({ D, pick }) => { const h = pick(D.heights); return get(`/chain/blocks?from=${h}&to=${h + 999}`); } },
  "chain-blocks-default": { kind: "list", module: "mod-chain", request: ({ D, pick }) => get(`/chain/blocks?from=${pick(D.heights)}`) },
  "contracts-deploy": { kind: "lookup", module: "mod-contracts", request: ({ D, pick }) => get(`/contracts/deploy?address=${pick(D.contracts)}`) },
  "contracts-state": { kind: "list", module: "mod-contracts", gzip: true, request: ({ D, pick }) => get(`/contracts/state?address=${pick(D.contracts)}`) },
  "contracts-states": { kind: "list", module: "mod-contracts", request: ({ D, pick }) => get(`/contracts/states?address=${pick(D.contracts)}&since=0&limit=100`) },
  "contracts-states-default": { kind: "list", module: "mod-contracts", request: ({ D, pick }) => get(`/contracts/states?address=${pick(D.contracts)}&since=0`) },
  "contracts-events": { kind: "list", module: "mod-contracts", request: ({ D, pick }) => get(`/contracts/events?address=${pick(D.contracts)}&limit=100`) },
  "contracts-events-default": { kind: "list", module: "mod-contracts", request: ({ D, pick }) => get(`/contracts/events?address=${pick(D.contracts)}`) },
  "unshielded-outputs": { kind: "list", module: "mod-unshielded", request: ({ D, pick }) => get(`/unshielded/outputs?address=${pick(D.addresses)}&limit=100`) },
  "unshielded-outputs-default": { kind: "list", module: "mod-unshielded", request: ({ D, pick }) => get(`/unshielded/outputs?address=${pick(D.addresses)}`) },
  "unshielded-changes": { kind: "list", module: "mod-unshielded", request: ({ D, pick, top }) => get(`/unshielded/changes?address=${pick(D.addresses)}&since=${top - 14400}&limit=100`) },
  "unshielded-changes-default": { kind: "list", module: "mod-unshielded", request: ({ D, pick, top }) => get(`/unshielded/changes?address=${pick(D.addresses)}&since=${top - 14400}`) },
  "tokens-list": { kind: "list", module: "token-metadata-api", request: () => get("/token-metadata/tokens?limit=100") },
  "tokens-list-default": { kind: "list", module: "token-metadata-api", request: () => get("/token-metadata/tokens") },
  "tokens-one": { kind: "lookup", module: "token-metadata-api", request: ({ D, pick }) => { const t = pick(D.tokens); return get(`/token-metadata/tokens?contract=${t.contract}&domainSep=${t.domainSep}`); } },
  "shielded-manifest": { kind: "lookup", module: "mod-shielded", request: () => get("/shielded/manifest") },
  "shielded-file": { kind: "file", area: "shielded", module: "mod-shielded", request: ({ manifest }) => ({ path: `/shielded/${manifest.height}/file/commitments`, bytes: manifest.commitments.entries * manifest.commitments.fileBytes }) },
  "shielded-file-tail": { kind: "file", area: "shielded", module: "mod-shielded", request: ({ manifest }) => ({ path: `/shielded/${manifest.height}/file/commitments`, headers: { Range: "bytes=-3600" }, bytes: 3600 }) },
  "shielded-masks": { kind: "file", area: "shielded", module: "mod-shielded", request: ({ manifest }) => ({ path: `/shielded/${manifest.height}/masks/commitments/0/0?genesis=${manifest.genesis}`, bytes: 14848 }) },
  "shielded-commitments-short": callOf("shielded", "commitments", "short"),
  "shielded-commitments-full": callOf("shielded", "commitments", "full"),
  "shielded-commitments-short-past": callOf("shielded", "commitments", "short", 3),
  "shielded-commitments-full-past": callOf("shielded", "commitments", "full", 3),
  "dust-first-coins-short": callOf("dust", "first-coins", "short"),
  "dust-generation-paths-short": callOf("dust", "generation-paths", "short"),
  "dust-paths-short": callOf("dust", "paths", "short"),
  "dust-paths-full": callOf("dust", "paths", "full"),
};

// The shares are assumptions: the traffic of a public server is not known yet. Change them here.
export const MIXES = {
  "mix-explorer": { about: "A block explorer", parts: { "chain-head": 10, "chain-blocks-20": 15, "chain-block": 25, "chain-transaction": 25, "tokens-one": 15, "tokens-list": 5, "contracts-events": 5 } },
  "mix-dapp": { about: "A contract dApp", parts: { "contracts-state": 35, "chain-parameters": 15, "chain-transaction": 30, "contracts-events": 10, "chain-head": 10 } },
  "mix-wallet-public": { about: "Wallets that sync by address", parts: { "unshielded-changes": 60, "unshielded-outputs": 5, "chain-transaction": 15, "chain-head": 20 } },
  "mix-wallet-private": { about: "Wallets that follow privately with short calls", parts: { "shielded-manifest": 30, "shielded-file-tail": 25, "shielded-masks": 15, "shielded-commitments-short": 10, "dust-paths-short": 10, "dust-first-coins-short": 5, "dust-generation-paths-short": 5 } },
  "mix-no-states": {
    about: "All together, without contract states",
    parts: {
      "chain-head": 12, "chain-block": 7.5, "chain-transaction": 18.75, "chain-parameters": 3, "chain-blocks-20": 4.5, "tokens-one": 4.5, "tokens-list": 1.5,
      "contracts-events": 3.5, "unshielded-changes": 21, "unshielded-outputs": 1.75, "shielded-manifest": 4.5, "shielded-file-tail": 3.75,
      "shielded-masks": 2.25, "shielded-commitments-short": 1.5, "dust-paths-short": 1.5, "dust-first-coins-short": 0.75, "dust-generation-paths-short": 0.75,
    },
  },
  "mix-all": {
    about: "All together: 30 % explorer, 20 % dApp, 35 % public wallets, 15 % private wallets",
    parts: {
      "chain-head": 12, "chain-block": 7.5, "chain-transaction": 18.75, "chain-parameters": 3, "chain-blocks-20": 4.5, "tokens-one": 4.5, "tokens-list": 1.5,
      "contracts-events": 3.5, "contracts-state": 7, "unshielded-changes": 21, "unshielded-outputs": 1.75, "shielded-manifest": 4.5, "shielded-file-tail": 3.75,
      "shielded-masks": 2.25, "shielded-commitments-short": 1.5, "dust-paths-short": 1.5, "dust-first-coins-short": 0.75, "dust-generation-paths-short": 0.75,
    },
  },
};
