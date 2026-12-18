#!/usr/bin/env node
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CONTRACT_URL = new URL("../client/src/v4/data/muse-nine-asset-contract.json", import.meta.url);
const MANIFEST_FILE = "muse-delivery.json";
const MANIFEST_MAX = 128 * 1024;
const AUDIO_KINDS = new Set(["voice", "music", "ambient", "sfx"]);
const FORMAT = "world-heart-passport-nine-leads";
const MAX_PACKAGE = 900 * 1024 * 1024;
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const record = value => value && typeof value === "object" && !Array.isArray(value);
const supplied = text => typeof text === "string" && text.trim().length >= 2 && text.length <= 3000 &&
  !/[\u0000-\u001f\u007f]/.test(text) && !/^(?:(?:tbd|n\/a|unknown)(?:\b|_)|待补|未知)/i.test(text.trim());

export const loadContract = async () => JSON.parse(await readFile(CONTRACT_URL, "utf8"));

async function listRegularFiles(dir, prefix = "", depth = 0) {
  if (depth > 5) throw new Error("目录层数超出约定");
  const files = [];
  const children = await readdir(dir, { withFileTypes: true });
  if (children.length > 80) throw new Error("单层目录条目过多");
  for (const child of children) {
    const rel = prefix + child.name;
    if (!/^[a-z0-9_/-]+(?:\.[a-z0-9]+)?$/.test(rel)) throw new Error("存在不允许的文件名");
    const full = join(dir, child.name);
    if (child.isDirectory()) files.push(...await listRegularFiles(full, rel + "/", depth + 1));
    else if (child.isFile()) files.push(rel);
    else throw new Error(`拒绝链接或非普通文件：${rel}`);
    if (files.length > 64) throw new Error("交付文件数量超出约定");
  }
  return files.sort();
}

async function readBounded(dir, rel, maxBytes) {
  const parts = rel.split("/");
  if (!parts.every(part => /^[a-z0-9_-]+(?:\.[a-z0-9]+)?$/.test(part))) throw new Error("拒绝非约定路径");
  let parent = dir;
  for (const part of parts.slice(0, -1)) {
    parent = join(parent, part);
    const checked = await lstat(parent);
    if (!checked.isDirectory() || checked.isSymbolicLink()) throw new Error("拒绝非普通文件夹");
  }
  const fd = await open(join(parent, parts.at(-1)), constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const st = await fd.stat();
    if (!st.isFile() || st.nlink !== 1 || st.size <= 0 || st.size > maxBytes) throw new Error("文件不是独立普通文件、为空或超出大小上限");
    const output = Buffer.alloc(st.size);
    let offset = 0;
    while (offset < output.length) {
      const { bytesRead } = await fd.read(output, offset, output.length - offset, offset);
      if (!bytesRead) throw new Error("读取期间文件大小改变");
      offset += bytesRead;
    }
    if ((await fd.stat()).size !== st.size) throw new Error("读取期间文件大小改变");
    return output;
  } finally { await fd.close(); }
}

function checkProvenance(value) {
  const fields = ["creator", "toolAndVersion", "origin", "license", "rightsEvidence", "modifications", "sourceFileRef"];
  if (!record(value) || !fields.every(key => supplied(value[key])) || value.commercialUseAllowed !== true ||
      value.redistributionAllowed !== true || value.publishedAsFinal !== false ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value.createdOn ?? "")) throw new Error("来源/源文件参考、商用和再分发依据不全，或错误标成正式资产");
}

function checkGlb(asset, b) {
  const validHeader = b.length >= 28 && b.toString("ascii", 0, 4) === "glTF" &&
    b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length &&
    b.readUInt32LE(16) === 0x4e4f534a;
  if (!validHeader) throw new Error("不符合 GLB 2 容器");
  const jsonSize = b.readUInt32LE(12);
  const bin = 20 + jsonSize;
  if (!jsonSize || jsonSize % 4 || jsonSize > 4 * 1024 * 1024 || bin + 8 > b.length ||
      b.readUInt32LE(bin + 4) !== 0x004e4942 || b.readUInt32LE(bin) !== b.length - bin - 8) {
    throw new Error("GLB 的 JSON/BIN 不完整或过大");
  }
  const g = JSON.parse(b.toString("utf8", 20, bin));
  if (!record(g) || g.asset?.version !== "2.0" || !Array.isArray(g.scenes) || !g.scenes.length ||
      !Array.isArray(g.nodes) || !g.nodes.length || g.nodes.length > 10000 ||
      !Array.isArray(g.meshes) || !g.meshes.length || !Array.isArray(g.materials) || !g.materials.length) throw new Error("缺少有效场景、网格或材质");
  if (!Array.isArray(g.buffers) || g.buffers.length !== 1 || g.buffers[0]?.uri !== undefined ||
      !Number.isSafeInteger(g.buffers[0]?.byteLength) || g.buffers[0].byteLength < 1 ||
      g.buffers[0].byteLength > b.length - bin - 8 ||
      (g.images ?? []).some(i => i?.uri !== undefined || !Number.isInteger(i?.bufferView))) throw new Error("材质和数据应嵌入 GLB，不允许 URI");
  const geometry = g.meshes.some(mesh => Array.isArray(mesh?.primitives) && mesh.primitives.some(primitive =>
    Number.isInteger(primitive?.attributes?.POSITION) && g.accessors?.[primitive.attributes.POSITION]?.count >= 3));
  if (!geometry) throw new Error("没有带有效 POSITION 顶点的网格");
  const nodeNames = new Set(g.nodes.map(n => n?.name));
  if (!asset.requiredNodes.every(n => nodeNames.has(n))) throw new Error("缺少约定语义节点：" + asset.requiredNodes.filter(n => !nodeNames.has(n)).join(", "));
  if (g.nodes.some(n => /(?:dev[_ -]?proxy|placeholder|stand[_ -]?in)/i.test(n?.name ?? ""))) throw new Error("检测到代理资产标签");
  if (asset.kind === "character") {
    const skinned = g.nodes.some(node => Number.isInteger(node?.mesh) && g.meshes[node.mesh] &&
      Number.isInteger(node?.skin) && Array.isArray(g.skins?.[node.skin]?.joints) &&
      g.skins[node.skin].joints.length >= 6 &&
      g.skins[node.skin].joints.every(j => Number.isInteger(j) && g.nodes[j]));
    if (!skinned) throw new Error("缺少绑定到网格的骨骼蒙皮");
    const animations = new Set((g.animations ?? []).filter(a => Array.isArray(a?.channels) &&
      a.channels.some(c => Number.isInteger(c?.target?.node) && g.nodes[c.target.node] &&
        Number.isInteger(c.sampler) && Number.isInteger(a.samplers?.[c.sampler]?.input) &&
        Number.isInteger(a.samplers?.[c.sampler]?.output))).map(a => a.name));
    if (!asset.requiredAnimations.every(a => animations.has(a))) throw new Error("缺少有目标通道的动画：" + asset.requiredAnimations.filter(a => !animations.has(a)).join(", "));
  }
}

function checkOgg(b) {
  if (b.length < 45 || b.toString("ascii", 0, 4) !== "OggS" || b[4] !== 0 || !(b[5] & 2)) throw new Error("缺少 Ogg BOS 页");
  const segments = b[26], offset = 27 + segments;
  if (!segments || offset + 16 > b.length || b[27] < 16) throw new Error("Ogg 识别包不完整");
  const opus = b.toString("ascii", offset, offset + 8) === "OpusHead" && [1, 2].includes(b[offset + 9]);
  const vorbis = b[offset] === 1 && b.toString("ascii", offset + 1, offset + 7) === "vorbis" &&
    [1, 2].includes(b[offset + 11]) && [44100, 48000].includes(b.readUInt32LE(offset + 12));
  if (!opus && !vorbis) throw new Error("仅支持单/双声道 Opus 或 44.1/48 kHz Vorbis");
  return opus ? "Opus" : "Vorbis";
}

function checkAudioInfo(asset, info) {
  if (!record(info) || !Number.isFinite(info.durationSeconds) || info.durationSeconds <= 0 ||
      info.durationSeconds > ({ voice: 45, ambient: 120, music: 180, sfx: 12 })[asset.kind]) throw new Error("音频清单时长无效");
  if (asset.kind === "ambient" || asset.kind === "music") {
    const { loopStartSeconds, loopEndSeconds } = info;
    if (!Number.isFinite(loopStartSeconds) || !Number.isFinite(loopEndSeconds) || loopStartSeconds < 0 ||
        loopEndSeconds <= loopStartSeconds || loopEndSeconds > info.durationSeconds) throw new Error("循环点不完整或越界");
  }
  if (asset.kind === "voice" && !supplied(info.transcript)) throw new Error("缺少对白的逐字文本");
}

export async function inspectMuseDelivery(folder) {
  const dir = resolve(folder);
  const root = await lstat(dir);
  if (!root.isDirectory() || root.isSymbolicLink()) throw new Error("只接收新建普通目录，不打开 ZIP 或符号链接");
  const contract = await loadContract();
  const allowed = new Map(contract.assets.map(asset => [asset.id, asset]));
  const inventory = new Set(await listRegularFiles(dir));
  const manifest = JSON.parse((await readBounded(dir, MANIFEST_FILE, MANIFEST_MAX)).toString("utf8"));
  if (!record(manifest) || manifest.schemaVersion !== 1 || manifest.product !== FORMAT ||
      !Array.isArray(manifest.assets) || !manifest.assets.length || manifest.assets.length > allowed.size) throw new Error("清单格式、项目或候选数量无效");
  const ids = new Set(), entries = [];
  const permittedPaths = new Set([MANIFEST_FILE]);
  let size = 0;
  for (const item of manifest.assets) {
    if (!record(item) || !allowed.has(item.id) || ids.has(item.id)) throw new Error("未知或重复资产槽");
    const asset = allowed.get(item.id);
    if (item.path !== asset.path || !/^[0-9a-f]{64}$/.test(item.sha256) || !Number.isSafeInteger(item.bytes) ||
        item.bytes < 1 || item.bytes > asset.maxBytes || item.status !== "FORMAL_CANDIDATE") throw new Error(`候选路径、字节数、哈希或状态不合约：${asset.id}`);
    size += item.bytes;
    if (size > MAX_PACKAGE) throw new Error("本包体超过 900 MiB，请按批次交付");
    ids.add(item.id); permittedPaths.add(asset.path); entries.push([asset, item]);
  }
  const extras = [...inventory].filter(path => !permittedPaths.has(path));
  if (extras.length) throw new Error("存在未登记文件，拒绝整个候选批次：" + extras.join(", "));
  const results = [];
  for (const [asset, item] of entries) {
    try {
      checkProvenance(item.provenance);
      const b = await readBounded(dir, asset.path, asset.maxBytes);
      if (b.length !== item.bytes || sha256(b) !== item.sha256) throw new Error("文件字节数或 SHA256 与清单不一致");
      let codec;
      if (AUDIO_KINDS.has(asset.kind)) { codec = checkOgg(b); checkAudioInfo(asset, item.audio); }
      else checkGlb(asset, b);
      results.push({ id: asset.id, path: asset.path, sha256: item.sha256, ...(codec ? { codec } : {}), status: "STATIC_REVIEW_ONLY" });
    } catch (error) {
      results.push({ id: asset.id, path: asset.path, status: "REJECTED", reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return {
    product: FORMAT, status: results.some(item => item.status === "REJECTED") ? "REJECTED" : "NEEDS_HUMAN_AND_RUNTIME_REVIEW",
    assets: results, missing: contract.assets.filter(asset => !ids.has(asset.id)).map(asset => asset.id),
    promoted: false, runtimeVerified: false, rightsIndependentlyVerified: false,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) { console.error("用法：node scripts/intake-muse-nine-assets.mjs <解压后的候选目录>"); process.exitCode = 2; }
  else {
    try {
      const report = await inspectMuseDelivery(process.argv[2]);
      console.log(JSON.stringify(report, null, 2));
      if (report.status === "REJECTED") process.exitCode = 1;
    } catch (error) { console.error("交付校验失败：" + (error instanceof Error ? error.message : String(error))); process.exitCode = 1; }
  }
}
