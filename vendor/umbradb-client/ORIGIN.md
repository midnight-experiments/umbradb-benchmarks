# Origin

UmbraDB's own client for private-sync requests (Apache-2.0), from `midnightntwrk/umbradb` at `d5ff935b2`, unchanged
except that the source-map comments are removed:

- `client.js`, `sizes.js`, `wasm-digest.js`: the compiled `src/private-sync/ipir-sp/client/`
- `ipir-sp-client.wasm`: `native/ipir-sp/wasm/ipir-sp-client.wasm`, checked against the digest in `wasm-digest.js`

The benchmark uses it to build real encrypted requests and to decode one answer for each table.
