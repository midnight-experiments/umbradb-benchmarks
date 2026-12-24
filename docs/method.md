# Method

## One scenario

1. **One caller alone**, 4 s: the response time with no waiting.
2. **Many callers at once**, 6 s: 64 of them, 24 for files and private-sync calls. This gives the capacity.
3. **Fixed rates** around the capacity, 5 s each, until the highest that passes is known to about 12 %.
4. **That rate three times**, 8 s each. It holds if two of the three pass; if not, the rate goes down 20 %.
5. **1.5 times the capacity**, 5 s: how the server behaves when it is asked for too much.

Scenarios run one after another. Two at once would measure each other. Before each step the server has to answer
`/chain/head` in under 100 ms twice and be at most one block behind.

## When a rate passes

- The slowest 1 % of answers (p99) is under the limit: 250 ms for lookups, 1 s for lists and mixes, 2 s for
  private-sync calls, 3 s for files.
- Fewer than 0.1 % of answers are wrong or missing.
- At least 95 % of the rate was reached, and at most 1 % of the requests could not be started.
- The server is never more than 3 blocks behind the chain.

A refused request counts as wrong. The server answers at most 64 private-sync calls at a time by default and refuses more
with `503 server-busy`, so a wallet sends the call again after the seconds in `Retry-After`. Nearly all failed answers in
the report are these.

## What keeps the figures honest

- **Requests arrive at a fixed rate**, also when the server slows down. A fixed number of callers would wait for it
  and hide the delay.
- **A short pause of the server is not a failure.** Callers for one second of requests stand ready, so a shorter pause shows
  in the response times and not as requests that could not be started. There are never more than 3,000 callers, or 400
  when a scenario or mix has files or full private-sync calls.
- **Lists say how long they are**: 20 or 1,000 blocks, 100 rows. The scenarios named `…-default` send no length and get the
  server's own.
- **Inputs come from the chain**, drawn with a fixed seed: heights, transactions, addresses, and contracts in
  proportion to how often they are called.
- **Private-sync requests are real**, built by UmbraDB's own client. One answer for each table is decoded when the
  inputs are collected. In the load, each answer has to have the right length and carry its request's SHA-256.
- **Private-sync calls follow the chain**, as a subscribed wallet does: they name the latest height. The load machine
  follows the chain once, over the server's WebSocket, and tells every caller of a new height as soon as the server serves
  it. The server answers older heights on its processor, also when it has a GPU, so those are scenarios of their own
  (`…-past`).
- **A contract's state is asked for as its bytes, compressed**: `contracts-state` sends `Accept-Encoding: gzip` and no format.
  A server that only has the JSON form answers that, and it counts as right too. A compressed answer's size is what
  arrived, with its headers (under 1 KB).
- **Disk stalls are kept apart.** A step during which the server waited for its disk is made again, twice at most. The
  result file keeps what the stall did.
- **A second probe** reads `/chain/head` four times a second during every step: what other users feel meanwhile.
- **The load machine is watched too.** A step waits while that machine is busy with something else.
- **The server follows the chain** during the run, as it does in use.
- **Data is counted twice**: the bodies by the load machine, the traffic by the network counters of the server's machine.
  The report gives the bodies, and what the network adds to them.

## How precise the figures are

- **The capacity** is good to about 10 %. For answers of several hundred KB it reads 10 to 30 % too high: requests that
  are still open when the 6 s end are counted too.
- **The rate that holds** is good to about 25 %: a rate that fails its check is lowered by a fifth.
- So a route's rate can come out a little above its capacity. Read the two as equal then.

## What it leaves out

- TLS, a proxy and the internet: the load goes to the server's own port on a local network.
- The holdings routes, which need holders' keys.
- Long runs: memory growth over hours is not measured.
- The mixes' shares are assumptions. They are in `bench/scenarios.js`.
