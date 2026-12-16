import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";

const projectRoot = process.cwd();
const contract = JSON.parse(await readFile(resolve(projectRoot, "assets/DAY1_RELEASE_ASSET_CONTRACT.json"), "utf8"));
const provenance = JSON.parse(await readFile(resolve(projectRoot, "assets/3d/ASSET_PROVENANCE.json"), "utf8"));
const sha256 = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");
const optionalJson = async (path) => { try { return JSON.parse(await readFile(path, "utf8")); } catch { return null; } };
const assets = [...Object.values(contract.requiredScenes), ...Object.values(contract.requiredCharacters)];
const records = [];
const audioProvenance = await optionalJson(resolve(projectRoot, "assets/audio/DAY1_AUDIO_PROVENANCE.json"));
const lobbyCandidateSource = resolve(projectRoot, "assets/dev-candidates/heartline_lobby_candidate.glb");
const lobbyCandidateDestination = resolve(projectRoot, "client/public/assets/dev-candidates/heartline_lobby_candidate.glb");
try {
  const info = await stat(lobbyCandidateSource);
  if (info.isFile() && info.size > 0) {
    await mkdir(dirname(lobbyCandidateDestination), { recursive: true });
    await copyFile(lobbyCandidateSource, lobbyCandidateDestination);
    console.log("SYNCED DEV REVIEW CANDIDATE  assets/dev-candidates/heartline_lobby_candidate.glb");
  }
} catch { /* Optional DEV_REVIEW_CANDIDATE is only packaged when supplied locally. */ }

for (const asset of assets) {
  const source = resolve(projectRoot, asset.path);
  const destination = resolve(projectRoot, "client/public", asset.path);
  let installed = false;
  let formalAssetReady = false;
  let digest;
  try {
    const info = await stat(source);
    installed = info.isFile() && info.size > 0;
    if (installed) {
      digest = await sha256(source);
      const provenanceEntry = provenance.assets?.find((entry) => entry.id === asset.id && entry.targetPath === asset.path && entry.formalAssetState === "FORMAL_ACCEPTED" && entry.finalSha256 === digest);
      const evidence = await optionalJson(resolve(projectRoot, asset.runtimeEvidencePath));
      formalAssetReady = Boolean(provenanceEntry && evidence?.assetId === asset.id && evidence?.sha256 === digest && evidence?.formalAssetReady === true && /^PASS(?:_|$)/.test(evidence?.result ?? ""));
      if (formalAssetReady) {
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(source, destination);
        console.log(`SYNCED DAY1 FORMAL  ${asset.path}`);
      }
    }
  } catch { /* A missing formal delivery intentionally leaves DEV_PROXY active in development. */ }
  if (!formalAssetReady) console.log(`${installed ? "UNACCEPTED" : "MISSING"} DAY1 FORMAL ${asset.path}`);
  records.push({ id: asset.id, relative: asset.path, installed, formalAssetReady, ...(digest ? { sha256: digest } : {}) });
}

for (const asset of Object.values(contract.requiredAudio)) {
  const source = resolve(projectRoot, asset.path);
  const destination = resolve(projectRoot, "client/public", asset.path);
  let installed = false;
  let formalAssetReady = false;
  let digest;
  try {
    const info = await stat(source);
    installed = info.isFile() && info.size > 0;
    if (installed) {
      digest = await sha256(source);
      const entry = audioProvenance?.assets?.find((candidate) => candidate.id === asset.id && candidate.path === asset.path && candidate.formalAssetState === "FORMAL_ACCEPTED" && candidate.finalSha256 === digest && candidate.license && candidate.evidencePath);
      const evidence = entry ? await optionalJson(resolve(projectRoot, entry.evidencePath)) : null;
      formalAssetReady = Boolean(entry && evidence?.result === "PASS" && evidence?.formalAudioReady === true);
      if (formalAssetReady) {
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(source, destination);
        console.log(`SYNCED DAY1 AUDIO   ${asset.path}`);
      }
    }
  } catch { /* Missing or unaccepted final audio keeps the procedural development channel only. */ }
  if (!formalAssetReady) console.log(`${installed ? "UNACCEPTED" : "MISSING"} DAY1 AUDIO  ${asset.path}`);
  records.push({ id: asset.id, relative: asset.path, kind: "audio", installed, formalAssetReady, ...(digest ? { sha256: digest } : {}) });
}

const manifestPath = resolve(projectRoot, "client/public/assets/day1-release-asset-manifest.json");
await mkdir(dirname(manifestPath), { recursive: true });
await writeFile(manifestPath, `${JSON.stringify({ schemaVersion: 1, assets: records }, null, 2)}\n`);
