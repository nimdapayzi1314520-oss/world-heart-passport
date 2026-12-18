import { createHash } from "node:crypto";

export const FORMAL_DELIVERY_STATUSES = Object.freeze([
  "VALID",
  "MISSING",
  "SIZE_MISMATCH",
  "HASH_MISMATCH",
  "NETWORK_ERROR",
]);

const isHtmlResponse = (response) => /html|xhtml/i.test(response.headers.get("content-type") || "");
const hasCanonicalContentEncoding = (response) => !response.headers.get("content-encoding") || response.headers.get("content-encoding")?.toLowerCase() === "identity";
const bodyCancel = async (response) => { await response.body?.cancel().catch(() => undefined); };
const numberHeader = (response, name) => {
  const raw = response.headers.get(name);
  return raw && /^\d+$/.test(raw) ? Number(raw) : undefined;
};

const networkResult = (error) => ({ status: "NETWORK_ERROR", detail: error instanceof Error ? error.message : String(error) });
const missingResult = (detail) => ({ status: "MISSING", detail });
const sizeResult = (detail) => ({ status: "SIZE_MISMATCH", detail });

/** Check reachability without retaining an asset response body in memory. */
export async function probeFormalAsset(fetchImpl, url, expectedBytes, signal) {
  try {
    const head = await fetchImpl(url, { method: "HEAD", headers: { "Accept-Encoding": "identity" }, cache: "no-store", signal });
    if (head.ok && !isHtmlResponse(head) && hasCanonicalContentEncoding(head)) {
      const length = numberHeader(head, "content-length");
      if (length !== undefined && length !== expectedBytes) return sizeResult(`HEAD Content-Length ${length} != ${expectedBytes}`);
      return { status: "VALID", detail: "HEAD" };
    }
    await bodyCancel(head);
    if (head.ok && !hasCanonicalContentEncoding(head)) return { status: "NETWORK_ERROR", detail: "HEAD returned non-identity Content-Encoding" };
    if (![405, 501].includes(head.status)) {
      return head.status >= 500
        ? { status: "NETWORK_ERROR", detail: `HEAD returned HTTP ${head.status}` }
        : missingResult(`HEAD returned HTTP ${head.status}${isHtmlResponse(head) ? " (HTML)" : ""}${hasCanonicalContentEncoding(head) ? "" : " (non-identity Content-Encoding)"}`);
    }
  } catch (error) {
    // Some object stores reject HEAD at the edge; a minimal Range request is the portable fallback.
    if (signal?.aborted) return networkResult(signal.reason || error);
  }

  try {
    const range = await fetchImpl(url, {
      headers: { "Accept-Encoding": "identity", Range: "bytes=0-0" },
      cache: "no-store",
      signal,
    });
    if (range.status === 206 && !isHtmlResponse(range) && hasCanonicalContentEncoding(range)) {
      const match = /^bytes 0-0\/(\d+)$/i.exec(range.headers.get("content-range") || "");
      await bodyCancel(range);
      if (!match) return { status: "NETWORK_ERROR", detail: "Range probe returned 206 without a valid Content-Range" };
      if (Number(match[1]) !== expectedBytes) return sizeResult(`Range Content-Range ${match[1]} != ${expectedBytes}`);
      return { status: "VALID", detail: "RANGE_206" };
    }

    // A 200 here means Range was ignored. Cancel immediately; never buffer or decode that full body.
    const length = numberHeader(range, "content-length");
    await bodyCancel(range);
    if ([200, 206].includes(range.status) && !hasCanonicalContentEncoding(range)) return { status: "NETWORK_ERROR", detail: "Range probe returned non-identity Content-Encoding" };
    if (range.status === 200 && !isHtmlResponse(range) && hasCanonicalContentEncoding(range)) {
      if (length !== undefined && length !== expectedBytes) return sizeResult(`Range fallback Content-Length ${length} != ${expectedBytes}`);
      return { status: "VALID", detail: "RANGE_IGNORED_200_BODY_CANCELLED" };
    }
    return range.status >= 500
      ? { status: "NETWORK_ERROR", detail: `Range probe returned HTTP ${range.status}` }
      : missingResult(`Range probe returned HTTP ${range.status}${isHtmlResponse(range) ? " (HTML)" : ""}${hasCanonicalContentEncoding(range) ? "" : " (non-identity Content-Encoding)"}`);
  } catch (error) {
    return networkResult(error);
  }
}

/** Stream an asset once into an incremental SHA-256 digest; no Blob, ArrayBuffer, or cached copy is created. */
export async function streamFormalAssetSha256(fetchImpl, url, expectedBytes, expectedSha256, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });

  try {
    const response = await fetchImpl(url, {
      headers: { "Accept-Encoding": "identity", Accept: "application/octet-stream" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok || isHtmlResponse(response) || !hasCanonicalContentEncoding(response) || !response.body) {
      await bodyCancel(response);
      if (response.ok && !hasCanonicalContentEncoding(response)) return { status: "NETWORK_ERROR", detail: "streamed GET returned non-identity Content-Encoding" };
      return response.status >= 500
        ? { status: "NETWORK_ERROR", detail: `streamed GET returned HTTP ${response.status}` }
        : missingResult(`streamed GET returned HTTP ${response.status}${isHtmlResponse(response) ? " (HTML)" : ""}${hasCanonicalContentEncoding(response) ? "" : " (non-identity Content-Encoding)"}`);
    }

    const contentLength = numberHeader(response, "content-length");
    if (contentLength !== undefined && contentLength !== expectedBytes) {
      controller.abort("Content-Length mismatch");
      await bodyCancel(response);
      return sizeResult(`GET Content-Length ${contentLength} != ${expectedBytes}`);
    }

    const hash = createHash("sha256");
    let bytes = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > expectedBytes) {
          controller.abort("stream exceeded expected size");
          await reader.cancel();
          return sizeResult(`stream exceeded ${expectedBytes} bytes`);
        }
        hash.update(value);
      }
    } finally {
      reader.releaseLock();
    }

    if (bytes !== expectedBytes) return sizeResult(`streamed ${bytes} bytes != ${expectedBytes}`);
    const actualSha256 = hash.digest("hex");
    if (actualSha256.toLowerCase() !== expectedSha256.toLowerCase()) {
      return { status: "HASH_MISMATCH", detail: `stream SHA-256 ${actualSha256} != ${expectedSha256}` };
    }
    return { status: "VALID", detail: `STREAMED_SHA256 ${actualSha256}`, bytes };
  } catch (error) {
    return networkResult(error);
  } finally {
    signal?.removeEventListener("abort", abort);
  }
}

const remoteContractResult = (expected, remote) => {
  if (expected.deliveryStatus !== "READY" || !expected.sha256 || !Number.isSafeInteger(expected.bytes)) {
    return missingResult("local delivery contract is not READY");
  }
  if (!remote || remote.deliveryStatus !== "READY" || remote.logicalPath !== expected.logicalPath || remote.status !== expected.status) {
    return missingResult("remote delivery contract is missing or does not match the required slot");
  }
  if (remote.bytes !== expected.bytes) return sizeResult("remote manifest byte-size metadata does not match local contract");
  if (remote.sha256?.toLowerCase() !== expected.sha256.toLowerCase()) return { status: "HASH_MISMATCH", detail: "remote manifest SHA-256 metadata does not match local contract" };
  if (remote.day1Impact !== expected.day1Impact) return missingResult("remote manifest Day 1 blocker classification does not match local contract");
  return null;
};

export async function validateFormalAssetDelivery({ baseUrl, localManifest, fetchImpl = fetch, signal }) {
  const base = `${baseUrl.replace(/\/+$/, "")}/`;
  const expectedAssets = localManifest.assets.filter((asset) => asset.required);
  let remoteById = new Map();
  let manifestFailure = null;

  try {
    const response = await fetchImpl(new URL("config/formal-assets.json", base), { headers: { "Accept-Encoding": "identity", Accept: "application/json" }, cache: "no-store", signal });
    if (!response.ok || isHtmlResponse(response) || !hasCanonicalContentEncoding(response)) {
      await bodyCancel(response);
      manifestFailure = response.status >= 500
        ? `remote manifest returned HTTP ${response.status}`
        : `remote manifest is unavailable (HTTP ${response.status}${isHtmlResponse(response) ? ", HTML" : ""})`;
    } else {
      const remoteManifest = await response.json();
      remoteById = new Map((remoteManifest.assets || []).map((asset) => [asset.id, asset]));
    }
  } catch (error) {
    manifestFailure = error instanceof Error ? error.message : String(error);
  }

  const results = [];
  for (const expected of expectedAssets) {
    const localMissing = expected.deliveryStatus !== "READY" || !expected.sha256 || !Number.isSafeInteger(expected.bytes);
    if (localMissing) {
      results.push({ id: expected.id, logicalPath: expected.logicalPath, day1Impact: expected.day1Impact, ...missingResult("local delivery contract is not READY") });
      continue;
    }
    if (manifestFailure) {
      results.push({ id: expected.id, logicalPath: expected.logicalPath, day1Impact: expected.day1Impact, ...networkResult(`remote manifest: ${manifestFailure}`) });
      continue;
    }
    const contractFailure = remoteContractResult(expected, remoteById.get(expected.id));
    if (contractFailure) {
      results.push({ id: expected.id, logicalPath: expected.logicalPath, day1Impact: expected.day1Impact, ...contractFailure });
      continue;
    }
    const url = new URL(expected.logicalPath, base);
    const availability = await probeFormalAsset(fetchImpl, url, expected.bytes, signal);
    if (availability.status !== "VALID") {
      results.push({ id: expected.id, logicalPath: expected.logicalPath, day1Impact: expected.day1Impact, ...availability });
      continue;
    }
    const integrity = await streamFormalAssetSha256(fetchImpl, url, expected.bytes, expected.sha256, signal);
    results.push({ id: expected.id, logicalPath: expected.logicalPath, day1Impact: expected.day1Impact, probe: availability.detail, ...integrity });
  }

  return results;
}
