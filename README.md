# umbradb-benchmarks

How much traffic one UmbraDB server holds, what fills up first, and what that means for the machine to rent.

1. [Run it](#run-it)
2. [What it measures](#what-it-measures)
3. [Results](#results)
4. [Size a deployment](#size-a-deployment)
5. [Repo layout](#repo-layout)
6. [Licence](#licence)

## Run it

Run it on a second machine, wired to the server. It needs Node.js 24 and [k6](https://k6.io).

```sh
./bench.sh --target http://<server>:<port> --host <short name> --host-file hosts/<short name>.json
```

**It pushes the server until it fails.** Do not point it at a server people are using. On a machine shared with other
work, the host file can make it pause for that work.
[docs/hosts.md](docs/hosts.md) has the set-up and the host file.

## What it measures

| Group | What |
|---|---|
| `lookups` | One block, transaction, token, manifest or set of parameters |
| `lists` | Ranges of blocks, contract states and events, an address's outputs, the token list; each also at the server's default length |
| `files` | Private sync's public files, whole and by range, and masks |
| `calls` | Private-sync calls with real encrypted requests, short (1 request) and full (32) |
| `mixes` | Explorer, contract dApp, wallets that sync by address, wallets that sync privately, and all together |
| `followers` | WebSocket connections that follow the chain |

For each it finds the highest rate that holds, and records what the server's machine was doing.
[docs/method.md](docs/method.md) has the rules.

## Results

One machine: Ryzen 7 2700X, 31 GiB, RTX 2060, 1 Gbps, UmbraDB 0.20.0 beta following Preprod. It is shared with other
work, so read these as general numbers.

| Traffic | Holds, requests a second | What fills up first |
|---|---|---|
| Lookups of one thing | 975 to 2,315 | The server's one main thread |
| Contract states, 364 KB each when compressed | 305 | The outgoing side of the network link |
| Private-sync calls, 1 request | 755 to 1,105 | Mostly the main thread |
| Private-sync calls, 32 requests | 40 to 89 | The incoming side of the network link and the main thread |
| A contract dApp | 855 | The outgoing side of the network link and the main thread |
| A block explorer | 950 | The main thread |
| Everything mixed | 1,090 | The main thread and the database sessions |

One million requests of everything mixed send 29 GB and receive 2.6 GB, without headers. The heaviest answer is private
sync's whole shielded file, 2.89 MB.

[REPORT.md](REPORT.md) has every route, with response times, data transferred, memory and disk.

## Size a deployment

```sh
node bench/sizing.mjs --result results/<file>.json --requests-per-day 1000000 --peak 5 --instance-price <a month> --egress-price <a GB>
```

It gives the instances, the traffic in both directions and the monthly cost. [docs/sizing.md](docs/sizing.md) has the rule.

## Repo layout

| Path | What |
|---|---|
| `bench.sh` | The one command |
| `bench/` | Inputs, load, sampler, report and sizing |
| `results/` | One file for each machine and build |
| `vendor/umbradb-client/` | UmbraDB's client, which builds the private-sync requests |

## Licence

Apache-2.0.
