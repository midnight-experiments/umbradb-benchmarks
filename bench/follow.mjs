// Follows the chain once for all callers of a load step, as a wallet that is subscribed does. The server's WebSocket tells of
// each block, and the server holds a request for that height's manifest until it serves the height. The callers read the
// latest manifests from here, on their own machine.
import http from "node:http";
import { getJson, sleep } from "./lib.mjs";

/** `areas`: "shielded", "dust". Gives the address the callers read (`<url>/<area>`) and how to stop. */
export async function follow(target, areas) {
  const latest = {}, text = {};
  const keep = (area, manifest) => { latest[area] = manifest.height; text[area] = JSON.stringify(manifest); };
  for (const area of areas) keep(area, await getJson(`${target}/${area}/manifest`));
  const stop = new AbortController();
  const until = async (area, height) => {
    while (latest[area] < height && !stop.signal.aborted) {
      const got = await fetch(`${target}/${area}/${height}/manifest`, { signal: stop.signal }).then(async (r) => (r.ok ? r.json() : (await r.text(), null))).catch(() => null);
      if (got === null) await sleep(50);
      else if (got.height > latest[area]) keep(area, got);
    }
  };
  let ws;
  const subscribe = () => new Promise((resolve, reject) => {
    const fail = () => reject(new Error(`${target} gave no WebSocket to follow the chain with`));
    setTimeout(fail, 15_000).unref();
    ws = new WebSocket(`${target.replace(/^http/, "ws")}/`);
    ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", topics: [] }));
    ws.onmessage = (event) => {
      const { type, height } = JSON.parse(event.data);
      if (height) for (const area of areas) until(area, Number(height));
      if (type === "subscribed") resolve();
      if (type === "error") fail();
    };
    // A step goes on when its connection is lost: the answer to the next one names the latest height.
    ws.onclose = () => { fail(); setTimeout(() => { if (!stop.signal.aborted) subscribe().catch(() => {}); }, 200).unref(); };
  });
  const server = http.createServer((request, response) => response.end(text[request.url.slice(1)]));
  server.keepAliveTimeout = 120_000;
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const close = () => { stop.abort(); ws.close(); server.close(); server.closeAllConnections(); };
  try { await subscribe(); } catch (e) { close(); throw e; }
  return { url: `http://127.0.0.1:${server.address().port}`, close };
}
