/** 旅行书房：开场全景已锁定，护照与地球仪保持唯一可交互单例。 */
import { ASSETS } from "../../assets";
import { CANONICAL_EMBLEM_URL, CANONICAL_PASSPORT_TITLE_DECAL_URL } from "../../BrandIdentity";
import type { SceneManifest } from "../SceneManifest";

export const studyManifest: SceneManifest = {
  sceneId: "butler_travel_study",
  stage: "study",
  version: "m2.1",
  environmentAssets: ["LOCKED_FORMAL_TRAVEL_STUDY_PANORAMA"],
  formalAssets: ["FORMAL_BUTLER_STUDY_SCENE"],
  devProxyAssets: ["DEV_PROXY_STUDY_PROPS", "DEV_PROXY_GLOBE", "DEV_PROXY_PASSPORT"],
  playerSpawn: { x: 0, y: 0, z: 4.7 },
  bounds: { minX: -7.6, maxX: 7.6, minZ: -5.3, maxZ: 6 },
  npcSpawns: [],
  interactionNodes: [
    { id: "passport", position: { x: 0.2, y: 0, z: -1.4 }, radius: 2.1, mode: "CONTEXTUAL", requiredStoryFlags: [] },
    { id: "globe", position: { x: 2.7, y: 0, z: -0.8 }, radius: 2.4, mode: "CONTEXTUAL", requiredStoryFlags: ["passportReceived"] },
  ],
  triggerVolumes: [],
  colliders: [{ id: "study_bounds", bounds: { minX: -7.6, maxX: 7.6, minZ: -5.3, maxZ: 6 } }],
  navigation: { mode: "ENGINEERING_BOUNDS", bounds: { minX: -7.6, maxX: 7.6, minZ: -5.3, maxZ: 6 } },
  cameraVolumes: [{ id: "study_camera", bounds: { minX: -7.6, maxX: 7.6, minZ: -5.3, maxZ: 6 } }],
  lightingPreset: "study_warm",
  audioZones: [{ id: "study_ambient", status: "MISSING_FORMAL" }],
  transitions: [{ id: "new_york_arrival", targetStage: "arrival_cg", requiredStoryFlags: ["globeActivated"] }],
  storyRequirements: [],
  storyEffects: ["passportReceived", "globeActivated"],
  performanceBudget: { drawCalls: 120, triangles: 90000, characterCount: 1, lights: 4 },
  singletonEntities: ["passport", "globe"],
  buildDevProxy: (ctx) => {
    const floor = ctx.material("study_floor", "#3A2B2C");
    const warm = ctx.material("study_warm", "#AA8055", "#8A603A");
    const gold = ctx.material("study_gold", "#C8A46B", "#6F5525");
    const wood = ctx.material("study_dark_walnut", "#563D30");
    ctx.ground("study_floor", 18, 14, floor);
    ctx.plane("travel_study_panorama", [0, 4.8, -6.88], 18, 9.1, ctx.textured("travel_study_panorama", ASSETS.travelStudyPanorama, true, true));
    for (let x = -7; x <= 7; x += 2.1) {
      ctx.box(`bookcase_${x}`, [x, 2.3, -6.45], [1.6, 4.6, .45], wood);
      for (let y = .9; y < 4; y += .8) ctx.box(`shelf_${x}_${y}`, [x, y, -6.1], [1.25, .07, .15], warm);
    }
    ctx.box("study_sofa", [-3.5, .7, 1.1], [4.8, 1.3, 1.6], ctx.material("study_berry", "#552A38"));
    ctx.box("study_table", [1.2, .8, -1.6], [5, .25, 2], ctx.material("study_table", "#624437"));

    const globeRoot = ctx.node("canonical_globe_root", [2.7, 0, -1.6]);
    globeRoot.metadata = { assetStatus: "DEV_PROXY", canonicalEntityId: "globe", singleton: true };
    const globeBase = ctx.cylinder("canonical_globe_stand_base", [0, .16, 0], .24, 1.05, wood, globeRoot);
    const globeStem = ctx.cylinder("canonical_globe_stand_stem", [0, .73, 0], .92, .18, gold, globeRoot);
    const globeEarth = ctx.sphere("canonical_globe_earth", [0, 1.7, 0], 1.5, ctx.material("globe_earth_mat", "#315C6C", "#122D38"), globeRoot);
    const globeRing = ctx.torus("canonical_globe_stand_ring", [0, 1.7, 0], 1.62, .07, gold, [Math.PI / 2.55, 0, 0], globeRoot);
    globeBase.metadata = globeStem.metadata = globeRing.metadata = { canonicalEntityId: "globe", canonicalRole: "GLOBE_STAND", rotatesOnActivation: false };
    globeEarth.metadata = { canonicalEntityId: "globe", canonicalRole: "GLOBE_EARTH", rotatesOnActivation: true };

    const passportRoot = ctx.node("canonical_passport_root", [.2, 1.02, -1.6]);
    passportRoot.metadata = { assetStatus: "DEV_PROXY", canonicalEntityId: "passport", singleton: true, canonicalBrandId: "world-heart-passport-emblem-v1" };
    ctx.box("canonical_passport_page_block", [0, 0, 0], [.60, .08, .86], ctx.material("passport_pages", "#D8CCB5"), passportRoot);
    ctx.box("canonical_passport_navy_cover", [0, .055, 0], [.64, .055, .90], ctx.material("passport_deep_navy", "#0D1B2A"), passportRoot);
    ctx.box("canonical_passport_gold_border_top", [0, .087, -.405], [.54, .01, .025], gold, passportRoot);
    ctx.box("canonical_passport_gold_border_bottom", [0, .087, .405], [.54, .01, .025], gold, passportRoot);
    ctx.box("canonical_passport_gold_border_left", [-.27, .087, 0], [.025, .01, .79], gold, passportRoot);
    ctx.box("canonical_passport_gold_border_right", [.27, .087, 0], [.025, .01, .79], gold, passportRoot);
    const emblem = ctx.plane("canonical_passport_emblem", [0, .095, -.12], .33, .33, ctx.textured("canonical_passport_emblem", CANONICAL_EMBLEM_URL, true), [Math.PI / 2, 0, 0], passportRoot);
    emblem.metadata = { canonicalEntityId: "passport", canonicalRole: "PASSPORT_EMBLEM", canonicalBrandId: "world-heart-passport-emblem-v1" };
    const title = ctx.plane("canonical_passport_title", [0, .096, .24], .52, .18, ctx.textured("canonical_passport_title", CANONICAL_PASSPORT_TITLE_DECAL_URL, true), [Math.PI / 2, 0, 0], passportRoot);
    title.metadata = { canonicalEntityId: "passport", canonicalRole: "RUNTIME_VECTOR_TITLE" };
  },
};
