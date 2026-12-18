import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { expect, it } from "vitest";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { createNineLeadCandidate } from "../client/src/v3/three/NineLeadCandidate";

it("creates differentiated clearly non-formal models for nine canonical leads and releases all resources", () => {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const signatures = new Set();
  const markers = new Set();
  for (const lead of NINE_LEADS) {
    const {root,metadata,dispose} = createNineLeadCandidate(scene,lead.id);
    expect(metadata).toMatchObject({ leadId:lead.id, name:lead.localizedName,status:"DEV_PREVIEW_NOT_FORMAL",rig:"none" });
    const bounds = root.getHierarchyBoundingVectors();
    expect(bounds.max.y).toBeGreaterThan(1.6);
    expect(Math.abs(bounds.min.y)).toBeLessThan(.02);
    const meshes = root.getChildMeshes();
    expect(meshes.length).toBeGreaterThan(20);
    signatures.add([bounds.max.x.toFixed(3),bounds.max.y.toFixed(3),meshes.length].join(":"));
    markers.add(metadata.wardrobeMarker);
    dispose();
    dispose();
    expect(scene.meshes.length).toBe(0);
    expect(scene.materials.length).toBe(0);
    expect(scene.transformNodes.length).toBe(0);
  }
  expect(markers.size).toBe(9);
  expect(signatures.size).toBe(9);
  expect(() => createNineLeadCandidate(scene,"linqiao")).toThrow("Unknown candidate lead");
  scene.dispose();
  engine.dispose();
});
