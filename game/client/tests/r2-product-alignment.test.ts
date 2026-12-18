import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { createDevProxyContext } from "../src/game/WorldFactory";
import { hotelLobbyManifest } from "../src/game/scenes/hotel-lobby/hotel-lobby.manifest";
import { hotelRoomManifest } from "../src/game/scenes/hotel-room/hotel-room.manifest";

const buildNames = (build: (root: TransformNode, context: ReturnType<typeof createDevProxyContext>) => void): string[] => {
  const engine = new NullEngine({ renderWidth: 64, renderHeight: 64 });
  const scene = new Scene(engine);
  const root = new TransformNode("r2_test_root", scene);
  const context = createDevProxyContext(scene, root);
  build(root, context);
  const names = scene.getNodes().map((node) => node.name);
  context.dispose();
  scene.dispose();
  engine.dispose();
  return names;
};

describe("R2 hotel environments", () => {
  it("builds a lobby shell with physical architecture and no primary panorama wall", () => {
    const names = buildNames((_root, context) => hotelLobbyManifest.buildDevProxy(context));
    expect(names).toEqual(expect.arrayContaining(["HEARTLINE_MAIN_CEILING", "HEARTLINE_WINDOW_GLASS_0", "HEARTLINE_RECEPTION_DESK_BODY", "HEARTLINE_RECEPTION_DESK_STONE_TOP", "HEARTLINE_RECEPTION_ART_PANEL", "HEARTLINE_ELEVATOR_CORE", "HEARTLINE_ATRIUM_MEDALLION"]));
    expect(names).toContain("lobby_window_city_view");
    expect(names.some((name) => /lobby_panorama/i.test(name))).toBe(false);
  });

  it("builds a room shell with furniture, window framing and a window-only city view", () => {
    const names = buildNames((_root, context) => hotelRoomManifest.buildDevProxy(context));
    expect(names).toEqual(expect.arrayContaining(["ROOM_ARCHITECTURAL_FLOOR", "ROOM_ARCHITECTURAL_CEILING", "room_entry_door", "ROOM_WINDOW_GLASS", "room_bed_base", "room_travel_table", "room_wardrobe", "room_luggage_bench", "room_bathroom_door"]));
    expect(names).toEqual(expect.arrayContaining(["room_window_night_sky", "room_window_building_0", "room_window_light_0_0"]));
    expect(names.some((name) => /room_panorama/i.test(name))).toBe(false);
  });
});
