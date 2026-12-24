# Report

Written by `bench/report.mjs` from the newest file of each machine in `results/`. No figure is typed by hand.

- **Capacity**: what many callers at once got, with no limit on the response time.
- **Holds**: the highest fixed rate at which the slowest 1 % of answers stays under the section's limit, checked three times.
- **Full at the limit**: what was used up when many callers asked at once.
- How it is measured, and how precise the figures are: [docs/method.md](docs/method.md).

## Ryzen 7 2700X + RTX 2060, 2026-12-24, UmbraDB 0.20.0 beta

AMD Ryzen 7 2700X Eight-Core Processor, 8 cores and 16 threads, 31 GiB, NVIDIA GeForce RTX 2060. UmbraDB 0.20.0 beta on Preprod, the code of `main` `0b16efebb`, following the chain. Private sync answers with `wgpu`; CUDA fails its probe on this machine. A shared machine: a Midnight node, two db-sync stacks and other containers run beside it. PostgreSQL is on a budget SATA SSD (Kingston A400). The load came over a 1 Gbps link.

### Overview

| Traffic | Holds, per second | Answer | Full at the limit |
| --- | --- | --- | --- |
| A block explorer | **950** | 4.8 KB | main thread |
| A contract dApp | **855** | 130.1 KB | outgoing network link, main thread |
| Wallets that sync by address | **1,065** | 4.3 KB | main thread |
| Wallets that follow privately with short calls | **1,390** | 6.1 KB | main thread |
| All together, without contract states | **920** | 4.8 KB | main thread |
| All together | **1,090** | 28.6 KB | main thread, 10 database sessions |
| One block (`chain-block`) | **1,415** | 382 B | main thread |
| One transaction (`chain-transaction`) | **975** | 582 B | main thread |
| 20 blocks (`chain-blocks-20`) | **730** | 7.3 KB | main thread |
| A contract's state (`contracts-state`) | **305** | 364.1 KB | outgoing network link |
| An address's recent changes (`unshielded-changes`) | **990** | 4.5 KB | main thread |
| Private sync: the whole shielded file (`shielded-file`) | **41** | 2.89 MB | outgoing network link |
| Private sync: a shielded call, short (`shielded-commitments-short`) | **1,000** | 5.7 KB | main thread |
| Private sync: a shielded call, full (`shielded-commitments-full`) | **89** | 182.4 KB | incoming network link, main thread |
| Private sync: a Dust call, short (`dust-paths-short`) | **755** | 11.3 KB | none at its bound |
| Private sync: a Dust call, full (`dust-paths-full`) | **40** | 362.6 KB | incoming network link, main thread |

### Data transferred

In is what the server receives, out is what it sends, counting only the bodies of requests and answers. Headers and network framing come on top: about 0.7 KB out and 0.3 KB in for each request, and about 5 % of a large body. Providers usually bill outgoing traffic: the last column is the one that costs money. Largest first, in and out together.

| Mix or route | In, per request | Out, per request | In, MB a second at the rate that holds | Out, MB a second at the rate that holds | In, GB per 1 million requests | Out, GB per 1 million requests |
| --- | --- | --- | --- | --- | --- | --- |
| A contract dApp | 0 B | 130.1 KB | 0 | 111.2 | 0 | 130.1 |
| All together | 2.6 KB | 28.6 KB | 2.8 | 31.1 | 2.57 | 28.6 |
| Wallets that follow privately with short calls | 17.5 KB | 6.1 KB | 24.3 | 8.46 | 17.5 | 6.09 |
| All together, without contract states | 2.7 KB | 4.8 KB | 2.53 | 4.46 | 2.75 | 4.84 |
| A block explorer | 0 B | 4.8 KB | 0 | 4.56 | 0 | 4.8 |
| Wallets that sync by address | 0 B | 4.3 KB | 0 | 4.59 | 0 | 4.31 |
| `dust-paths-full` | 2.89 MB | 362.6 KB | 115.7 | 14.5 | 2,892.9 | 362.6 |
| `shielded-file` | 0 B | 2.89 MB | 0 | 118.6 | 0 | 2,892.8 |
| `shielded-commitments-full` | 1.29 MB | 182.4 KB | 114.6 | 16.2 | 1,287.3 | 182.4 |
| `shielded-commitments-full-past` | 1.29 MB | 182.4 KB | 114.6 | 16.2 | 1,287.3 | 182.4 |
| `contracts-state` | 0 B | 364.1 KB | 0 | 111 | 0 | 364.1 |
| `chain-blocks-range` | 0 B | 360.4 KB | 0 | 25.6 | 0 | 360.4 |
| `dust-paths-short` | 90.4 KB | 11.3 KB | 68.3 | 8.56 | 90.4 | 11.3 |
| `dust-generation-paths-short` | 40.2 KB | 11.3 KB | 35.4 | 9.97 | 40.2 | 11.3 |
| `shielded-commitments-short` | 40.2 KB | 5.7 KB | 40.2 | 5.7 | 40.2 | 5.7 |
| `shielded-commitments-short-past` | 40.2 KB | 5.7 KB | 44.5 | 6.3 | 40.2 | 5.7 |
| `dust-first-coins-short` | 40.2 KB | 5.7 KB | 32.2 | 4.56 | 40.2 | 5.7 |
| `contracts-events` | 0 B | 33 KB | 0 | 23.6 | 0 | 33 |
| `tokens-list` | 0 B | 32.5 KB | 0 | 11.2 | 0 | 32.5 |
| `unshielded-outputs` | 0 B | 29.9 KB | 0 | 13.3 | 0 | 29.9 |
| `contracts-states` | 0 B | 17.7 KB | 0 | 15.3 | 0 | 17.7 |
| `shielded-masks` | 0 B | 14.8 KB | 0 | 23.2 | 0 | 14.8 |
| `tokens-list-default` | 0 B | 11.3 KB | 0 | 6.75 | 0 | 11.3 |
| `chain-blocks-20` | 0 B | 7.3 KB | 0 | 5.33 | 0 | 7.3 |
| `unshielded-changes` | 0 B | 4.5 KB | 0 | 4.5 | 0 | 4.54 |
| `chain-blocks-default` | 0 B | 3.7 KB | 0 | 3.07 | 0 | 3.72 |
| `unshielded-outputs-default` | 0 B | 3.6 KB | 0 | 3.31 | 0 | 3.6 |
| `shielded-file-tail` | 0 B | 3.6 KB | 0 | 6.71 | 0 | 3.6 |
| `contracts-events-default` | 0 B | 3.5 KB | 0 | 4.45 | 0 | 3.46 |
| `contracts-states-default` | 0 B | 2.1 KB | 0 | 3.56 | 0 | 2.06 |
| `chain-parameters` | 0 B | 1.9 KB | 0 | 4.38 | 0 | 1.94 |
| `tokens-one` | 0 B | 1.9 KB | 0 | 2.15 | 0 | 1.88 |
| `shielded-manifest` | 0 B | 1.1 KB | 0 | 2.6 | 0 | 1.12 |
| `unshielded-changes-default` | 0 B | 666 B | 0 | 0.85 | 0 | 0.67 |
| `chain-transaction` | 0 B | 582 B | 0 | 0.57 | 0 | 0.58 |
| `chain-block` | 0 B | 382 B | 0 | 0.54 | 0 | 0.38 |
| `contracts-deploy` | 0 B | 269 B | 0 | 0.5 | 0 | 0.27 |
| `chain-head` | 0 B | 157 B | 0 | 0.29 | 0 | 0.16 |

Private-sync calls send more to the server than they get back. These fill the incoming side of the link first: `dust-paths-full` with 2.89 MB in and 362.6 KB out, `shielded-commitments-full` with 1.29 MB in and 182.4 KB out, `shielded-commitments-full-past` with 1.29 MB in and 182.4 KB out.

### Lookups

A rate holds while the slowest 1 % of answers stays under 250 ms.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-head` | 157 B | 1.9 ms | 2,040 | **1,835** | 40 ms | main thread, 10 database sessions | 1.28 s, 0.1 % failed |
| `chain-block` | 382 B | 2.4 ms | 1,396 | **1,415** | 153 ms | main thread | 1.56 s |
| `chain-transaction` | 582 B | 3.2 ms | 1,205 | **975** | 24 ms | main thread | 1.59 s |
| `chain-parameters` | 1.9 KB | 1.6 ms | 2,357 | **2,255** | 163 ms | main thread | 1.21 s |
| `contracts-deploy` | 269 B | 1.8 ms | 1,952 | **1,865** | 73 ms | main thread | 1.35 s |
| `tokens-one` | 1.9 KB | 2.7 ms | 1,193 | **1,145** | 95 ms | main thread | 1.67 s |
| `shielded-manifest` | 1.1 KB | 1.5 ms | 2,416 | **2,315** | 117 ms | main thread | 1.14 s |

### Lists and states

A rate holds while the slowest 1 % of answers stays under 1 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-blocks-20` | 7.3 KB | 3.8 ms | 811 | **730** | 53 ms | main thread | 1.51 s |
| `chain-blocks-range` | 360.4 KB | 28 ms | 73 | **71** | 998 ms | main thread | 1.9 s |
| `chain-blocks-default` | 3.7 KB | 4.2 ms | 917 | **825** | 36 ms | main thread | 1.45 s |
| `contracts-state` | 364.1 KB | 3.4 ms | 318 | **305** | 510 ms | outgoing network link | 924 ms |
| `contracts-states` | 17.7 KB | 3.1 ms | 960 | **865** | 95 ms | main thread | 1.62 s |
| `contracts-states-default` | 2.1 KB | 2.2 ms | 1,704 | **1,730** | 534 ms | main thread | 1.56 s |
| `contracts-events` | 33 KB | 2.3 ms | 703 | **715** | 229 ms | main thread | 1.43 s |
| `contracts-events-default` | 3.5 KB | 2.4 ms | 1,427 | **1,285** | 28 ms | main thread | 1.45 s |
| `unshielded-outputs` | 29.9 KB | 6.1 ms | 440 | **445** | 612 ms | main thread, 10 database sessions | 1.49 s |
| `unshielded-outputs-default` | 3.6 KB | 3.3 ms | 1,022 | **920** | 77 ms | main thread | 1.59 s |
| `unshielded-changes` | 4.5 KB | 2.2 ms | 1,099 | **990** | 42 ms | main thread | 1.47 s |
| `unshielded-changes-default` | 666 B | 2.5 ms | 1,423 | **1,280** | 38 ms | main thread | 1.57 s |
| `tokens-list` | 32.5 KB | 5.6 ms | 383 | **345** | 52 ms | main thread, 10 database sessions | 1.33 s |
| `tokens-list-default` | 11.3 KB | 3.7 ms | 659 | **595** | 43 ms | main thread | 1.46 s |

### Files

A rate holds while the slowest 1 % of answers stays under 3 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-file` | 2.89 MB | 30 ms | 40 | **41** | 1.07 s | outgoing network link | 2.13 s |
| `shielded-file-tail` | 3.6 KB | 2.1 ms | 1,836 | **1,865** | 148 ms | main thread | 208 ms |
| `shielded-masks` | 14.8 KB | 2.1 ms | 1,920 | **1,560** | 50 ms | main thread | 205 ms |

### Private-sync calls

A rate holds while the slowest 1 % of answers stays under 2 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-commitments-short` | 5.7 KB | 6 ms | 1,233 | **1,000** | 97 ms | main thread | 1.39 s, 7.5 % failed |
| `shielded-commitments-full` | 182.4 KB | 23 ms | 92 | **89** | 49 ms | incoming network link, main thread | 2.02 s |
| `shielded-commitments-short-past` | 5.7 KB | 6.3 ms | 1,347 | **1,105** | 101 ms | main thread | 1.51 s, 6.9 % failed |
| `shielded-commitments-full-past` | 182.4 KB | 23 ms | 93 | **89** | 110 ms | incoming network link, main thread | 2.15 s, 1.9 % failed |
| `dust-first-coins-short` | 5.7 KB | 4.9 ms | 1,304 | **800** | 83 ms | main thread | 1.4 s, 8.1 % failed |
| `dust-generation-paths-short` | 11.3 KB | 4.4 ms | 1,184 | **880** | 68 ms | main thread | 1.45 s, 10.7 % failed |
| `dust-paths-short` | 11.3 KB | 6.4 ms | 842 | **755** | 77 ms | none at its bound | 509 ms, 25.8 % failed |
| `dust-paths-full` | 362.6 KB | 62 ms | 36 | **40** | 125 ms | incoming network link, main thread | 1.9 s |

### Mixed traffic

A rate holds while the slowest 1 % of answers stays under 1 s.

| Mix | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A block explorer | 4.8 KB | 3.1 ms | 993 | **950** | 69 ms | main thread | 1.34 s |
| A contract dApp | 130.1 KB | 2.9 ms | 846 | **855** | 879 ms | outgoing network link, main thread | 1.1 s |
| Wallets that sync by address | 4.3 KB | 2.6 ms | 1,109 | **1,065** | 100 ms | main thread | 1.55 s |
| Wallets that follow privately with short calls | 6.1 KB | 2.5 ms | 1,718 | **1,390** | 111 ms | main thread | 226 ms |
| All together, without contract states | 4.8 KB | 2.7 ms | 1,136 | **920** | 23 ms | main thread | 348 ms |
| All together: 30 % explorer, 20 % dApp, 35 % public wallets, 15 % private wallets | 28.6 KB | 2.9 ms | 1,141 | **1,090** | 157 ms | main thread, 10 database sessions | 356 ms |

### Footprint

| What | Figure |
| --- | --- |
| Database | 18.8 GB |
| The server's own files | 7 MB |
| Server process, memory in use | 3.5 GiB |
| Server process, most memory since its start | 3.7 GiB |
| Written to disk by the server process | under 1 GB a day (under 0.1 GB in 2.4 hours) |

### WebSocket followers

Connections that follow the heights. The delay is from the first follower that hears of a block to each other one.

The data is the content of the messages, without headers, for an assumed 6 seconds a block.

| Followers | Refused or lost | Delay, p50 | Delay, p99 | `/chain/head` meanwhile, p50 | Out, per follower a day |
| --- | --- | --- | --- | --- | --- |
| 100 | 0 | 1 ms | 3 ms | 4 ms | 1.81 MB |
| 500 | 0 | 5 ms | 12 ms | 4 ms | 1.81 MB |
| 2,000 | 0 | 16 ms | 39 ms | 4 ms | 1.81 MB |
