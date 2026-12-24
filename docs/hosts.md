# Machines

## The machine that makes the load

Node.js 24 and k6 (`brew install k6`, or k6's own packages for Linux). Wire it to the server: over a 1 Gbps link, about
117 MB/s, large answers and large requests fill the link before they fill the server. The report says when that
happened, and in which direction.

## The server's machine

The host file tells the benchmark how to read the server's machine while the load runs. Without `--host-file` only the
client's figures are taken. Everything is read-only.

```json
{ "ssh": "user@server", "pidFile": "/path/to/server.pid", "admin": "http://127.0.0.1:8081", "pgContainer": "postgres", "database": "umbradb_preprod" }
```

| Field | What |
|---|---|
| `ssh` | The login; leave it out when the benchmark runs on the server's machine |
| `pidFile` | A file with the server process's number |
| `admin` | The admin address as seen from the server's machine, for `/status` |
| `files` | The folders the server writes to, a list, for the footprint |
| `pgContainer`, `database` | PostgreSQL's container and database, for its processor time and sessions |
| `guard` | For a machine shared with other work: when the next step waits (below) |

The machine needs Linux and Python 3. `nvidia-smi` is used when it is there.

### A machine shared with other work

`"guard": { "unit": "other.service", "text": "timeout", "maxLoad5": 7, "restSeconds": 60, "avoid": ["00:00-00:45"] }` makes the next step wait while:

- the log of the systemd user service `unit` said `text` in the last `restSeconds`;
- the 5-minute load average is `maxLoad5` or more;
- a step that kept half of the processor threads busy ended less than `restSeconds` ago;
- the server's clock is inside one of the `avoid` times.

On every run, a step also waits while the machine that makes the load is busy itself (1-minute load above three quarters of
its processor threads).
