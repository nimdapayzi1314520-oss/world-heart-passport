/**
 * 3D 主世界共享契约（3D 化返工）。
 * 世界坐标：城市街区 x∈[-14,14]、z∈[-10,10]，玩家出生在南侧街道，
 * 主线地点在北侧广场。互动点/人物由 WorldInteractions 按 GameData 派生，
 * World3DGame 只负责渲染、移动、镜头与走近检测，不碰剧情判定。
 */

export type WorldPointKind =
  | "story" | "travel" | "advance" | "intro" | "explore" | "venue"
  | "npc" | "lead" | "date" | "festival" | "treasure" | "activity" | "phone";

export interface WorldInteractionPoint {
  id: string;
  kind: WorldPointKind;
  /** 头顶/按钮显示名，如「戴维斯 · 主线」 */
  label: string;
  /** 走近时 HUD 显示的一句话说明 */
  detail: string;
  x: number;
  z: number;
  /** 标记颜色（hex） */
  color: string;
  /** 主线/关键点：光柱 + 感叹号 */
  important?: boolean;
  marker?: string;
  disabled?: boolean;
  /** 业务载荷（sceneId/venueId/npcId/leadId/placeIndex/activityKind 等） */
  payload?: Readonly<Record<string, string | number>>;
}

export interface WorldPerson {
  id: string;
  name: string;
  leadId?: string;
  npcId?: string;
  x: number;
  z: number;
  /** NPC 代理配色（男主用 LeadFigure 参数表，忽略此项） */
  color?: string;
  marker?: string;
  important?: boolean;
}

/** 固定布局槽位：互动点、人物、场景道具共用，保证不压碰撞、不出界。 */
export const WORLD_LAYOUT = {
  spawn: { x: 0, z: -8.4 },
  bounds: { minX: -13.6, maxX: 13.6, minZ: -9.6, maxZ: 9.6 },
  story: { x: 0, z: 6.4 },
  travel: { x: -11.4, z: 7.2 },
  hotel: { x: -11.4, z: -7.4 },
  activity: { x: 11.4, z: 7.2 },
  festival: { x: 8.2, z: 5.6 },
  phone: { x: 3.4, z: -7.6 },
  explore: [
    { x: -8.2, z: -2.8 },
    { x: 0.4, z: 2.2 },
    { x: 8.4, z: -1.2 },
  ],
  venues: [
    { x: -11.4, z: -3.4 }, { x: -11.4, z: 1.2 }, { x: -6.4, z: 7.4 },
    { x: 6.4, z: 7.4 }, { x: 11.4, z: 1.2 }, { x: 11.4, z: -3.4 },
    { x: -6.2, z: -7.6 }, { x: 6.6, z: -7.6 }, { x: -3.6, z: -7.6 },
    { x: 11.4, z: -7.4 },
  ],
  npcs: [
    { x: -9.8, z: -2.2 }, { x: 9.8, z: 0.2 }, { x: -4.8, z: 6.2 },
    { x: 4.8, z: 6.2 }, { x: -9.8, z: 2.4 },
  ],
  /** 新加坡汇合九人站位（广场弧线） */
  convergence: [
    { x: -7.2, z: 4.6 }, { x: -5.4, z: 5.6 }, { x: -3.6, z: 6.2 },
    { x: -1.8, z: 6.6 }, { x: 0, z: 6.8 }, { x: 1.8, z: 6.6 },
    { x: 3.6, z: 6.2 }, { x: 5.4, z: 5.6 }, { x: 7.2, z: 4.6 },
  ],
  leadHome: { x: 1.6, z: 5.2 },
} as const;
