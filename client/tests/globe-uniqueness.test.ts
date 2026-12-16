/** M2.1：旅行书房只定义一个权威地球仪实体，纽约抵达序列不生成第二个。 */
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { activeCanonicalGlobeEarths, rotateCanonicalGlobeEarth } from "../src/game/StudyCanonicalRuntime";
import { createDevProxyContext } from "../src/game/WorldFactory";
import { studyManifest } from "../src/game/scenes/study/study.manifest";

describe("globe uniqueness", () => {
  it("declares exactly one canonical globe singleton", () => {
    expect(studyManifest.singletonEntities?.filter((id) => id === "globe")).toEqual(["globe"]);
    expect(studyManifest.interactionNodes.filter((node) => node.id === "globe")).toHaveLength(1);
  });

  it("builds one Earth sphere and rotates it without moving or duplicating the stand", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const root = new TransformNode("study_proxy_test", scene);
    const proxy = createDevProxyContext(scene, root);
    studyManifest.buildDevProxy(proxy);
    const globeRoots = root.getDescendants(false).filter((node) => node.metadata?.canonicalEntityId === "globe" && node.metadata?.singleton === true);
    const earths = activeCanonicalGlobeEarths(root);
    const stands = root.getDescendants(false).filter((node) => node.metadata?.canonicalRole === "GLOBE_STAND");
    const standRotations = stands.map((node) => ({ euler: node.rotation.asArray(), quaternion: node.rotationQuaternion?.asArray() ?? null }));
    const nodeCount = root.getDescendants(false).length;
    const beforeEarth = earths[0].rotationQuaternion?.asArray() ?? earths[0].rotation.asArray();

    expect(globeRoots).toHaveLength(1);
    expect(earths).toHaveLength(1);
    expect(stands.length).toBeGreaterThanOrEqual(3);
    expect(rotateCanonicalGlobeEarth(root, Math.PI / 2)).toBe(true);
    const afterEarth = earths[0].rotationQuaternion?.asArray() ?? earths[0].rotation.asArray();
    expect(afterEarth).not.toEqual(beforeEarth);
    expect(root.getDescendants(false)).toHaveLength(nodeCount);
    expect(stands.map((node) => ({ euler: node.rotation.asArray(), quaternion: node.rotationQuaternion?.asArray() ?? null }))).toEqual(standRotations);

    proxy.dispose();
    root.dispose(false, true);
    scene.dispose();
    engine.dispose();
  });
});
