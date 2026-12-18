# Request for Quote — World Heart Passport M3.5D

## Project objective

Produce three coordinated, production-quality 3D assets for the Day 1 Times Square vertical slice:

- one controllable adult male traveler;
- Davis, an adult male encounter character;
- one controlled, walkable Times Square/Midtown-inspired environment.

The visual target is approximately 70% semi-realistic and 30% stylized. The two characters and environment must feel authored for the same game. The project is a browser-based Babylon.js game and therefore requires disciplined geometry, material and texture budgets.

## Required deliverables

| Asset | Editable source | Final candidate export | Required animation/semantics |
|---|---|---|---|
| Player | Blender `.blend`, texture sources and animation sources | `assets/3d/characters/player_rig.glb` | `Idle`, `Walk`, `Run`, `Interact`, `Dialogue` |
| Davis | Blender `.blend`, texture sources and animation sources | `assets/3d/characters/davis_rig.glb` | `Idle`, `Dialogue` |
| Times Square | Blender `.blend`, texture/signage sources and collision/navigation helpers | `assets/3d/scenes/times_square_day1.glb` | All semantic nodes in `FORMAL_ASSET_MANIFEST.json` |

All candidate GLBs must use meters, `+Y` up, `-Z` forward and applied root scale `1,1,1`. The technical contract and detailed budgets are included in the attached production specifications.

## Rights and provenance

The quote must identify every third-party base, model, texture, material, clothing component, hair component, animation, HDRI and plugin-generated dependency. The contractor must confirm that the project owner may commercially distribute the resulting assets embedded in the game and retain/edit the delivered source files.

Unknown-license downloads, temporary Mixamo characters, primitive/procedural stand-ins and unlicensed advertising artwork are disqualifying. Character Creator or other commercial tools may be used only with documented licenses for every delivered component.

## Quote response requirements

Provide:

1. Legal name/studio name, country and contact details.
2. Portfolio links showing comparable game-ready characters and environments.
3. Proposed production pipeline and software versions.
4. Separate fixed-price estimate for Player, Davis and Times Square.
5. Separate estimate for each optional revision round beyond the included rounds.
6. Calendar schedule by milestone and availability start date.
7. Number of included visual and technical revision rounds.
8. Exact list of third-party content and applicable license tier.
9. Confirmation that editable source files and commercial game rights are included.
10. Known exclusions, assumptions and dependencies.

## Scope exclusions

The commission excludes Day 2–30 content, other cities, hotel/harbor conversion, voice/audio, new narrative, a full character creator, marketing renders and additional NPCs. Any proposed expansion requires a separate owner-approved change order.

## Acceptance

Delivery is not accepted because files exist or import once. Candidate assets must pass the Blender production gate, runtime integration, animation/deformation review, collision/spawn/camera tests, performance measurement and the existing M3.5 acceptance matrix. Status begins as `FORMAL_CANDIDATE`; only the project owner may approve `FORMAL_ACCEPTED` after evidence is recorded.
