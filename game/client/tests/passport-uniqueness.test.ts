/** M2.1：旅行书房只定义一个权威护照实体。 */
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { CANONICAL_EMBLEM_URL, CANONICAL_PASSPORT_TITLE_DECAL_URL } from "../src/game/BrandIdentity";
import { createDevProxyContext } from "../src/game/WorldFactory";
import { studyManifest } from "../src/game/scenes/study/study.manifest";

describe("passport uniqueness", () => {
  it("declares exactly one canonical passport singleton", () => {
    expect(studyManifest.singletonEntities?.filter((id) => id === "passport")).toEqual(["passport"]);
    expect(studyManifest.interactionNodes.filter((node) => node.id === "passport")).toHaveLength(1);
  });

  it("uses one canonical emblem and runtime-vector titles on the navy/gold proxy cover", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode("study_proxy_test", scene);
    const proxy = createDevProxyContext(scene, root);
    studyManifest.buildDevProxy(proxy);
    const passportRoots = root.getDescendants(false).filter((node) => node.metadata?.canonicalEntityId === "passport" && node.metadata?.singleton === true);
    const emblems = root.getDescendants(false).filter((node) => node.metadata?.canonicalRole === "PASSPORT_EMBLEM");
    const titles = root.getDescendants(false).filter((node) => node.metadata?.canonicalRole === "RUNTIME_VECTOR_TITLE");
    const emblemTexture = scene.getMeshByName("canonical_passport_emblem")?.material?.getActiveTextures()[0];
    const titleTexture = scene.getMeshByName("canonical_passport_title")?.material?.getActiveTextures()[0];
    const cover = scene.getMeshByName("canonical_passport_navy_cover");

    expect(passportRoots).toHaveLength(1);
    expect(emblems).toHaveLength(1);
    expect(titles).toHaveLength(1);
    expect(emblemTexture?.url).toBe(CANONICAL_EMBLEM_URL);
    expect(titleTexture?.url).toBe(CANONICAL_PASSPORT_TITLE_DECAL_URL);
    expect(cover?.material?.name).toBe("passport_deep_navy");
    expect(passportRoots[0].metadata?.canonicalBrandId).toBe("world-heart-passport-emblem-v1");

    proxy.dispose();
    root.dispose(false, true);
    scene.dispose();
    engine.dispose();
  });
});
