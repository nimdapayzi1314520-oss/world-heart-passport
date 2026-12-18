import inventory from "./r3-cloud-candidates.json";

// Optional review assets only. Never send avatar descriptors or user data to the host.
export async function fetchCloudVariant(path: string, signal?: AbortSignal,
  base = import.meta.env.VITE_WHP_R3_CHARACTER_BASE_URL): Promise<Uint8Array | null> {
  const asset = inventory.assets.find(entry => "/" + entry.relative === path);
  if (!asset || !base?.trim()) return null;
  signal?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 15000);
  try {
    const url = new URL(base.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    url.pathname = url.pathname.replace(/\/+$/, "") + path;
    const integrity = "sha256-" + btoa(asset.sha256.match(/../g)!.map(hex => String.fromCharCode(parseInt(hex, 16))).join(""));
    const response = await fetch(url, {
      signal: controller.signal, integrity, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    });
    if (response.status !== 200 || response.headers.get("content-type")?.includes("text/html")) {
      abort();
      return null;
    }
    const bytes = await response.arrayBuffer();
    signal?.throwIfAborted();
    return bytes.byteLength === asset.bytes ? new Uint8Array(bytes) : null;
  } catch {
    signal?.throwIfAborted();
    return null; // An offline or rejected CDN response leaves the local copy available.
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
