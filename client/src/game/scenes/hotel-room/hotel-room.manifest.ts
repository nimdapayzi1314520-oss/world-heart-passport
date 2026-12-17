/** Heartline Hotel Room：正式资产缺失时，R2 使用完整低内存建筑房间代理。 */
import { dayOnePreview } from "../../DayOnePreview";
import type { SceneManifest } from "../SceneManifest";
import { buildHeartlineBedroom } from "./HeartlineBedroom";

const localTour = dayOnePreview();
const obstacles = [
  ...(localTour ? [
    { id: "bathroom", bounds: { minX: -7.7, maxX: -4.89, minZ: -5, maxZ: -3.17 } },
    { id: "window_sill", bounds: { minX: -7.7, maxX: 7.7, minZ: -5, maxZ: -4.23 } },
    { id: "entry_wall", bounds: { minX: -7.7, maxX: 7.7, minZ: 4.39, maxZ: 5 } },
    { id: "side_wall", bounds: { minX: 7.27, maxX: 7.7, minZ: -5, maxZ: 5 } },
    { id: "side_wall_left", bounds: { minX: -7.7, maxX: -7.27, minZ: -5, maxZ: 5 } },
  ] : []),
  { id: "bed_block", bounds: { minX: -.4, maxX: 5.2, minZ: -3.2, maxZ: .3 } },
  { id: "luggage_block", bounds: { minX: -6.25, maxX: -4.05, minZ: 2.25, maxZ: 3.15 } },
  { id: "travel_desk_block", bounds: { minX: 5.0, maxX: 6.65, minZ: 1.45, maxZ: 2.55 } },
  { id: "desk_chair", bounds: { minX: 4.05, maxX: 5.05, minZ: 1.54, maxZ: 2.48 } },
  { id: "wardrobe", bounds: { minX: -7.1, maxX: -5.4, minZ: .55, maxZ: 1.675 } },
  ...[-.8, 5.65].map(x => ({ id: `nightstand_${x}`, bounds: { minX: x - .5, maxX: x + .5, minZ: -2.8, maxZ: -1.9 } })),
];

export const hotelRoomManifest: SceneManifest = {
  sceneId: "heartline_room", stage: "hotel_room", version: "m2.1", environmentAssets: ["LOCKED_FORMAL_HEARTLINE_ROOM_PANORAMA"], formalAssets: ["FORMAL_HEARTLINE_ROOM_SCENE"], devProxyAssets: ["DEV_PROXY_ROOM_PROPS"],
  playerSpawn: { x: 0, y: 0, z: 2.8 }, bounds: { minX: -7.7, maxX: 7.7, minZ: -5, maxZ: 5 }, npcSpawns: [],
  interactionNodes: [{ id: "settle", position: { x: 5.8, y: 0, z: 2 }, radius: 2.4, mode: "CONTEXTUAL", requiredStoryFlags: ["hotelRoomEntered"] }, { id: "window", position: { x: -2, y: 0, z: -3.8 }, radius: 2.4, mode: "CONTEXTUAL", requiredStoryFlags: ["roomSettled"] }, { id: "exit", position: { x: 0, y: 0, z: 4.6 }, radius: 2.4, mode: "CONTEXTUAL", requiredStoryFlags: ["roomSettled"] }], triggerVolumes: [],
  colliders: [{ id: "hotel_room_bounds", bounds: { minX: -7.7, maxX: 7.7, minZ: -5, maxZ: 5 } }, ...obstacles],
  navigation: { mode: "ENGINEERING_BOUNDS", bounds: { minX: -7.7, maxX: 7.7, minZ: -5, maxZ: 5 }, slopeLimitDegrees: 28, blockedZones: obstacles.map(({ bounds }) => bounds), routeNodes: [{ id: "room_entry", position: { x: 0, y: 0, z: 2.8 }, label: "Room Entry" }, { id: "settle", position: { x: 5.8, y: 0, z: 2 }, label: "Travel Desk" }, { id: "window", position: { x: -2, y: 0, z: -3.8 }, label: "Night Window" }, { id: "exit", position: { x: 0, y: 0, z: 4.6 }, label: "Day 1 Exit" }] },
  cameraVolumes: [{ id: "hotel_room_camera", bounds: { minX: -7.7, maxX: 7.7, minZ: -5, maxZ: 5 } }], lightingPreset: "hotel_room_night", audioZones: [{ id: "hotel_room_ambient", status: "MISSING_FORMAL" }], transitions: [{ id: "day1_complete", targetStage: "complete", requiredStoryFlags: ["roomSettled"] }], storyRequirements: ["hotelCheckInComplete", "hotelRoomEntered"], storyEffects: ["windowMomentSeen", "day1Complete"],
  performanceBudget: { drawCalls: 90, triangles: 70000, characterCount: 1, lights: 3, shadowCasters: 6, textureMemoryMb: 80, activeNpcCount: 0, sceneLoadTimeMs: 1300, targetFps: 60 },
  buildDevProxy: (ctx) => {
    const floor = ctx.material("room_floor_mat", "#4A403B");
    const wall = ctx.material("room_wall_plaster", "#2F3943");
    const ceiling = ctx.material("room_ceiling", "#18212B");
    const wood = ctx.material("room_walnut", "#563D30");
    const darkWood = ctx.material("room_dark_walnut", "#2B2322");
    const brass = ctx.material("room_brass", "#C8A46B", "#6F5525");
    const linen = ctx.material("room_linen", "#7E8D94");
    const navy = ctx.material("room_bed_navy", "#233A55");
    const glass = ctx.material("room_window_glass", "#33576A", "#193947");
    glass.alpha = localTour ? .25 : .16;
    const warm = ctx.material("room_lamp_warm", "#B9874F", "#D9A766");
    const art = ctx.material("room_artwork", "#704957", "#3D2630");
    ctx.ground("ROOM_ARCHITECTURAL_FLOOR", 15.4, 10, floor);
    ctx.box("ROOM_ARCHITECTURAL_CEILING", [0, 3.8, 0], [15.4, .22, 10], ceiling);
    // Leave a real architectural opening for the physical window. A single
    // full-width back wall would depth-occlude the room and turn the view into
    // a black rectangle when the optional window image is not GPU-ready.
    ctx.box("room_back_wall_left", [-6.05, 2, -4.85], [3.0, 4, .28], wall);
    ctx.box("room_back_wall_right", [4.25, 2, -4.85], [6.6, 4, .28], wall);
    ctx.box("room_back_wall_header", [-2, 3.45, -4.85], [5.8, .9, .28], wall);
    ctx.box("room_back_wall_base", [-2, .62, -4.85], [5.8, 1.2, .28], wall);
    ctx.box("room_left_wall", [-7.55, 2, 0], [.28, 4, 10], wall);
    ctx.box("room_right_wall", [7.55, 2, 0], [.28, 4, 10], wall);
    ctx.box("room_entry_wall_left", [-4.7, 2, 4.85], [5.7, 4, .28], wall);
    ctx.box("room_entry_wall_right", [4.7, 2, 4.85], [5.7, 4, .28], wall);
    ctx.box("room_entry_header", [0, 3.55, 4.85], [3.8, .5, .28], wall);
    ctx.box("room_entry_door", [0, 2, 4.7], [3.15, 3.35, .12], darkWood);
    if (!localTour) ctx.box("room_entry_frame", [0, 2.05, 4.57], [3.45, 3.6, .08], brass);
    if (localTour) {
      ctx.box("ROOM_WINDOW_GLASS", [-1.85, 2.11, -4.67], [5.6, 1.82, .03], glass);
    } else {
      const windowGlass = ctx.box("ROOM_WINDOW_GLASS", [-2, 2.55, -4.68], [5.4, 2.25, .06], glass);
      // The translucent window read is carried by the framed city-view plane;
      // leaving this solid helper hidden prevents it from depth-occluding that view.
      windowGlass.isVisible = false;
      ctx.box("room_window_recess_top", [-2, 3.78, -4.62], [5.75, .2, .28], brass);
      ctx.box("room_window_recess_left", [-4.85, 2.55, -4.62], [.2, 2.7, .28], brass);
      ctx.box("room_window_recess_right", [.85, 2.55, -4.62], [.2, 2.7, .28], brass);
      ctx.box("room_window_sill", [-2, 1.38, -4.62], [5.75, .2, .28], wood);
      // The city view is outside the physical window: a small, deterministic
      // night skyline keeps the room readable on devices where the optional
      // reference panorama texture is not upload-ready.
      const nightSky = ctx.material("room_window_night_sky", "#07152D", "#0A1E42");
      ctx.box("room_window_night_sky", [-2, 2.55, -4.57], [5.1, 2.05, .04], nightSky);
      const skyline = ctx.material("room_window_skyline", "#101D35", "#111C31");
      const windowLight = ctx.material("room_window_city_lights", "#D6A95F", "#E5B96C");
      const buildings = [
        [-4.15, 1.95, .65, 1.05], [-3.42, 2.15, .8, 1.45], [-2.48, 1.8, .72, .75],
        [-1.62, 2.2, .72, 1.55], [-.72, 1.85, .6, .9], [.05, 2.28, .72, 1.72],
        [.58, 1.82, .42, .72],
      ] as const;
      buildings.forEach(([x, y, width, height], buildingIndex) => {
        ctx.box(`room_window_building_${buildingIndex}`, [x, y, -4.52], [width, height, .08], skyline);
        const rows = Math.max(1, Math.floor(height / .34));
        for (let row = 0; row < rows; row += 1) {
          ctx.box(`room_window_light_${buildingIndex}_${row}`, [x, y - height / 2 + .22 + row * .34, -4.46], [Math.min(.22, width * .35), .08, .03], windowLight);
        }
      });
    }
    ctx.box("room_bed_base", [2.35, .38, -1.45], [5.1, .7, 3.25], darkWood);
    if (!localTour) ctx.box("room_bed_mattress", [2.35, .86, -1.45], [4.85, .34, 2.95], linen);
    if (!localTour) ctx.box("room_bed_throw", [2.35, 1.05, -.15], [4.6, .08, .85], navy);
    ctx.box("room_headboard", [2.35, 2.0, -3.02], [5.35, 2.45, .3], navy);
    if (!localTour) {
      ctx.box("room_pillow_left", [1.05, 1.12, -2.45], [1.35, .18, .65], linen); ctx.box("room_pillow_right", [3.65, 1.12, -2.45], [1.35, .18, .65], linen);
    }
    [-.8, 5.65].forEach((x, index) => { ctx.box(`room_nightstand_${index}`, [x, .55, -2.35], [1.0, 1.1, .9], wood); ctx.box(`room_nightstand_top_${index}`, [x, 1.15, -2.35], [1.1, .08, 1], brass); if (localTour) return; ctx.cylinder(`room_lamp_${index}`, [x, 1.72, -2.35], .82, .1, brass); ctx.sphere(`room_lamp_glow_${index}`, [x, 2.16, -2.35], .34, warm); });
    ctx.box("room_travel_table", [5.8, .62, 2], [1.5, 1.16, .78], wood);
    ctx.box("room_travel_table_top", [5.8, 1.25, 2], [1.65, .1, .9], brass);
    if (!localTour) ctx.box("room_passport_case", [5.8, 1.34, 2], [.62, .09, .38], navy);
    ctx.box("room_desk_chair_seat", [4.55, .58, 2], [1.0, .16, .92], navy); ctx.box("room_desk_chair_back", [4.55, 1.15, 2.42], [1.0, 1.1, .12], navy);
    ctx.box("room_wardrobe", [-6.25, 2.0, 1.15], [1.55, 3.7, 1.05], darkWood);
    if (!localTour) ctx.box("room_wardrobe_trim", [-6.25, 2.0, .59], [1.7, 3.8, .08], brass);
    ctx.box("room_luggage_bench", [-5.15, .55, 2.7], [2.2, .45, .75], wood); ctx.box("room_luggage", [-5.15, 1.1, 2.7], [1.2, .68, .9], art);
    if (!localTour) ctx.box("room_rug", [0, .025, 2.35], [5.6, .04, 2.3], ctx.material("room_rug_mat", "#4C3340"));
    ctx.box("room_bathroom_door", [-6.1, 2.0, -3.4], [2.0, 3.45, .12], wood);
    if (localTour) return buildHeartlineBedroom(ctx);
    ctx.box("room_bathroom_frame", [-6.1, 2.05, -3.25], [2.25, 3.7, .07], brass);
    [-4.15, 4.15].forEach((x, index) => { ctx.box(`room_art_panel_${index}`, [x, 2.45, -4.67], [1.25, 1.55, .05], art); ctx.box(`room_art_frame_${index}`, [x, 2.45, -4.6], [1.45, 1.75, .04], brass); });
    for (let z = -4.25; z <= 4.25; z += .7) ctx.box(`room_floor_inlay_${z}`, [0, .04, z], [12.8, .025, .025], darkWood);
  },
};
