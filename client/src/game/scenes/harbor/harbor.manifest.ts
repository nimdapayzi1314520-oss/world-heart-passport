/** M3.0：纽约港真实XZ码头模板；远景图仅辅助天际线，码头与路线均由Babylon网格组成。 */
import { dayOnePreview } from "../../DayOnePreview";
import { ASSETS } from "../../assets";
import type { SceneManifest } from "../SceneManifest";
import { buildHarborPromenade } from "./HarborPromenade";

const obstacles = [
  { id: "water_edge", bounds: { minX: -19, maxX: 19, minZ: -6, maxZ: -5.2 } },
  { id: "ferry_block", bounds: { minX: -12.2, maxX: -5.8, minZ: -6, maxZ: -3.6 } },
  ...[-12, -5, 5].map((x, index) => ({ id: `bench_block_${index}`, bounds: { minX: x - 1.2, maxX: x + 1.2, minZ: 7.45, maxZ: 8.15 } })),
  ...[[-15, 4.8], [0, 5.4], [9, 10.2]].map(([x, z], i) => ({ id: `planter_${i}`, bounds: { minX: x - .75, maxX: x + .75, minZ: z - .57, maxZ: z + .57 } })),
  { id: "info_stand", bounds: { minX: 10.725, maxX: 11.875, minZ: 6.025, maxZ: 6.375 } },
  { id: "ramp", bounds: { minX: -6.75, maxX: -3.85, minZ: -3.325, maxZ: -2.275 } },
  ...[-18, 18].map(x => ({ id: `pavilion_${x}`, bounds: { minX: x - 1.1, maxX: x + 1.1, minZ: -4.95, maxZ: -2.45 } })),
  ...[13.7, 16.3].map(x => ({ id: `arch_${x}`, bounds: { minX: x - .08, maxX: x + .08, minZ: 3.92, maxZ: 4.08 } })),
  ...[-17, 17].flatMap(x => [-1, 4.5, 10].map(z => ({ id: `lamp_${x}_${z}`, bounds: { minX: x - .1, maxX: x + .1, minZ: z - .1, maxZ: z + .1 } }))),
];

export const harborManifest: SceneManifest = {
  sceneId: "new_york_harbor_day1", stage: "harbor", version: "m2.1", environmentAssets: ["LOCKED_FORMAL_HARBOR_PANORAMA"], formalAssets: ["FORMAL_NEW_YORK_HARBOR_DAY1_SCENE"], devProxyAssets: ["DEV_PROXY_HARBOR_PROPS"],
  playerSpawn: { x: 0, y: 0, z: 9 }, bounds: { minX: -19, maxX: 19, minZ: -6, maxZ: 13 }, npcSpawns: [],
  interactionNodes: [{ id: "harbor_imprint", position: { x: 11.3, y: 0, z: 6.2 }, radius: 2.6, mode: "CONTEXTUAL", requiredStoryFlags: ["arrivalIntroComplete"] }, { id: "manhattan", position: { x: 15, y: 0, z: 4 }, radius: 2.7, mode: "CONTEXTUAL", requiredStoryFlags: ["arrivalIntroComplete"] }], triggerVolumes: [],
  colliders: [{ id: "harbor_bounds", bounds: { minX: -19, maxX: 19, minZ: -6, maxZ: 13 } }, ...obstacles],
  navigation: { mode: "ENGINEERING_BOUNDS", bounds: { minX: -19, maxX: 19, minZ: -6, maxZ: 13 }, slopeLimitDegrees: 28, blockedZones: obstacles.map(({ bounds }) => bounds), routeNodes: [{ id: "arrival_dock", position: { x: 0, y: 0, z: 9 }, label: "Arrival Dock" }, { id: "ferry_berth", position: { x: -9, y: 0, z: -2.8 }, label: "Ferry Berth" }, { id: "harbor_imprint", position: { x: 11.3, y: 0, z: 6.2 }, label: "Harbor Imprint" }, { id: "manhattan_route", position: { x: 15, y: 0, z: 4 }, label: "Manhattan Route" }] },
  cameraVolumes: [{ id: "harbor_camera", bounds: { minX: -19, maxX: 19, minZ: -6, maxZ: 13 } }], lightingPreset: "harbor_golden_hour", audioZones: [{ id: "harbor_ambient", status: "MISSING_FORMAL" }], transitions: [{ id: "manhattan_route", targetStage: "times_square", requiredStoryFlags: ["arrivalIntroComplete"] }], storyRequirements: ["arrivalIntroComplete"], storyEffects: [],
  performanceBudget: { drawCalls: 140, triangles: 120000, characterCount: 1, lights: 3, shadowCasters: 8, textureMemoryMb: 100, activeNpcCount: 0, sceneLoadTimeMs: 1800, targetFps: 60 },
  buildDevProxy: (ctx) => {
    if (dayOnePreview()) return buildHarborPromenade(ctx);
    const pier = ctx.material("harbor_pier_mat", "#28343C"); const graphite = ctx.material("harbor_graphite", "#1B222A"); const route = ctx.material("harbor_route", "#C8A46B", "#5A4125"); const wood = ctx.material("harbor_bench_wood", "#5A4538"); const plank = ctx.material("harbor_plank_line", "#3B4950"); const railMetal = ctx.material("harbor_railing_metal", "#A1ADB2", "#29343A");
    ctx.ground("harbor_pier", 44, 30, pier);
    for (let z = -4.5; z <= 13; z += .82) ctx.box(`harbor_plank_${z}`, [0, .015, z], [44, .025, .035], plank);
    ctx.box("harbor_water", [0, -.2, -17], [54, .25, 10], ctx.material("harbor_water", "#16364A", "#0C2432"));
    ctx.plane("harbor_horizon", [0, 7, -21.5], 52, 18, ctx.textured("harbor_panorama", ASSETS.harborPanorama, true, true));
    for (let x = -19; x <= 19; x += 3.2) { ctx.box(`harbor_rail_${x}`, [x, .82, -5.25], [2.7, .08, .1], railMetal); ctx.box(`harbor_rail_post_${x}`, [x, .52, -5.25], [.08, .62, .1], railMetal); ctx.cylinder(`bollard_${x}`, [x, .35, -5.0], .7, .22, graphite); }
    // Low side pavilions keep the skyline unobstructed and anchor the playable pier.
    for (const x of [-18, 18]) { ctx.box(`harbor_pavilion_${x}`, [x, 1.15, -3.7], [2.2, 2.2, 2.5], ctx.material(`harbor_pavilion_mat_${x}`, "#344550")); ctx.box(`harbor_pavilion_glass_${x}`, [x < 0 ? x + 1.12 : x - 1.12, 1.2, -3.7], [.05, 1.45, 1.6], ctx.material(`harbor_pavilion_glow_${x}`, "#6D7E82", "#344D53")); }
    const ferryWhite = ctx.material("ferry_mat", "#D6D2C6");
    const ferryGlass = ctx.material("ferry_glass", "#243946", "#132C39");
    ctx.box("ferry_hull", [-9, .72, -6.15], [6.4, 1.05, 1.45], ferryWhite);
    ctx.box("ferry_deck", [-9, 1.4, -6.15], [4.9, .42, 1.3], ferryWhite);
    ctx.box("ferry_cabin", [-9.3, 1.95, -6.15], [3.55, .72, 1.08], ferryGlass);
    for (let x = -10.6; x <= -8; x += .85) ctx.box(`ferry_window_${x}`, [x, 1.98, -5.59], [.48, .38, .04], ferryGlass);
    ctx.cylinder("ferry_stack", [-10.6, 2.55, -6.15], .65, .22, graphite);
    ctx.box("boarding_ramp", [-5.3, .28, -2.8], [2.9, .18, 1.05], ctx.material("ramp_mat", "#50606A"));
    for (let z = -1; z <= 10; z += 5.5) { ctx.streetLamp(-17, z); ctx.streetLamp(17, z); }
    ctx.box("manhattan_route_marker", [15, .04, 4], [1.25, .035, 2.2], route);
    [[2, 9], [4, 9], [6, 9], [8, 8.1], [10, 7.4], [12, 7.1], [13.7, 5.8]].forEach(([x, z], i) => ctx.box(`harbor_route_inlay_${i}`, [x, .035, z], [1.05, .025, .08], route));
    [[-12, 7.8], [-5, 7.8], [5, 7.8]].forEach(([x, z], index) => {
      [-.22, 0, .22].forEach((offset, slat) => ctx.box(`harbor_bench_${index}_seat_${slat}`, [x, .58, z + offset], [2.2, .09, .16], wood));
      [0, .2, .4].forEach((offset, slat) => ctx.box(`harbor_bench_${index}_back_${slat}`, [x, .82 + offset, z + .3], [2.2, .1, .1], wood));
      [-.82, .82].forEach((legX) => ctx.box(`harbor_bench_${index}_leg_${legX}`, [x + legX, .3, z], [.1, .5, .45], graphite));
    });
    const planter = ctx.material("harbor_planter_walnut", "#4D3C34"); const foliage = ctx.material("harbor_foliage", "#294C3C", "#132C22");
    [[-15, 4.8], [0, 5.4], [9, 10.2]].forEach(([x, z], index) => { ctx.box(`harbor_planter_${index}`, [x, .42, z], [1.35, .72, 1.0], planter); ctx.box(`harbor_planter_lip_${index}`, [x, .82, z], [1.5, .1, 1.14], route); [-.32, .32].forEach((offset, leaf) => ctx.sphere(`harbor_planter_leaf_${index}_${leaf}`, [x + offset, 1.35, z], .82, foliage)); });
    [-16.2, 16.2].forEach((x, index) => { ctx.box(`harbor_wayfinding_post_${index}`, [x, 1.3, 1.8], [.12, 2.4, .12], graphite); ctx.box(`harbor_wayfinding_panel_${index}`, [x, 2.05, 1.8], [1.5, .62, .1], route); });
    ctx.box("manhattan_route_arch_left", [13.7, 1.55, 4], [.16, 3.1, .16], route); ctx.box("manhattan_route_arch_right", [16.3, 1.55, 4], [.16, 3.1, .16], route); ctx.box("manhattan_route_arch_top", [15, 3.05, 4], [2.8, .16, .16], route);
    ctx.box("harbor_info_stand", [11.3, 1.05, 6.2], [1.15, 1.9, .35], graphite); ctx.box("harbor_info_glow", [11.3, 1.32, 5.99], [.84, 1.1, .03], route);
  },
};
