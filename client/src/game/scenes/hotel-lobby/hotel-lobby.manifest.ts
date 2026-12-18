/** Heartline Hotel Lobby：正式候选未晋级时，R2 使用完整低内存建筑代理，不把全景图当作室内墙面。 */
import { dayOnePreview } from "../../DayOnePreview";
import { ASSETS } from "../../assets";
import type { SceneManifest } from "../SceneManifest";
import { buildHeartlineReception } from "./HeartlineReception";

const localTour = dayOnePreview();
const planters = [[-8.4, 5.6], [8.4, 5.6], [-8.4, -4.5]];
const obstacles = [
  { id: "front_desk_block", bounds: localTour ? { minX: -3.07, maxX: 3.07, minZ: -2.98, maxZ: -1.62 } : { minX: -3.8, maxX: 3.8, minZ: -3.1, maxZ: -1.45 } },
  ...(localTour ? [
    { id: "lift_doors", bounds: { minX: 5.07, maxX: 9.33, minZ: -6.8, maxZ: -5.32 } },
    { id: "reception_gallery", bounds: { minX: -4.51, maxX: 4.51, minZ: -6.8, maxZ: -5.37 } },
    { id: "rear_wall", bounds: { minX: -10, maxX: 10, minZ: -6.8, maxZ: -6.25 } },
    { id: "window_sill", bounds: { minX: 9.59, maxX: 10, minZ: -6.8, maxZ: 8.8 } },
    ...planters.map(([x, z], i) => ({ id: "plant_" + i, bounds: { minX: x - .36, maxX: x + .36, minZ: z - .36, maxZ: z + .36 } })),
  ] : []),
  { id: "luggage_block", bounds: { minX: -8.75, maxX: -6.45, minZ: .49, maxZ: 1.31 } },
  { id: "left_lounge_block", bounds: { minX: -8.25, maxX: -6.15, minZ: 2.8, maxZ: 6.2 } },
  { id: "right_lounge_block", bounds: { minX: 6.15, maxX: 8.25, minZ: 2.8, maxZ: 6.2 } },
  { id: "wardrobe", bounds: { minX: -9.6, maxX: -8, minZ: -3.25, maxZ: -2.55 } },
  ...[-5.85, 5.85].map(x => ({ id: `lounge_table_${x}`, bounds: { minX: x - .45, maxX: x + .45, minZ: 4.05, maxZ: 4.95 } })),
];

export const hotelLobbyManifest: SceneManifest = {
  sceneId: "heartline_lobby", stage: "hotel_lobby", version: "m2.1", environmentAssets: ["LOCKED_FORMAL_HEARTLINE_LOBBY_PANORAMA"], formalAssets: ["FORMAL_HEARTLINE_LOBBY_SCENE"], devProxyAssets: ["DEV_PROXY_LOBBY_PROPS"],
  playerSpawn: { x: 0, y: 0, z: 7.5 }, bounds: { minX: -10, maxX: 10, minZ: -6.8, maxZ: 8.8 }, npcSpawns: [],
  interactionNodes: [{ id: "checkin", position: { x: 0, y: 0, z: .1 }, radius: 2.8, mode: "CONTEXTUAL", requiredStoryFlags: ["met_davis_day1"] }, { id: "elevator", position: { x: 7.2, y: 0, z: -5.6 }, radius: 2.4, mode: "CONTEXTUAL", requiredStoryFlags: ["hotelCheckInComplete"] }], triggerVolumes: [],
  colliders: [{ id: "hotel_lobby_bounds", bounds: { minX: -10, maxX: 10, minZ: -6.8, maxZ: 8.8 } }, ...obstacles],
  navigation: { mode: "ENGINEERING_BOUNDS", bounds: { minX: -10, maxX: 10, minZ: -6.8, maxZ: 8.8 }, slopeLimitDegrees: 28, blockedZones: obstacles.map(({ bounds }) => bounds), routeNodes: [{ id: "lobby_entry", position: { x: 0, y: 0, z: 7.5 }, label: "Lobby Entry" }, { id: "reception", position: { x: 0, y: 0, z: .1 }, label: "Reception" }, { id: "elevator", position: { x: 7.2, y: 0, z: -5.6 }, label: "Elevator" }] },
  cameraVolumes: [{ id: "hotel_lobby_camera", bounds: { minX: -10, maxX: 10, minZ: -6.8, maxZ: 8.8 } }], lightingPreset: "hotel_lobby_evening", audioZones: [{ id: "hotel_lobby_ambient", status: "MISSING_FORMAL" }], transitions: [{ id: "room_elevator", targetStage: "hotel_room", requiredStoryFlags: ["hotelCheckInComplete"] }], storyRequirements: ["met_davis_day1"], storyEffects: ["hotelCheckInComplete", "hotelRoomEntered"],
  performanceBudget: { drawCalls: 100, triangles: 80000, characterCount: 1, lights: 4, shadowCasters: 7, textureMemoryMb: 90, activeNpcCount: 0, sceneLoadTimeMs: 1600, targetFps: 60 },
  buildDevProxy: (ctx) => {
    const marble = ctx.material("hotel_lobby_marble", "#746B64");
    const floor = ctx.material("hotel_lobby_floor", "#353638");
    const wall = ctx.material("hotel_lobby_plaster", "#29313A");
    const ceiling = ctx.material("hotel_lobby_ceiling", "#171E27");
    const gold = ctx.material("hotel_lobby_brass", "#C8A46B", "#6F5525");
    const wood = ctx.material("hotel_lobby_walnut", "#543D32");
    const navy = ctx.material("hotel_lobby_velvet", "#1B2E45");
    const glass = ctx.material("hotel_lobby_glass", "#315A6B", "#173440");
    glass.alpha = localTour ? .25 : .16;
    const artwork = ctx.material("hotel_lobby_artwork", "#7B4555", "#422631");
    const foliage = ctx.material("hotel_lobby_foliage", "#1C4A3D");
    ctx.ground("hotel_lobby_floor", 24, 20, floor);
    ctx.box("HEARTLINE_MAIN_CEILING", [0, 5.2, 1], [20, .24, 15.5], ceiling);
    ctx.box("lobby_back_wall", [0, 2.5, -6.4], [20, 5, .3], wall);
    ctx.box("lobby_left_wall", [-10, 2.5, 1], [.3, 5, 15.5], wall);
    if (localTour) {
      ctx.box("lobby_window_base", [10, .5, 1], [.3, 1, 15.5], wall);
      ctx.box("lobby_window_top", [10, 4.82, 1], [.3, .48, 15.5], wall);
      for (const z of [-5.925, 7.925]) ctx.box("lobby_window_end_" + z, [10, 2.5, z], [.3, 5, 1.65], wall);
      ctx.box("HEARTLINE_WINDOW_GLASS_0", [10, 2.8, 1], [.04, 3.6, 12.2], glass);
    } else {
      ctx.box("lobby_right_wall", [10, 2.5, 1], [.3, 5, 15.5], wall);
    }
    ctx.box("lobby_entry_wall_left", [-7.2, 2.5, 8.7], [5.3, 5, .3], wall);
    ctx.box("lobby_entry_wall_right", [7.2, 2.5, 8.7], [5.3, 5, .3], wall);
    if (localTour) {
      ctx.box("lobby_entry_header", [0, 5, 8.7], [9.12, .22, .3], wood);
      ctx.box("lobby_entry_ceiling", [0, 5.2, 12.5], [9.4, .24, 7.6], ceiling);
      for (const x of [-4.64, 4.64]) ctx.box("lobby_entry_side_" + x, [x, 2.54, 12.5], [.16, 5.08, 7.6], wood);
    } else ctx.box("lobby_entry_header", [0, 4.2, 8.7], [9, 1.6, .3], wall);
    if (!localTour) {
      ctx.box("HEARTLINE_WINDOW_GLASS_0", [0, 2.9, -6.19], [6.7, 3.3, .06], glass);
      ctx.box("lobby_window_recess_top", [0, 4.72, -6.12], [7.2, .22, .32], gold);
      ctx.box("lobby_window_recess_left", [-3.55, 2.9, -6.12], [.22, 3.8, .32], gold);
      ctx.box("lobby_window_recess_right", [3.55, 2.9, -6.12], [.22, 3.8, .32], gold);
      ctx.box("lobby_window_sill", [0, 1.2, -6.12], [7.2, .24, .32], marble);
      // Keep the city view between the solid wall face and the physical glass;
      // placing it on the wall center would make the wall occlude the image.
      ctx.plane("lobby_window_city_view", [0, 2.95, -6.15], 6.25, 3.05, ctx.textured("lobby_window_city_view", ASSETS.heartlineLobbyPanorama, true, true));
    }
    ctx.box("HEARTLINE_RECEPTION_DESK_BODY", [0, .78, -2.3], [5.8, 1.05, 1.05], wood);
    ctx.box("HEARTLINE_RECEPTION_DESK_STONE_TOP", [0, 1.34, -2.3], [6, .1, 1.16], marble);
    ctx.box("HEARTLINE_RECEPTION_ART_PANEL", [0, 1.05, -1.73], [4.7, .2, .03], artwork);
    ctx.box("lobby_reception_brass_line", [0, 1.38, -2.88], [4.5, .025, .05], gold);
    [-7.2, 7.2].forEach((x, index) => { ctx.box(`lounge_sofa_${index}`, [x, .48, 4.5], [1.8, .72, 3.2], navy); ctx.box(`lounge_sofa_back_${index}`, [x, 1.05, 5.65], [1.8, .65, .22], navy); ctx.box(`lounge_table_${index}`, [x < 0 ? x + 1.35 : x - 1.35, .28, 4.5], [.9, .22, .9], gold); });
    ctx.box("HEARTLINE_ELEVATOR_CORE", [7.2, 2.5, -5.82], [3.2, 4.8, .2], glass);
    ctx.box("elevator_door_left", [6.45, 2.5, -5.68], [1.3, 4.4, .08], marble); ctx.box("elevator_door_right", [7.95, 2.5, -5.68], [1.3, 4.4, .08], marble);
    if (!localTour) ctx.box("elevator_frame", [7.2, 2.52, -5.48], [3.5, 5.1, .1], gold);
    ctx.box("lobby_wardrobe", [-8.8, 2.2, -2.9], [1.6, 4.4, .7], wood);
    ctx.box("lobby_luggage_bench", [-7.6, .55, .9], [2.3, .45, .75], wood); ctx.box("lobby_luggage_case", [-7.6, 1.15, .9], [1.05, .65, .82], artwork);
    planters.forEach(([x, z], index) => { ctx.cylinder(`lobby_planter_${index}`, [x, .55, z], 1.1, .72, wood); ctx.sphere(`lobby_plant_${index}`, [x, 1.35, z], 1.05, foliage); });
    if (localTour) return buildHeartlineReception(ctx);
    ctx.box("HEARTLINE_ATRIUM_MEDALLION", [0, 4.72, 2.4], [3.4, .08, 1.1], gold);
    for (let z = 1; z <= 7; z += 1.4) ctx.box(`lobby_floor_inlay_${z}`, [0, .025, z], [.06, .025, .82], gold);
    [-4.5, 4.5].forEach((x, index) => { ctx.box(`lobby_wall_art_${index}`, [x, 2.7, -6.15], [1.7, 2.1, .06], artwork); ctx.box(`lobby_wall_art_frame_${index}`, [x, 2.7, -6.08], [1.9, 2.3, .04], gold); });
  },
};
