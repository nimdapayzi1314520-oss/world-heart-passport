import { afterEach, expect, it, vi } from "vitest";
import { fetchCloudVariant } from "../src/game/assets/r3CandidateCloud";
import inventory from "../src/game/assets/r3-cloud-candidates.json";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { r3PlayerCandidatePath } from "../src/game/R3PlayerCandidateAsset";

const host = "https://cdn.example.test/nyc/";
const asset = inventory.assets[0];
const path = "/" + asset.relative;
afterEach(() => vi.unstubAllGlobals());

it("keeps defaults, unconfigured paths and non-review assets local", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  for (const p of [r3PlayerCandidatePath(defaultAvatar()), r3PlayerCandidatePath(defaultAvatar("female")), "/assets/3d/characters/davis_rig.glb"]) {
    expect(await fetchCloudVariant(p, undefined, host)).toBeNull();
  }
  for (const base of ["", "http://unsafe.test", host + "?key=private", "https://user@cdn.example.test"]) {
    expect(await fetchCloudVariant(path, undefined, base)).toBeNull();
  }
  expect(fetcher).not.toHaveBeenCalled();
});

it("fetches one selected variant with browser-enforced SHA256", async () => {
  const fetcher = vi.fn().mockResolvedValue({status: 200, headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(asset.bytes)});
  vi.stubGlobal("fetch", fetcher);
  expect((await fetchCloudVariant(path, undefined, host))?.length).toBe(asset.bytes);
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][0].href).toBe(host + asset.relative);
  expect(fetcher.mock.calls[0][1]).toMatchObject({credentials:"omit", integrity:"sha256-" + Buffer.from(asset.sha256, "hex").toString("base64")});
});

it("returns to local loading on a rejected hash, missing object or truncation", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("integrity")).mockResolvedValueOnce(new Response(null, {status:404})).mockResolvedValueOnce(new Response(new Uint8Array(5))));
  for (let i=0; i<3; i++) expect(await fetchCloudVariant(path, undefined, host)).toBeNull();
});

it("aborts obsolete network work without requesting a fallback", async () => {
  const controller = new AbortController();
  vi.stubGlobal("fetch", vi.fn((_url, {signal}) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))));
  const pending = fetchCloudVariant(path, controller.signal, host);
  controller.abort();
  await expect(pending).rejects.toMatchObject({name:"AbortError"});
});
