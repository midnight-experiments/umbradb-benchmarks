# Report

Written by `bench/report.mjs` from the files in `results/`. No figure is typed by hand.

- **Capacity**: what many callers at once got, with no limit on the response time.
- **Holds**: the highest fixed rate at which the slowest 1 % of answers stays under the section's limit, three runs.
- How it is measured: [docs/method.md](docs/method.md).

## Ryzen 7 2700X + RTX 2060: what changed

Before: d5ff935b2 with pull requests 210 and 211. After: 14734767d.

"Same" means within the difference two runs of unchanged routes show: 10 % for the capacity, 25 % for the rate that holds.

| Route or mix | Holds, before | after | Change | Capacity, before | after | Change | `/chain/head` meanwhile, p50, before | after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-head` | 2,070 | 1,980 | same | 2,044 | 1,958 | same | 32 ms | 33 ms |
| `chain-block` | 1,390 | 1,430 | same | 1,372 | 1,414 | same | 43 ms | 42 ms |
| `chain-transaction` | 1,155 | 1,205 | same | 1,139 | 1,190 | same | 51 ms | 51 ms |
| `chain-parameters` | 1,980 | 2,240 | same | 2,302 | 2,337 | same | 28 ms | 28 ms |
| `contracts-deploy` | 1,940 | 1,860 | same | 1,919 | 1,946 | same | 32 ms | 33 ms |
| `tokens-one` | 1,050 | 1,125 | same | 1,094 | 1,113 | same | 55 ms | 56 ms |
| `shielded-manifest` | 2,580 | 2,050 | same | 2,547 | 2,534 | same | 25 ms | 26 ms |
| `chain-blocks-20` | 530 | 665 | **1.25 ×** | 644 | 655 | same | 92 ms | 89 ms |
| `contracts-state` | 7.5 | 78 | **10.4 ×** | 21.5 | 104 | **4.8 ×** | 5.32 s | 232 ms |
| `contracts-states` | 785 | 805 | same | 772 | 796 | same | 82 ms | 80 ms |
| `contracts-events` | 550 | 585 | same | 572 | 576 | same | 110 ms | 110 ms |
| `unshielded-outputs` | 380 | 385 | same | 375 | 380 | same | 162 ms | 161 ms |
| `unshielded-changes` | 1,240 | 1,235 | same | 1,224 | 1,218 | same | 50 ms | 50 ms |
| `tokens-list` | 310 | 265 | same | 323 | 325 | same | 190 ms | 188 ms |
| `chain-blocks-range` | 32 | 34 | same | 43.7 | 45.8 | same | 1.68 s | 1.57 s |
| `shielded-file` | 39 | 39 | same | 40 | 40 | same | 5.5 ms | 5.3 ms |
| `shielded-file-tail` | 1,865 | 1,570 | same | 2,168 | 1,935 | **0.89 ×** | 11 ms | 12 ms |
| `shielded-masks` | 2,345 | 1,425 | **0.61 ×** | 2,315 | 1,979 | **0.85 ×** | 11 ms | 13 ms |
| `shielded-commitments-short` | 845 | 840 | same | 1,298 | 1,340 | same | 13 ms | 14 ms |
| `shielded-commitments-full` | 35 | 79 | **2.26 ×** | 75.2 | 82.7 | same | 14 ms | 11 ms |
| `shielded-commitments-short-past` | 505 | 515 | same | 450 | 508 | **1.13 ×** | 30 ms | 40 ms |
| `shielded-commitments-full-past` | 13.5 | 51 | **3.8 ×** | 20 | 53.2 | **2.66 ×** | 859 ms | 165 ms |
| `dust-first-coins-short` | 1,000 | 840 | same | 1,306 | 1,259 | same | 14 ms | 14 ms |
| `dust-generation-paths-short` | 355 | 585 | **1.65 ×** | 710 | 1,208 | **1.70 ×** | 29 ms | 14 ms |
| `dust-paths-short` | 385 | 315 | same | 816 | 821 | same | 19 ms | 18 ms |
| `dust-paths-full` | 7.5 | 13.5 | **1.80 ×** | 16.5 | 30.8 | **1.87 ×** | 278 ms | 24 ms |
| A block explorer | 895 | 930 | same | 882 | 917 | same | 70 ms | 65 ms |
| A contract dApp | 27 | 145 | **5.4 ×** | 43.5 | 217 | **5.0 ×** | 1.83 s | 276 ms |
| Wallets that sync by address | 1,155 | 1,125 | same | 1,141 | 1,111 | same | 52 ms | 53 ms |
| Wallets that follow privately with short calls | 1,220 | 865 | **0.71 ×** | 1,839 | 1,609 | **0.87 ×** | 31 ms | 36 ms |
| All together, without contract states | 1,020 | 1,030 | same | 1,134 | 1,014 | **0.89 ×** | 54 ms | 57 ms |
| All together | 79 | 575 | **7.3 ×** | 172 | 701 | **4.1 ×** | 362 ms | 89 ms |

Many callers again, three times right after that run: `chain-head` 2,018, 2,036, 2,052; `shielded-manifest` 2,521, 2,417, 2,477; `shielded-file-tail` 1,957, 1,944, 1,957; `shielded-masks` 2,005, 1,922, 2,028.

## Ryzen 7 2700X + RTX 2060, 2026-12-23, 14734767d

AMD Ryzen 7 2700X Eight-Core Processor, 8 cores and 16 threads, 31 GiB, NVIDIA GeForce RTX 2060. UmbraDB 0.10.0 on Preprod, `main` 14734767d (pull requests 210 to 216 merged), following the chain. Private sync answers with `wgpu`; CUDA fails its probe on this machine. A shared machine: a Midnight node, two db-sync stacks and other containers run beside it. PostgreSQL is on a budget SATA SSD (Kingston A400). The load came over a 1 Gbps link.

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
| `contracts-state` | 1.16 MB | 17 ms | 104 | **78** | 383 ms | network link, main thread | 759 ms |
| `contracts-states` | 17.6 KB | 4 ms | 796 | **805** | 145 ms | main thread | 961 ms |
| `contracts-events` | 33.3 KB | 2.4 ms | 576 | **585** | 197 ms | main thread | 1.02 s |
| `unshielded-outputs` | 29.9 KB | 8.4 ms | 380 | **385** | 165 ms | main thread | 889 ms |
| `unshielded-changes` | 2.5 KB | 2.7 ms | 1,218 | **1,235** | 297 ms | main thread, 10 database sessions | 1.08 s |
| `tokens-list` | 32.5 KB | 6.5 ms | 325 | **265** | 22 ms | main thread | 883 ms |

### Files

A rate holds while the slowest 1 % of answers stays under 3 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-file` | 2.88 MB | 30 ms | 40 | **39** | 254 ms | network link | 1.28 s |
| `shielded-file-tail` | 3.6 KB | 1.8 ms | 1,935 | **1,570** | 101 ms | main thread | 219 ms |
| `shielded-masks` | 14.8 KB | 2 ms | 1,979 | **1,425** | 145 ms | main thread | 197 ms |

### Private-sync calls

A rate holds while the slowest 1 % of answers stays under 2 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-commitments-short` | 5.7 KB | 6 ms | 1,340 | **840** | 171 ms | main thread | 1.03 s |
| `shielded-commitments-full` | 182.4 KB | 23 ms | 83 | **79** | 393 ms | network link, main thread | 1.03 s |
| `shielded-commitments-short-past` | 5.7 KB | 4.7 ms | 508 | **515** | 190 ms | processor (10 of 16 threads), 10 database sessions | 834 ms |
| `shielded-commitments-full-past` | 182.4 KB | 36 ms | 53 | **51** | 1.41 s | processor (14 of 16 threads), 10 database sessions | 901 ms |
| `dust-first-coins-short` | 5.7 KB | 6 ms | 1,259 | **840** | 208 ms | main thread | 669 ms |
| `dust-generation-paths-short` | 11.3 KB | 4.2 ms | 1,208 | **585** | 174 ms | main thread, 10 database sessions | 1.13 s |
| `dust-paths-short` | 11.3 KB | 5.5 ms | 821 | **315** | 77 ms | none at its bound | 1.37 s |
| `dust-paths-full` | 362.6 KB | 59 ms | 31 | **13.5** | 783 ms | network link | 465 ms |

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

| Followers | Refused or lost | Delay, p50 | Delay, p99 | `/chain/head` meanwhile, p50 |
| --- | --- | --- | --- | --- |
| 100 | 0 | 2 ms | 5 ms | 4 ms |
| 500 | 0 | 6 ms | 14 ms | 4 ms |
| 2,000 | 0 | 19 ms | 42 ms | 4 ms |

## Ryzen 7 2700X + RTX 2060, 2026-12-23, d5ff935b2 with pull requests 210 and 211

AMD Ryzen 7 2700X Eight-Core Processor, 8 cores and 16 threads, 31 GiB, NVIDIA GeForce RTX 2060. UmbraDB 0.10.0 on Preprod, `main` d5ff935b2 with pull requests 211 and 210 (not 212), following the chain. Private sync answers with `wgpu`; CUDA fails its probe on this machine. A shared machine: a Midnight node, two db-sync stacks and other containers run beside it. PostgreSQL is on a budget SATA SSD (Kingston A400). The load came over a 1 Gbps link.

### Lookups

A rate holds while the slowest 1 % of answers stays under 250 ms.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-head` | 157 B | 2 ms | 2,044 | **2,070** | 115 ms | main thread | 937 ms |
| `chain-block` | 381 B | 3.8 ms | 1,372 | **1,390** | 72 ms | main thread | 887 ms |
| `chain-transaction` | 582 B | 3.6 ms | 1,139 | **1,155** | 62 ms | main thread | 810 ms |
| `chain-parameters` | 1.9 KB | 2 ms | 2,302 | **1,980** | 20 ms | main thread | 1.08 s |
| `contracts-deploy` | 269 B | 2.3 ms | 1,919 | **1,940** | 111 ms | main thread, 10 database sessions | 1.08 s |
| `tokens-one` | 1.9 KB | 3.3 ms | 1,094 | **1,050** | 30 ms | main thread | 791 ms |
| `shielded-manifest` | 1.1 KB | 1.8 ms | 2,547 | **2,580** | 216 ms | main thread | 921 ms |

### Lists and states

A rate holds while the slowest 1 % of answers stays under 1 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `chain-blocks-20` | 7.4 KB | 6.4 ms | 644 | **530** | 26 ms | main thread | 900 ms |
| `chain-blocks-range` | 377.9 KB | 39 ms | 44 | **32** | 236 ms | main thread | 1.32 s |
| `contracts-state` | 1.35 MB | 8.6 ms | 22 | **7.5** | 586 ms | one worker thread (it rebuilds states one after another), then the 10 database sessions | 1.62 s |
| `contracts-states` | 17.5 KB | 4.4 ms | 772 | **785** | 201 ms | main thread, 10 database sessions | 826 ms |
| `contracts-events` | 32.5 KB | 2.6 ms | 572 | **550** | 164 ms | main thread | 730 ms |
| `unshielded-outputs` | 30.1 KB | 12 ms | 375 | **380** | 277 ms | main thread, 10 database sessions | 1.04 s |
| `unshielded-changes` | 2.3 KB | 3 ms | 1,224 | **1,240** | 111 ms | main thread | 905 ms |
| `tokens-list` | 32.5 KB | 7.2 ms | 323 | **310** | 92 ms | main thread | 952 ms |

### Files

A rate holds while the slowest 1 % of answers stays under 3 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-file` | 2.87 MB | 30 ms | 40 | **39** | 242 ms | network link | 1.27 s |
| `shielded-file-tail` | 3.6 KB | 2.1 ms | 2,168 | **1,865** | 20 ms | main thread | 181 ms |
| `shielded-masks` | 14.8 KB | 2.3 ms | 2,315 | **2,345** | 204 ms | main thread | 171 ms |

### Private-sync calls

A rate holds while the slowest 1 % of answers stays under 2 s.

| Route | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shielded-commitments-short` | 5.7 KB | 6.3 ms | 1,298 | **845** | 193 ms | main thread | 828 ms |
| `shielded-commitments-full` | 182.4 KB | 23 ms | 75 | **35** | 584 ms | network link, main thread | 743 ms |
| `shielded-commitments-short-past` | 5.7 KB | 4.6 ms | 450 | **505** | 221 ms | processor (10 of 16 threads), 10 database sessions | 859 ms |
| `shielded-commitments-full-past` | 182.4 KB | 78 ms | 20 | **13.5** | 231 ms | processor (12 of 16 threads), 10 database sessions | 1.25 s |
| `dust-first-coins-short` | 5.7 KB | 3.9 ms | 1,306 | **1,000** | 197 ms | main thread, 10 database sessions | 1.25 s |
| `dust-generation-paths-short` | 11.3 KB | 4.3 ms | 710 | **355** | 65 ms | none at its bound | 92 ms |
| `dust-paths-short` | 11.3 KB | 5.2 ms | 816 | **385** | 188 ms | 10 database sessions | 1.42 s |
| `dust-paths-full` | 362.6 KB | 54 ms | 17 | **7.5** | 1.34 s | processor (12 of 16 threads), 10 database sessions | 966 ms |

### Mixed traffic

A rate holds while the slowest 1 % of answers stays under 1 s.

| Mix | Answer | One caller, p50 | Capacity, per second | Holds, per second | p99 there | Full at the limit | At 1.5 × the capacity, p50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A block explorer | 5 KB | 3.4 ms | 882 | **895** | 181 ms | main thread, 10 database sessions | 920 ms |
| A contract dApp | 457.8 KB | 4.3 ms | 44 | **27** | 827 ms | 10 database sessions | 1.31 s |
| Wallets that sync by address | 2.9 KB | 3.1 ms | 1,141 | **1,155** | 194 ms | main thread | 970 ms |
| Wallets that follow privately with short calls | 6.1 KB | 2.5 ms | 1,839 | **1,220** | 121 ms | main thread | 213 ms |
| All together, without contract states | 4.5 KB | 3.1 ms | 1,134 | **1,020** | 76 ms | main thread | 377 ms |
| All together: 30 % explorer, 20 % dApp, 35 % public wallets, 15 % private wallets | 96.5 KB | 2.9 ms | 172 | **79** | 467 ms | 10 database sessions | 1.24 s |

### Footprint

| What | Figure |
| --- | --- |
| Database | 18.7 GB |
| The server's own files | 175 MB |
| Server process, memory in use | 2.8 GiB |
| Server process, most memory since its start | 4.0 GiB |
| Written to disk by the server process | 281 GB a day (37.6 GB in 3.2 hours) |

### WebSocket followers

Connections that follow the heights. The delay is from the first follower that hears of a block to each other one.

| Followers | Refused or lost | Delay, p50 | Delay, p99 | `/chain/head` meanwhile, p50 |
| --- | --- | --- | --- | --- |
| 100 | 0 | 3 ms | 8 ms | 4 ms |
| 500 | 0 | 8 ms | 15 ms | 4 ms |
| 2,000 | 0 | 22 ms | 53 ms | 4 ms |
