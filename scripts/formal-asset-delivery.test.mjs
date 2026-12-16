import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { probeFormalAsset, streamFormalAssetSha256, validateFormalAssetDelivery } from "./lib/formal-asset-delivery.mjs";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const asset = (overrides = {}) => ({
  id: "player_rig",
  logicalPath: "assets/3d/characters/player_rig.glb",
  status: "FORMAL_ACCEPTED",
  deliveryStatus: "READY",
  day1Impact: "BLOCKS_DAY1_FLOW",
  bytes: 3,
  sha256: digest("abc"),
  required: true,
  ...overrides,
});
const manifestResponse = (assets) => new Response(JSON.stringify({ assets }), { headers: { "content-type": "application/json" } });

test("validates a formal asset by streaming SHA-256 after a lightweight HEAD probe", async () => {
  const expected = asset();
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ path: new URL(url).pathname, method: options.method || "GET", headers: options.headers });
    if (new URL(url).pathname.endsWith("formal-assets.json")) return manifestResponse([expected]);
    if (options.method === "HEAD") return new Response(null, { headers: { "content-length": "3", "content-type": "model/gltf-binary" } });
    return new Response("abc", { headers: { "content-length": "3", "content-type": "model/gltf-binary" } });
  };

  const [result] = await validateFormalAssetDelivery({ baseUrl: "https://assets.example.test/game", localManifest: { assets: [expected] }, fetchImpl });
  assert.equal(result.status, "VALID");
  assert.equal(result.probe, "HEAD");
  assert.deepEqual(calls.map(({ method }) => method), ["GET", "HEAD", "GET"]);
  assert.equal(calls[0].headers["Accept-Encoding"], "identity");
  assert.equal(calls[1].headers["Accept-Encoding"], "identity");
  assert.equal(calls[2].headers["Accept-Encoding"], "identity");
  assert.equal(calls[2].headers.Accept, "application/octet-stream");
});

test("uses a one-byte range probe when HEAD is unsupported", async () => {
  const response = await probeFormalAsset(async (_url, options = {}) => {
    if (options.method === "HEAD") return new Response(null, { status: 405 });
    assert.equal(options.headers["Accept-Encoding"], "identity");
    assert.equal(options.headers.Range, "bytes=0-0");
    return new Response("a", { status: 206, headers: { "content-range": "bytes 0-0/3", "content-type": "model/gltf-binary" } });
  }, "https://assets.example.test/player.glb", 3);
  assert.deepEqual(response, { status: "VALID", detail: "RANGE_206" });
});

test("cancels an ignored full-range response instead of buffering it", async () => {
  let rangeBody;
  const response = await probeFormalAsset(async (_url, options = {}) => {
    if (options.method === "HEAD") return new Response(null, { status: 501 });
    rangeBody = new Response("abc", { status: 200, headers: { "content-length": "3", "content-type": "model/gltf-binary" } });
    return rangeBody;
  }, "https://assets.example.test/player.glb", 3);
  assert.equal(response.status, "VALID");
  assert.equal(response.detail, "RANGE_IGNORED_200_BODY_CANCELLED");
  assert.equal(rangeBody.bodyUsed, true);
});

test("rejects a transfer-compressed response instead of comparing encoded bytes to canonical bytes", async () => {
  const response = await probeFormalAsset(async (_url, options = {}) => {
    assert.equal(options.headers["Accept-Encoding"], "identity");
    return new Response(null, { headers: { "content-encoding": "br", "content-length": "2" } });
  }, "https://assets.example.test/player.glb", 3);
  assert.equal(response.status, "NETWORK_ERROR");
});

test("distinguishes size and hash failures during streamed verification", async () => {
  const short = await streamFormalAssetSha256(async () => new Response("ab", { headers: { "content-type": "model/gltf-binary" } }), "https://assets.example.test/player.glb", 3, digest("abc"));
  assert.equal(short.status, "SIZE_MISMATCH");

  const altered = await streamFormalAssetSha256(async () => new Response("abd", { headers: { "content-length": "3", "content-type": "model/gltf-binary" } }), "https://assets.example.test/player.glb", 3, digest("abc"));
  assert.equal(altered.status, "HASH_MISMATCH");
});

test("reports missing local delivery slots and network errors without treating either as valid", async () => {
  const missing = asset({ id: "heartline_lobby", deliveryStatus: "MISSING", status: "MISSING_FORMAL", bytes: undefined, sha256: undefined });
  const [missingResult] = await validateFormalAssetDelivery({ baseUrl: "https://assets.example.test/game", localManifest: { assets: [missing] }, fetchImpl: async () => { throw new Error("must not fetch missing slot"); } });
  assert.equal(missingResult.status, "MISSING");

  const expected = asset();
  const [networkResult] = await validateFormalAssetDelivery({ baseUrl: "https://assets.example.test/game", localManifest: { assets: [expected] }, fetchImpl: async () => { throw new Error("offline"); } });
  assert.equal(networkResult.status, "NETWORK_ERROR");
});
