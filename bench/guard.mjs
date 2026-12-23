// Holds the next step back while the server's machine needs quiet. A shared machine names its limits in the host file:
//   "guard": { "unit": "other.service", "text": "timeout", "maxLoad5": 7, "restSeconds": 60, "avoid": ["00:00-00:45"] }
/** Why the next step must wait, or null. `heavyEndedAt` is when the last heavy step ended, in seconds. */
export function heldBy(guard, sample, heavyEndedAt, now = Date.now() / 1000) {
  if (!guard) return null;
  const rest = guard.restSeconds ?? 60;
  if (!sample || now - sample.at > 10) return "no sample from the server's machine for 10 s";
  if (sample.warnedAgo !== null && sample.warnedAgo !== undefined && sample.warnedAgo < rest) return `${guard.unit} logged "${guard.text}"`;
  if (guard.maxLoad5 && sample.load5 >= guard.maxLoad5) return `the 5-minute load is ${sample.load5.toFixed(1)}`;
  const window = (guard.avoid ?? []).find((w) => { const [a, b] = w.split("-"); return sample.clock >= a && sample.clock < b; });
  if (window) return `the machine's own jobs run at ${window}`;
  if (heavyEndedAt !== null && now - heavyEndedAt < rest) return "rest after a heavy step";
  return null;
}
/** A heavy step keeps half of the machine's processor threads busy, or more. */
export const isHeavy = (h, cores) => (h?.coresBusy ?? 0) >= cores / 2;
