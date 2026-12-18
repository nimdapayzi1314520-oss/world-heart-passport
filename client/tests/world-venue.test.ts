import { describe, expect, it } from "vitest";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { NINE_LEADS } from "../client/src/v3/codex/NineLeads";
import { createNineRouteVenue } from "../client/src/v4/NineRouteVenue";
import { createNavigationRuntime } from "../client/src/game/NavigationSystem";
import { walkingRoute } from "../client/src/game/DayOneWalk";

describe("ten city preview routes", () => {
  it.each([...NINE_LEADS.map(l => l.id), "singapore"])("%s builds and has routes to its landmarks", id => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const venue = createNineRouteVenue(scene, id);
    const nav = createNavigationRuntime({mode:"ENGINEERING_BOUNDS", bounds:venue.bounds, blockedZones:[...venue.obstacles]});
    expect(venue.points.length).toBe(3);
    for (const point of venue.points) expect(walkingRoute(nav, venue.spawn, point, 1.5).length, point.title).toBeGreaterThan(0);
    venue.dispose();
    venue.dispose();
    scene.dispose();
    engine.dispose();
  });
});
