import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectMuseDelivery, loadContract } from "./intake-muse-nine-assets.mjs";

function fakeOpus() {
  const b=Buffer.alloc(48);
  b.write("OggS"); b[5]=2; b[26]=1; b[27]=19; b.write("OpusHead",28); b[36]=1; b[37]=1;
  return b;
}
const contract = await loadContract();
async function fixture(t, id="ambient:new_york") {
  const folder=await mkdtemp(join(tmpdir(),"whp-intake-"));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const b=fakeOpus(), slot=contract.assets.find(a=>a.id===id);
  const x={ id, path:slot.path, bytes:b.length, sha256:createHash("sha256").update(b).digest("hex"),
    status:"FORMAL_CANDIDATE", provenance:{ creator:"Fixture author", toolAndVersion:"Node harness", origin:"Original test fixture",
      license:"Testing only", rightsEvidence:"Fixture in this test", modifications:"Original", sourceFileRef:"Fixture",
      commercialUseAllowed:true, redistributionAllowed:true, publishedAsFinal:false, createdOn:"2026-12-17" },
    audio:{durationSeconds:30,loopStartSeconds:0,loopEndSeconds:29} };
  const file=join(folder,x.path);
  const rewrite=()=>writeFile(join(folder,"muse-delivery.json"), JSON.stringify({
    product:contract.product, schemaVersion:1, assets:[x],
  }));
  await mkdir(dirname(file),{recursive:true}); await writeFile(file,b); await rewrite();
  return {folder,x,file,rewrite};
}
test("exact nine leads and ten city environment slots", ()=>{
  assert.deepEqual(contract.assets.filter(a=>a.kind==="character").map(a=>a.contextId),
    ["davis","noah","luca","minato","jaewon","elian","conor","mikkel","alonso"]);
  assert.equal(contract.assets.filter(a=>a.kind==="environment").length,10);
  assert.equal(contract.assets.length,45);
  assert.equal(new Set(contract.assets.map(a=>a.path)).size,45);
});
test("partial batch reports static review only, and does not promote",async t=>{
  const {folder}=await fixture(t);
  const r=await inspectMuseDelivery(folder);
  assert.equal(r.status,"NEEDS_HUMAN_AND_RUNTIME_REVIEW");
  assert.equal(r.assets[0].status,"STATIC_REVIEW_ONLY");
  assert.equal(r.assets[0].codec,"Opus");
  assert.equal(r.promoted,false);
  assert.equal(r.missing.length,44);
});
test("rejects modified bytes, invalid loop metadata, and false formal status",async t=>{
  const {folder,x,rewrite}=await fixture(t);
  const original=x.sha256;
  x.sha256="0".repeat(64); await rewrite();
  assert.match((await inspectMuseDelivery(folder)).assets[0].reason,/SHA256/);
  x.sha256=original; x.audio.loopEndSeconds=32; await rewrite();
  assert.match((await inspectMuseDelivery(folder)).assets[0].reason,/循环点/);
  x.status="READY"; await rewrite();
  await assert.rejects(inspectMuseDelivery(folder),/不合约/);
});
test("rejects traversal, unknown IDs, extras and links",async t=>{
  const {folder,x,rewrite}=await fixture(t);
  const path=x.path;
  x.path="../outside.ogg"; await rewrite();
  await assert.rejects(inspectMuseDelivery(folder),/不合约/);
  x.path=path; x.id="character:lin_qiao"; await rewrite();
  await assert.rejects(inspectMuseDelivery(folder),/未知/);
  x.id="ambient:new_york"; await rewrite();
  await writeFile(join(folder,"foreign.js"),"not executed");
  await assert.rejects(inspectMuseDelivery(folder),/未登记文件/);
  await rm(join(folder,"foreign.js"));
  await symlink(join(folder,"muse-delivery.json"),join(folder,"outside.json"));
  await assert.rejects(inspectMuseDelivery(folder),/拒绝链接/);
});
test("rejects mislabeled bytes and absent commercial rights",async t=>{
  const {folder,x,rewrite}=await fixture(t,"character:davis");
  assert.match((await inspectMuseDelivery(folder)).assets[0].reason,/GLB/);
  x.provenance.commercialUseAllowed=false; await rewrite();
  assert.match((await inspectMuseDelivery(folder)).assets[0].reason,/商用/);
});
