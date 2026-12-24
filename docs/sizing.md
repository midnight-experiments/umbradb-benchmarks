# Sizing

    instances = requests a second at the peak ÷ (the rate a server holds × 0.6), rounded up, plus one spare

- **The peak** is the daily average times `--peak`, 5 by default. One million requests a day is 11.6 a second on average.
- **0.6** leaves room for a slower database, a catch-up after a restart and growth. `--headroom` changes it.
- **An instance is a server and its own database.** Only one process can write to a database, so a second instance
  brings a second copy of the data.
- **Outgoing and incoming traffic** are requests × the mix's average answer and request, without headers. Providers
  usually bill the outgoing side, apart from the machine.

The script knows no prices. Give it your provider's.
