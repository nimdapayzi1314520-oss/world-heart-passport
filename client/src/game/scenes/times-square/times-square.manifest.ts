/** Day 1 Midtown：可移动的纽约霓虹街道；背景插画已锁定，角色与局部道具仍可替换。 */
import { dayOnePreview } from "../../DayOnePreview";
import { buildMidtownStreet } from "./MidtownStreet";
import { buildMidtownPlaza } from "./MidtownPlaza";
import { ASSETS } from "../../assets";
import type { SceneManifest } from "../SceneManifest";

const crowd = [
  [-13, 0, 8], [-9, 0, -1], [-5, 0, 10], [3, 0, 8], [7, 0, -4], [14, 0, 12.7], [15, 0, -2], [10, 0, -7],
].map(([x, y, z], index) => ({ id: `square_crowd_${index}`, position: { x, y, z }, assetStatus: "DEV_PROXY" as const, cullDistance: 22 }));

const obstacles = [
  ...[-13, 13].map((x, index) => ({ id: `taxi_block_${index}`, bounds: { minX: x - .78, maxX: x + .78, minZ: -.1, maxZ: 2.9 } })),
  { id: "davis_block", bounds: { minX: -2.05, maxX: -.95, minZ: -7.75, maxZ: -6.65 } },
  { id: "west_facade", bounds: { minX: -20, maxX: -17.25, minZ: -3.5, maxZ: 13.5 } },
  { id: "east_facade", bounds: { minX: 17.25, maxX: 20, minZ: -3.5, maxZ: 13.5 } },
  { id: "coordinate_stand", bounds: { minX: 6.65, maxX: 7.75, minZ: 8.825, maxZ: 9.175 } },
];

export const timesSquareManifest: SceneManifest = {
  sceneId: "times_square_day1", stage: "times_square", version: "m2.1",
  environmentAssets: ["LOCKED_FORMAL_MIDTOWN_STREET_PANORAMA"], formalAssets: ["FORMAL_DAVIS_RIG", "FORMAL_TIMES_SQUARE_DAY1_SCENE"], devProxyAssets: ["DEV_PROXY_DAVIS", "DEV_PROXY_NPC", "DEV_PROXY_STREET_PROPS", "DEV_PROXY_CITY_COORDINATE_STAND"],
  playerSpawn: { x: 0, y: 0, z: 16 }, bounds: { minX: -20, maxX: 20, minZ: -10, maxZ: 18 },
  npcSpawns: [{ id: "davis", position: { x: -1.5, y: 0, z: -7.2 }, assetStatus: "DEV_PROXY", cullDistance: 32 }, ...crowd],
  interactionNodes: [{ id: "city_coordinate", position: { x: 7.2, y: 0, z: 9 }, radius: 2.6, mode: "CONTEXTUAL", requiredStoryFlags: ["arrivalIntroComplete"] }, { id: "hotel", position: { x: 16.2, y: 0, z: 7.2 }, radius: 2.8, mode: "CONTEXTUAL", requiredStoryFlags: ["met_davis_day1"] }],
  triggerVolumes: [{ id: "davis_day1_first_encounter_trigger", position: { x: -1.5, y: 0, z: -4.8 }, radius: 2.9, mode: "CONTEXTUAL", requiredStoryFlags: ["arrivalIntroComplete"] }],
  colliders: [{ id: "times_square_bounds", bounds: { minX: -20, maxX: 20, minZ: -10, maxZ: 18 } }, ...obstacles],
  navigation: { mode: "ENGINEERING_BOUNDS", bounds: { minX: -20, maxX: 20, minZ: -10, maxZ: 18 }, slopeLimitDegrees: 28, blockedZones: obstacles.map(({ bounds }) => bounds), routeNodes: [{ id: "harbor_arrival", position: { x: 0, y: 0, z: 16 }, label: "Harbor Route" }, { id: "city_coordinate", position: { x: 7.2, y: 0, z: 9 }, label: "City Coordinate" }, { id: "davis_zone", position: { x: -1.5, y: 0, z: -4.8 }, label: "Filming Area" }, { id: "hotel_route", position: { x: 16.2, y: 0, z: 7.2 }, label: "Heartline Hotel" }] },
  cameraVolumes: [{ id: "times_square_camera", bounds: { minX: -20, maxX: 20, minZ: -10, maxZ: 18 } }], lightingPreset: "times_square_evening", audioZones: [{ id: "times_square_ambient", status: "MISSING_FORMAL" }],
  transitions: [{ id: "hotel_route", targetStage: "hotel_lobby", requiredStoryFlags: ["met_davis_day1"] }], storyRequirements: [], storyEffects: ["met_davis_day1"],
  performanceBudget: { drawCalls: 180, triangles: 180000, characterCount: 12, lights: 6, shadowCasters: 10, textureMemoryMb: 160, activeNpcCount: 8, sceneLoadTimeMs: 2500, targetFps: 60 },
  buildDevProxy: (ctx) => {
    const preview = dayOnePreview();
    const sidewalk = ctx.material("square_sidewalk", "#202B33");
    const graphite = ctx.material("square_graphite", "#111A25");
    const roadMark = ctx.material("square_road_mark", "#D0B875", "#756045");
    const crosswalk = ctx.material("square_crosswalk", "#8E9698");
    const building = ctx.material("square_building_frame", "#212B3B");
    const warm = ctx.material("square_warm_storefront", "#B46648", "#7C3C31");
    const neon = ctx.material("square_neon_frame", "#A75EA4", "#6F376F");
    const windowBlue = ctx.material("square_window_blue", "#263E55", "#355D78");
    const windowGold = ctx.material("square_window_gold", "#655238", "#A9824B");
    const rubber = ctx.material("taxi_rubber", "#111419");
    ctx.ground("square_sidewalk", 54, preview ? 62 : 46, sidewalk);
    ctx.box("square_road", [0, -.03, 1.8], [54, .12, 7.2], graphite);
    if (preview) {
      buildMidtownStreet(ctx);
      buildMidtownPlaza(ctx);
    } else {
      for (let x = -12; x <= 12; x += 3) ctx.box(`crosswalk_${x}`, [x, .04, 5.55], [1.2, .025, 1.65], crosswalk);
      const cityBackdrop = ctx.textured("midtown_street_panorama", ASSETS.midtownStreetPanorama, true, true);
      ctx.plane("midtown_street_panorama", [0, 10.4, -14.4], 53, 26.5, cityBackdrop);
      // 两侧街墙由连续体量、窗格、檐口与店面组成；远景图只承担城市纵深。
      [-23, -18.8, 18.8, 23].forEach((x, index) => {
        const height = 7 + (index % 2) * 2.4;
        ctx.box(`street_frame_${x}`, [x, height / 2, 5], [3.1, height, 17], building);
        ctx.box(`street_frame_store_${x}`, [x, 1.35, -1.4], [2.6, 2.4, .32], index % 2 ? warm : neon);
        const innerX = x < 0 ? x + 1.57 : x - 1.57;
        for (let z = -1; z <= 11; z += 2.55) {
          for (let y = 3.2; y < height - .5; y += 1.65) {
            ctx.box(`facade_window_${x}_${y}_${z}`, [innerX, y, z], [.08, .82, 1.35], (Math.round(y + z + index) % 3) ? windowBlue : windowGold);
          }
        }
        ctx.box(`street_cornice_${x}`, [innerX, height - .3, 5], [.14, .24, 17.2], roadMark);
      });
    }
    for (let z = -6; z <= 10; z += 7) { ctx.streetLamp(-18, z); ctx.streetLamp(18, z); }
    // Explicit DEV_PROXY prop: it grounds the interaction but is not a formal environment asset.
    ctx.box("city_coordinate_stand", [7.2, 1.05, 9], [1.1, 1.9, .35], graphite);
    ctx.box("city_coordinate_note", [7.2, 1.32, 8.79], [.8, 1.05, .03], roadMark);
    if (preview) {
      ctx.box("coordinate_map_frame", [7.2, 1.14, 9.18], [.95, 1.48, .04], roadMark);
      ctx.box("coordinate_map_panel", [7.2, 1.14, 9.21], [.89, 1.4, .03], windowBlue);
      ctx.box("coordinate_map_line", [7.2, 1.24, 9.24], [.64, .06, .02], windowGold);
      ctx.box("coordinate_map_route", [7.04, 1.08, 9.24], [.05, .82, .02], windowGold);
      ctx.sphere("coordinate_map_dot", [7.04, 1.24, 9.25], .15, neon);
    }
    for (const x of [-13, 13]) {
      const taxi = ctx.node(`taxi_${x}`, [x, 0, 1.4]);
      const yellow = ctx.material(`taxi_mat_${x}`, "#D6A433", "#3A2910");
      const glass = ctx.material(`taxi_glass_${x}`, "#283641", "#102330");
      ctx.box(`taxi_body_${x}`, [0, .42, 0], [1.55, .46, 3], yellow, taxi);
      ctx.box(`taxi_hood_${x}`, [0, .65, -1.02], [1.4, .17, .75], yellow, taxi);
      ctx.box(`taxi_cabin_${x}`, [0, .83, .18], [1.12, .5, 1.48], glass, taxi);
      ctx.box(`taxi_roof_${x}`, [0, 1.1, .18], [1.18, .08, 1.55], yellow, taxi);
      [-.7, .7].forEach((wheelX) => [-.92, .92].forEach((wheelZ) => ctx.cylinder(`taxi_wheel_${x}_${wheelX}_${wheelZ}`, [wheelX, .27, wheelZ], .15, .3, rubber, taxi, [0, 0, Math.PI / 2])));
      ctx.box(`taxi_light_${x}`, [0, 1.2, .1], [.44, .13, .24], roadMark, taxi);
    }
  },
};
