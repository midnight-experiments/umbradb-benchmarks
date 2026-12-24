# Report

Written by `bench/report.mjs` from the newest file of each machine in `results/`. No figure is typed by hand.

- **Capacity**: what many callers at once got, with no limit on the response time.
- **Holds**: the highest fixed rate at which the slowest 1 % of answers stays under the section's limit, checked three times.
- **Full at the limit**: what was used up when many callers asked at once.
- How it is measured, and how precise the figures are: [docs/method.md](docs/method.md).

## Ryzen 7 2700X + RTX 2060, 2026-12-23, 14734767d

AMD Ryzen 7 2700X Eight-Core Processor, 8 cores and 16 threads, 31 GiB, NVIDIA GeForce RTX 2060. UmbraDB 0.10.0 on Preprod, `main` 14734767d, following the chain. Private sync answers with `wgpu`; CUDA fails its probe on this machine. A shared machine: a Midnight node, two db-sync stacks and other containers run beside it. PostgreSQL is on a budget SATA SSD (Kingston A400). The load came over a 1 Gbps link.

### Overview

| Traffic | Holds, per second | Answer | Full at the limit |
| --- | --- | --- | --- |
| A block explorer | **930** | 5 KB | main thread, 10 database sessions |
| A contract dApp | **145** | 421.5 KB | main thread |
| Wallets that sync by address | **1,125** | 3.4 KB | main thread |
| Wallets that follow privately with short calls | **865** | 6.1 KB | main thread |
| All together, without contract states | **1,030** | 4.5 KB | main thread, 10 database sessions |
| All together | **575** | 77.9 KB | main thread |
| One block (`chain-block`) | **1,430** | 383 B | main thread, 10 database sessions |
| One transaction (`chain-transaction`) | **1,205** | 582 B | main thread, 10 database sessions |
| 20 blocks (`chain-blocks-20`) | **665** | 7.4 KB | main thread |
| A contract's state (`contracts-state`) | **78** | 1.16 MB | outgoing network link, main thread |
| An address's recent changes (`unshielded-changes`) | **1,235** | 2.5 KB | main thread, 10 database sessions |
| Private sync: the whole shielded file (`shielded-file`) | **39** | 2.88 MB | outgoing network link |
| Private sync: a shielded call, short (`shielded-commitments-short`) | **840** | 5.7 KB | main thread |
| Private sync: a shielded call, full (`shielded-commitments-full`) | **79** | 182.4 KB | incoming network link, main thread |
| Private sync: a Dust call, short (`dust-paths-short`) | **315** | 11.3 KB | none at its bound |
| Private sync: a Dust call, full (`dust-paths-full`) | **13.5** | 362.6 KB | incoming network link |

### Data transferred

In is what the server receives, out is what it sends, counting only the bodies of requests and answers. Headers and network framing come on top: about 0.7 KB out and 0.3 KB in for each request, and about 5 % of a large body. Providers usually bill outgoing traffic: the last column is the one that costs money. Largest first, in and out together.

| Mix or route | In, per request | Out, per request | In, MB a second at the rate that holds | Out, MB a second at the rate that holds | In, GB per 1 million requests | Out, GB per 1 million requests |
| --- | --- | --- | --- | --- | --- | --- |
| A contract dApp | 0 B | 421.5 KB | 0 | 61.1 | 0 | 421.5 |
| All together | 2.3 KB | 77.9 KB | 1.34 | 44.8 | 2.32 | 77.9 |
| Wallets that follow privately with short calls | 17.3 KB | 6.1 KB | 14.9 | 5.25 | 17.3 | 6.07 |
| All together, without contract states | 3 KB | 4.5 KB | 3.08 | 4.63 | 3 | 4.5 |
| A block explorer | 0 B | 5 KB | 0 | 4.62 | 0 | 4.97 |
| Wallets that sync by address | 0 B | 3.4 KB | 0 | 3.79 | 0 | 3.37 |
| `dust-paths-full` | 2.89 MB | 362.6 KB | 39.1 | 4.9 | 2,892.9 | 362.6 |
| `shielded-file` | 0 B | 2.88 MB | 0 | 112.2 | 0 | 2,878 |
| `shielded-commitments-full` | 1.29 MB | 182.4 KB | 101.7 | 14.4 | 1,287.3 | 182.4 |
| `shielded-commitments-full-past` | 1.29 MB | 182.4 KB | 65.7 | 9.3 | 1,287.3 | 182.4 |
| `contracts-state` | 0 B | 1.16 MB | 0 | 90.5 | 0 | 1,160.3 |
| `chain-blocks-range` | 0 B | 353.8 KB | 0 | 12 | 0 | 353.8 |
| `dust-paths-short` | 90.4 KB | 11.3 KB | 28.5 | 3.57 | 90.4 | 11.3 |
| `dust-generation-paths-short` | 40.2 KB | 11.3 KB | 23.5 | 6.63 | 40.2 | 11.3 |
| `shielded-commitments-short` | 40.2 KB | 5.7 KB | 33.8 | 4.79 | 40.2 | 5.7 |
| `shielded-commitments-short-past` | 40.2 KB | 5.7 KB | 20.7 | 2.94 | 40.2 | 5.7 |
| `dust-first-coins-short` | 40.2 KB | 5.7 KB | 33.8 | 4.79 | 40.2 | 5.7 |
| `contracts-events` | 0 B | 33.3 KB | 0 | 19.5 | 0 | 33.3 |
| `tokens-list` | 0 B | 32.5 KB | 0 | 8.62 | 0 | 32.5 |
| `unshielded-outputs` | 0 B | 29.9 KB | 0 | 11.5 | 0 | 29.9 |
| `contracts-states` | 0 B | 17.6 KB | 0 | 14.2 | 0 | 17.6 |
| `shielded-masks` | 0 B | 14.8 KB | 0 | 21.2 | 0 | 14.8 |
| `chain-blocks-20` | 0 B | 7.4 KB | 0 | 4.89 | 0 | 7.36 |
| `shielded-file-tail` | 0 B | 3.6 KB | 0 | 5.65 | 0 | 3.6 |
| `unshielded-changes` | 0 B | 2.5 KB | 0 | 3.03 | 0 | 2.45 |
| `chain-parameters` | 0 B | 1.9 KB | 0 | 4.35 | 0 | 1.94 |
| `tokens-one` | 0 B | 1.9 KB | 0 | 2.09 | 0 | 1.86 |
| `shielded-manifest` | 0 B | 1.1 KB | 0 | 2.3 | 0 | 1.12 |
| `chain-transaction` | 0 B | 582 B | 0 | 0.7 | 0 | 0.58 |
| `chain-block` | 0 B | 383 B | 0 | 0.55 | 0 | 0.38 |
| `contracts-deploy` | 0 B | 269 B | 0 | 0.5 | 0 | 0.27 |
| `chain-head` | 0 B | 157 B | 0 | 0.31 | 0 | 0.16 |

Private-sync calls send more to the server than they get back. These fill the incoming side of the link first: `dust-paths-full` with 2.89 MB in and 362.6 KB out, `shielded-commitments-full` with 1.29 MB in and 182.4 KB out.

### Lookups

A rate holds while the slowest 1 % of answers stays under 250 ms.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-head` | 157 B | 1.6 ms | 1,958 | **1,980** | 113 ms | main thread | 1.05 s |
| `chain-block` | 383 B | 2.9 ms | 1,414 | **1,430** | 91 ms | main thread, 10 database sessions | 1.03 s |
| `chain-transaction` | 582 B | 3.1 ms | 1,190 | **1,205** | 125 ms | main thread, 10 database sessions | 976 ms |
| `chain-parameters` | 1.9 KB | 1.8 ms | 2,337 | **2,240** | 112 ms | main thread | 1.1 s |
| `contracts-deploy` | 269 B | 2.2 ms | 1,946 | **1,860** | 45 ms | main thread | 1.05 s |
| `tokens-one` | 1.9 KB | 3 ms | 1,113 | **1,125** | 103 ms | main thread | 897 ms |
| `shielded-manifest` | 1.1 KB | 1.9 ms | 2,534 | **2,050** | 132 ms | main thread | 1.01 s |

### Lists and states

A rate holds while the slowest 1 % of answers stays under 1 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-blocks-20` | 7.4 KB | 4.4 ms | 655 | **665** | 271 ms | main thread | 931 ms |
| `chain-blocks-range` | 353.8 KB | 44 ms | 46 | **34** | 385 ms | main thread, 10 database sessions | 1.54 s |
| `contracts-state` | 1.16 MB | 17 ms | 104 | **78** | 383 ms | outgoing network link, main thread | 759 ms |
| `contracts-states` | 17.6 KB | 4 ms | 796 | **805** | 145 ms | main thread | 961 ms |
| `contracts-events` | 33.3 KB | 2.4 ms | 576 | **585** | 197 ms | main thread | 1.02 s |
| `unshielded-outputs` | 29.9 KB | 8.4 ms | 380 | **385** | 165 ms | main thread | 889 ms |
| `unshielded-changes` | 2.5 KB | 2.7 ms | 1,218 | **1,235** | 297 ms | main thread, 10 database sessions | 1.08 s |
| `tokens-list` | 32.5 KB | 6.5 ms | 325 | **265** | 22 ms | main thread | 883 ms |

### Files

A rate holds while the slowest 1 % of answers stays under 3 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-file` | 2.88 MB | 30 ms | 40 | **39** | 254 ms | outgoing network link | 1.28 s |
| `shielded-file-tail` | 3.6 KB | 1.8 ms | 1,935 | **1,570** | 101 ms | main thread | 219 ms |
| `shielded-masks` | 14.8 KB | 2 ms | 1,979 | **1,425** | 145 ms | main thread | 197 ms |

### Private-sync calls

A rate holds while the slowest 1 % of answers stays under 2 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-commitments-short` | 5.7 KB | 6 ms | 1,340 | **840** | 171 ms | main thread | 1.03 s |
| `shielded-commitments-full` | 182.4 KB | 23 ms | 83 | **79** | 393 ms | incoming network link, main thread | 1.03 s |
| `shielded-commitments-short-past` | 5.7 KB | 4.7 ms | 508 | **515** | 190 ms | processor (10 of 16 threads), 10 database sessions | 834 ms |
| `shielded-commitments-full-past` | 182.4 KB | 36 ms | 53 | **51** | 1.41 s | processor (14 of 16 threads), 10 database sessions | 901 ms |
| `dust-first-coins-short` | 5.7 KB | 6 ms | 1,259 | **840** | 208 ms | main thread | 669 ms |
| `dust-generation-paths-short` | 11.3 KB | 4.2 ms | 1,208 | **585** | 174 ms | main thread, 10 database sessions | 1.13 s |
| `dust-paths-short` | 11.3 KB | 5.5 ms | 821 | **315** | 77 ms | none at its bound | 1.37 s |
| `dust-paths-full` | 362.6 KB | 59 ms | 31 | **13.5** | 783 ms | incoming network link | 465 ms |

### Mixed traffic

A rate holds while the slowest 1 % of answers stays under 1 s.

| Mix | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A block explorer | 5 KB | 3.1 ms | 917 | **930** | 135 ms | main thread, 10 database sessions | 852 ms |
| A contract dApp | 421.5 KB | 3 ms | 217 | **145** | 159 ms | main thread | 628 ms |
| Wallets that sync by address | 3.4 KB | 2.5 ms | 1,111 | **1,125** | 127 ms | main thread | 1.01 s |
| Wallets that follow privately with short calls | 6.1 KB | 2.3 ms | 1,609 | **865** | 57 ms | main thread | 227 ms |
| All together, without contract states | 4.5 KB | 2.6 ms | 1,014 | **1,030** | 104 ms | main thread, 10 database sessions | 355 ms |
| All together: 30 % explorer, 20 % dApp, 35 % public wallets, 15 % private wallets | 77.9 KB | 2.9 ms | 701 | **575** | 141 ms | main thread | 595 ms |

### Footprint

| What | Figure |
| --- | --- |
| Database | 18.7 GB |
| The server's own files | 309 MB |
| Server process, memory in use | 2.9 GiB |
| Server process, most memory since its start | 3.3 GiB |
| Written to disk by the server process | 178 GB a day (8.2 GB in 1.1 hours) |

### WebSocket followers

Connections that follow the heights. The delay is from the first follower that hears of a block to each other one.

The data is the content of the messages, without headers, for an assumed 6 seconds a block.

| Followers | Refused or lost | Delay, p50 | Delay, p99 | `/chain/head` meanwhile, p50 | Out, per follower a day |
| --- | --- | --- | --- | --- | --- |
| 100 | 0 | 2 ms | 5 ms | 4 ms | 1.81 MB |
| 500 | 0 | 6 ms | 14 ms | 4 ms | 1.81 MB |
| 2,000 | 0 | 19 ms | 42 ms | 4 ms | 1.81 MB |
