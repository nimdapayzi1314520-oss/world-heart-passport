import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { getCampaignDay } from "../src/game/CampaignScript";
import { NYC_VENUE_VARIANTS } from "../src/game/NYCChapterMap";
import { getNYCChapterNarrative } from "../src/game/NYCChapterNarrative";
import { dressNYCChapter } from "../src/game/NYCChapterScenery";
import { createNYCExtraVenue } from "../src/game/NYCExtraVenueKit";
import { walkingRoute } from "../src/game/DayOneWalk";
import { createNavigationRuntime } from "../src/game/NavigationSystem";
import { nycPreviewPoints } from "../src/game/NYCPreviewProgress";

describe("纽约 Day 4–30 真实场景与资源生命周期", () => {
  it("构建全部 27 个可走场景，三个调查点均可绕碰撞通过，按天卸载场景和材质", () => {
    const engine = new NullEngine();
    const s = new Scene(engine);
    try {
      for (let day = 4; day <= 30; day++) {
        const script = getNYCChapterNarrative(day)!;
        const here = getCampaignDay(day);
        const venue = createNYCExtraVenue(s, day, { variant:NYC_VENUE_VARIANTS[day],title:here.location,subtitle:here.theme,points:script.points });
        const release = dressNYCChapter(s, venue.root, day);
        const navigation = createNavigationRuntime({mode:"ENGINEERING_BOUNDS",bounds:venue.bounds,blockedZones:[...venue.obstacles]});
        expect(venue.title).toBe(here.location);
        expect(venue.root.metadata.artStatus).toBe("GREYBOX_PREVIEW");
        expect(venue.root.getChildMeshes().some(m=>m.name.startsWith(`nyc-decor-${day}:`))).toBe(true);
        expect(venue.points.map(p=>p.id)).toEqual(nycPreviewPoints(day));
        for (const { x,z } of venue.points) {
          expect(Math.hypot(x-venue.spawn.x,z-venue.spawn.z)<1.7 || walkingRoute(navigation,venue.spawn,{x,z},1.7).length>0).toBe(true);
        }
        venue.dispose();release();
        expect([s.meshes.length,s.lights.length,s.materials.length,s.transformNodes.length]).toEqual([0,0,0,0]);
      }
    } finally { s.dispose();engine.dispose(); }
  });
});
