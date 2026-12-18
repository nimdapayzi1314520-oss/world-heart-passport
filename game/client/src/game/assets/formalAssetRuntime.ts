/** Step 4B: resolve logical runtime assets to local or read-only cloud delivery. */

export type RuntimeDeliveryStatus = "READY" | "MISSING";
export type RuntimeFormalStatus = "FORMAL_ACCEPTED" | "MISSING_FORMAL";
export type RuntimeFormalAssetRecord = {
  id: string;
  logicalPath: string;
  status: RuntimeFormalStatus;
  deliveryStatus: RuntimeDeliveryStatus;
  sha256?: string;
  bytes?: number;
};

const FORMAL_ASSET_RECORDS: Record<string, RuntimeFormalAssetRecord> = {
  player_rig: { id: "player_rig", logicalPath: "assets/3d/characters/player_rig.glb", status: "FORMAL_ACCEPTED", deliveryStatus: "READY", sha256: "4c4068778c3871f1fb4f0fb2dd123ab14bdc1dafcc570b38ad078d1d4356e617", bytes: 10638012 },
  davis_rig: { id: "davis_rig", logicalPath: "assets/3d/characters/davis_rig.glb", status: "FORMAL_ACCEPTED", deliveryStatus: "READY", sha256: "2d1769c5cc4c3fda30d203eb2a0367ce2c84f21db9ae2915a4de26b726534f6f", bytes: 14183828 },
  times_square_day1: { id: "times_square_day1", logicalPath: "assets/3d/scenes/times_square_day1.glb", status: "FORMAL_ACCEPTED", deliveryStatus: "READY", sha256: "15bf5604192391387defa60b1197ffa4d12ca5dc31b3b63265a271c311fe43d2", bytes: 12035160 },
  butler_study: { id: "butler_study", logicalPath: "assets/3d/scenes/butler_study.glb", status: "FORMAL_ACCEPTED", deliveryStatus: "READY", sha256: "cc37597adfb72bdaa824cdf459c90135365cab665df2908a1546c630d1e16b4f", bytes: 8662332 },
  new_york_harbor_day1: { id: "new_york_harbor_day1", logicalPath: "assets/3d/scenes/new_york_harbor_day1.glb", status: "FORMAL_ACCEPTED", deliveryStatus: "READY", sha256: "d366ea480f88d4f22a3d0d4b3bb04ff334bfc7ebc187fa6863431343331098bb", bytes: 7440500 },
  heartline_lobby: { id: "heartline_lobby", logicalPath: "assets/3d/scenes/heartline_lobby.glb", status: "MISSING_FORMAL", deliveryStatus: "MISSING" },
  heartline_room: { id: "heartline_room", logicalPath: "assets/3d/scenes/heartline_room.glb", status: "MISSING_FORMAL", deliveryStatus: "MISSING" },
};

const configuredBaseUrl = (): string => {
  const runtime = globalThis as typeof globalThis & { WHP_ASSET_BASE_URL?: string; __WHP_ASSET_BASE_URL__?: string };
  return (runtime.WHP_ASSET_BASE_URL ?? runtime.__WHP_ASSET_BASE_URL__ ?? import.meta.env.VITE_WHP_ASSET_BASE_URL ?? "").trim();
};

export const isRuntimeAssetBaseConfigured = (): boolean => Boolean(configuredBaseUrl());

export const resolveRuntimeAssetUrl = (logicalPath: string): string => {
  const normalized = logicalPath.replace(/^\/+/, "");
  const base = configuredBaseUrl();
  if (!base) return `/${normalized}`;
  return new URL(normalized, `${base.replace(/\/+$/, "")}/`).toString();
};

export const runtimeFormalAssetRecord = (id: string): RuntimeFormalAssetRecord | undefined => FORMAL_ASSET_RECORDS[id];
export const runtimeFormalAssetRecords = (): RuntimeFormalAssetRecord[] => Object.values(FORMAL_ASSET_RECORDS).map((record) => ({ ...record }));
