/** M3.0：正式资产导入器不能把无槽位或缺失文件伪装成已加载。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { day1PublicManifestAllowsFormalAsset, isHtmlFallbackResponse, preflightDay1FormalSource, tryLoadFormalAsset, validateFormalAssetCandidate } from "../src/game/FormalAssetLoader";
import { findFormalAssetSlot } from "../src/game/AssetReplacementResolver";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";

const runtime = globalThis as typeof globalThis & { WHP_ASSET_BASE_URL?: string };

afterEach(() => {
  delete runtime.WHP_ASSET_BASE_URL;
  vi.restoreAllMocks();
});

describe("M3.0 formal asset loader", () => {
  it("classifies Vite's HTML fallback as a missing formal GLB rather than a parser error", () => {
    const headers = new Headers({ "content-type": "text/html; charset=utf-8" });
    expect(isHtmlFallbackResponse({ ok: true, status: 200, headers })).toBe(true);
    expect(isHtmlFallbackResponse({ ok: true, status: 200, headers: new Headers({ "content-type": "model/gltf-binary" }) })).toBe(false);
    expect(isHtmlFallbackResponse({ ok: false, status: 404, headers })).toBe(false);
  });

  it("does not let a stale public GLB bypass accepted-only Day 1 synchronization", () => {
    const manifest = { assets: [{ id: "heartline_lobby", relative: "assets/3d/scenes/heartline_lobby.glb", formalAssetReady: false }] };
    expect(day1PublicManifestAllowsFormalAsset(manifest, "heartline_lobby", "assets/3d/scenes/heartline_lobby.glb")).toBe(false);
    expect(day1PublicManifestAllowsFormalAsset({ assets: [{ ...manifest.assets[0], formalAssetReady: true }] }, "heartline_lobby", "assets/3d/scenes/heartline_lobby.glb")).toBe(true);
    expect(day1PublicManifestAllowsFormalAsset({ assets: [{ ...manifest.assets[0], formalAssetReady: true }] }, "heartline_room", "assets/3d/scenes/heartline_room.glb")).toBe(false);
  });

  it("returns an explicit missing-slot state without importing arbitrary paths", async () => {
    const engine = new NullEngine(); const scene = new Scene(engine); const parent = new TransformNode("parent", scene);
    await expect(tryLoadFormalAsset(scene, parent, "unknown_slot")).resolves.toEqual({ slotId: "unknown_slot", status: "missing_slot", formalAssetReady: false, readiness: "MISSING", loadedMeshCount: 0, detectedAnimations: [] });
    scene.dispose(); engine.dispose();
  });

  it("uses the cloud source manifest gate without requiring a generated local public manifest", async () => {
    runtime.WHP_ASSET_BASE_URL = "https://cdn.example.test/world-heart";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200, headers: { "content-type": "model/gltf-binary" } }));
    await expect(preflightDay1FormalSource("butler_study", "https://cdn.example.test/world-heart/assets/3d/scenes/butler_study.glb")).resolves.toEqual({ state: "PASS" });
  });

  it("rejects a character file without the agreed animation clips while accepting a complete candidate", () => {
    const player = findFormalAssetSlot("player_rig");
    expect(player).toBeTruthy();
    const validPlayer = { meshCount: 1, animationGroupNames: ["idle", "walk", "run", "interact", "dialogue"], nodeNames: ["M3_5_PLAYER_ROOT"], missingMaterialMeshNames: [], unresolvedTextureNames: [], skeletonCount: 1, skinnedMeshCount: 1, boundingDiagonal: 1.9, rootScale: { x: 1, y: 1, z: 1 }, upDot: 1, forwardDot: 1 };
    expect(validateFormalAssetCandidate(player!, { ...validPlayer, animationGroupNames: ["Idle", "Walk"] })).toContain("缺少动作组：Run、Interact、Dialogue");
    expect(validateFormalAssetCandidate(player!, validPlayer)).toEqual([]);
    const harbor = findFormalAssetSlot("new_york_harbor_day1");
    expect(validateFormalAssetCandidate(harbor!, { meshCount: 0, animationGroupNames: [] })).toContain("网格数不足（需要至少 12 个）");
  });

  it("requires the M3.5 Times Square hierarchy, materials, textures, scale and axes before it is formal-ready", () => {
    const square = findFormalAssetSlot("times_square_day1");
    expect(square).toBeTruthy();
    const validSquare = { meshCount: 8, animationGroupNames: [], nodeNames: ["M3_5_TIMES_SQUARE_ROOT", "walkable_ground", "collision_static", "davis_anchor", "player_spawn", "camera_bounds", "interaction_davis", "navmesh"], missingMaterialMeshNames: [], unresolvedTextureNames: [], boundingDiagonal: 96, rootScale: { x: 1, y: 1, z: 1 }, upDot: 1, forwardDot: 1 };
    expect(validateFormalAssetCandidate(square!, validSquare)).toEqual([]);
    expect(validateFormalAssetCandidate(square!, { ...validSquare, unresolvedTextureNames: ["shop_sign_baseColor"], forwardDot: 0 })).toEqual(["纹理未就绪：shop_sign_baseColor", "Forward 轴不符合 -Z 约定"]);
  });
});
