/**
 * Global 9-lead × 32-day world index (288 lead-day cells).
 *
 * This bridges restored V3 story/world data into the current Babylon production
 * layer. It is an inventory and routing contract, not a claim that 288 3D levels
 * or fully authored scenes already exist. Only Davis / Day 1 is currently in the
 * playable Babylon slice; all other cells remain locked from scene loading.
 * Schedule: Singapore convergence Day20-22, lock Day23, route Day24-31 back in
 * each lead's home city, final Day32 in Singapore.
 */
import { NINE_LEADS } from "../v3/codex/NineLeads";
import {
  CITIES, DAY_COUNT, EXPLORE_DATA, FINAL_DAY, LOCK_DAY, ROUTE_DAYS,
  ROUTE_START_DAY, SINGAPORE_START_DAY, SPECIAL_SCENES, TIMELINE_PAIRS,
} from "../v3/codex/WorldAtlas";

export type WorldStoryCoverage =
  | "RESTORED_CORE_EVENT"
  | "NEW_DESIGN_SPECIAL_EVENT"
  | "SHARED_LOCK_CHOICE"
  | "RESTORED_ROUTE_BEAT"
  | "RESTORED_FINAL_THEME"
  | "NO_AUTHORED_BEAT";

export type BabylonSceneState = "PLAYABLE_DAY1" | "NOT_IMPLEMENTED";

export interface CampaignWorldCity {
  id: string;
  name: string;
  countryId: string;
  leadIds: readonly string[];
  /** Restored percentage pin from the original world atlas; useful for map projection. */
  mapPin: readonly [number, number] | null;
  role: "LEAD_HOME" | "SHARED_HUB";
}

export interface LeadDayWorldCell {
  id: string;
  leadId: string;
  day: number;
  /** Home city, except Singapore convergence/lock/final days. */
  cityId: string;
  storyCoverage: WorldStoryCoverage;
  coreEventTypes: readonly ("M" | "C" | "B" | "D" | "T" | "R")[];
  storyText: string | null;
  /** Babylon scene availability is deliberately separate from story coverage. */
  babylonSceneState: BabylonSceneState;
  sceneSlotId: string;
}

const leadHomeCityIds = new Set(NINE_LEADS.map((lead) => lead.cityId));
const singapore = CITIES.find((city) => city.id === "singapore_city");

export const CAMPAIGN_WORLD_CITIES: readonly CampaignWorldCity[] = CITIES.map((city) => ({
  id: city.id,
  name: city.nameZh,
  countryId: city.countryId,
  leadIds: city.characterIds,
  mapPin: (city.characterIds[0] ? EXPLORE_DATA[city.characterIds[0]] : EXPLORE_DATA.singapore)?.pin ?? null,
  role: leadHomeCityIds.has(city.id) ? "LEAD_HOME" : "SHARED_HUB",
}));

const lockDayIndex = new Map(NINE_LEADS.map((lead) => [lead.id, lead]));
const finalDayIndex = new Map(NINE_LEADS.map((lead) => [lead.id, lead.themes.D]));
const routeDays = new Set(ROUTE_DAYS.map((item) => item.day));

function storyFor(leadId: string, day: number): Pick<LeadDayWorldCell, "storyCoverage" | "coreEventTypes" | "storyText"> {
  if (day === LOCK_DAY) {
    return { storyCoverage: "SHARED_LOCK_CHOICE", coreEventTypes: [], storyText: `Day ${LOCK_DAY} · 选择一条专属角色路线或继续独行。` };
  }
  if (day === DAY_COUNT) {
    return { storyCoverage: "RESTORED_FINAL_THEME", coreEventTypes: ["D"], storyText: finalDayIndex.get(leadId) ?? null };
  }
  if (routeDays.has(day)) {
    const lead = lockDayIndex.get(leadId);
    const line = lead?.routeLines[day - ROUTE_START_DAY] ?? null;
    return line
      ? { storyCoverage: "RESTORED_ROUTE_BEAT", coreEventTypes: [], storyText: line }
      : { storyCoverage: "NO_AUTHORED_BEAT", coreEventTypes: [], storyText: null };
  }

  const events = (TIMELINE_PAIRS[day] ?? []).filter(([id]) => id === leadId);
  if (!events.length) return { storyCoverage: "NO_AUTHORED_BEAT", coreEventTypes: [], storyText: null };
  const lead = lockDayIndex.get(leadId);
  const special = events.map(([, type]) => SPECIAL_SCENES[`${day}:${leadId}:${type}`]).find((d) => d?.text);
  return {
    storyCoverage: special ? "NEW_DESIGN_SPECIAL_EVENT" : "RESTORED_CORE_EVENT",
    coreEventTypes: events.map(([, type]) => type),
    storyText: events.map(([, type]) =>
      SPECIAL_SCENES[`${day}:${leadId}:${type}`]?.text ??
      (type === "M" || type === "C" || type === "B" ? lead?.themes[type] ?? "" : ""),
    ).filter(Boolean).join("\n"),
  };
}

export const CAMPAIGN_WORLD_CELLS: readonly LeadDayWorldCell[] = NINE_LEADS.flatMap((lead) =>
  Array.from({ length: DAY_COUNT }, (_, index): LeadDayWorldCell => {
    const day = index + 1;
    const story = storyFor(lead.id, day);
    const inSingapore = (day >= SINGAPORE_START_DAY && day <= LOCK_DAY) || day === FINAL_DAY;
    const cityId = inSingapore && singapore ? singapore.id : lead.cityId;
    return {
      id: `${lead.id}_day_${day}`,
      leadId: lead.id,
      day,
      cityId,
      ...story,
      babylonSceneState: lead.id === "davis" && day === 1 ? "PLAYABLE_DAY1" : "NOT_IMPLEMENTED",
      sceneSlotId: `world_${cityId}_${lead.id}_day${day}`,
    };
  }),
);

export const getLeadDayWorldCell = (leadId: string, day: number): LeadDayWorldCell | undefined =>
  CAMPAIGN_WORLD_CELLS.find((cell) => cell.leadId === leadId && cell.day === day);

export interface CampaignWorldRouteEdge {
  fromCityId: string;
  toCityId: string;
  kind: "LEAD_HOME_TO_SHARED_HUB";
  leadIds: readonly string[];
}

/** All nine city routes meet at the restored Singapore hub. */
export const CAMPAIGN_WORLD_ROUTE_EDGES: readonly CampaignWorldRouteEdge[] = singapore
  ? NINE_LEADS.map((lead) => ({
    fromCityId: lead.cityId,
    toCityId: singapore.id,
    kind: "LEAD_HOME_TO_SHARED_HUB" as const,
    leadIds: [lead.id],
  }))
  : [];

/** A cheap consistency check for the global route/scene loading contract. */
export const validateCampaignWorldAtlas = (): string[] => {
  const errors: string[] = [];
  if (CAMPAIGN_WORLD_CELLS.length !== NINE_LEADS.length * DAY_COUNT) {
    errors.push(`expected ${NINE_LEADS.length * DAY_COUNT} lead-day cells, got ${CAMPAIGN_WORLD_CELLS.length}`);
  }
  const ids = new Set(CAMPAIGN_WORLD_CELLS.map((cell) => cell.id));
  if (ids.size !== CAMPAIGN_WORLD_CELLS.length) errors.push("lead-day cell IDs must be unique");
  for (const city of CAMPAIGN_WORLD_CITIES) if (!city.mapPin) errors.push(`${city.id} is missing its restored world-map pin`);
  for (const cell of CAMPAIGN_WORLD_CELLS) {
    if (!CITIES.some((city) => city.id === cell.cityId)) errors.push(`${cell.id} references unknown city ${cell.cityId}`);
    if ((cell.storyCoverage === "RESTORED_CORE_EVENT" || cell.storyCoverage === "NEW_DESIGN_SPECIAL_EVENT") && !cell.coreEventTypes.length) errors.push(`${cell.id} has core-event coverage without event types`);
    if (cell.babylonSceneState === "PLAYABLE_DAY1" && !(cell.leadId === "davis" && cell.day === 1)) errors.push(`${cell.id} is incorrectly marked playable`);
  }
  return errors;
};
