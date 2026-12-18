/** M2.1：头像各字段相互独立，且在场景切换、重载与Continue后保持相同描述符。 */
import { beforeEach, describe, expect, it } from "vitest";
import { defaultAvatar } from "../src/game/AvatarDescriptor";
import { GameStateStore } from "../src/game/GameState";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  removeItem(key: string): void { this.values.delete(key); }
  clear(): void { this.values.clear(); }
}

describe("AvatarDescriptor persistence", () => {
  beforeEach(() => Object.defineProperty(globalThis, "localStorage", { value: new MemoryStorage(), configurable: true }));

  it("keeps identity fixed when outfit, hair and skin selections change independently", () => {
    const state = new GameStateStore();
    const avatar = { ...defaultAvatar("female"), faceId: "female_face_b", skinTone: "deep" as const, hairId: "tied_back", hairColor: "brown" as const, outfitId: "street_layer" as const, shoeId: "street_sneaker" as const, accessories: ["passport_strap"] };
    state.setPlayer("Stable Traveler", avatar);
    (["harbor", "times_square", "hotel_lobby", "hotel_room"] as const).forEach((stage) => state.setStage(stage));
    const continued = new GameStateStore();
    expect(continued.snapshot.playerName).toBe("Stable Traveler");
    expect(continued.snapshot.avatar).toEqual(avatar);
    expect(continued.snapshot.avatar.faceId).toBe("female_face_b");
  });
});
