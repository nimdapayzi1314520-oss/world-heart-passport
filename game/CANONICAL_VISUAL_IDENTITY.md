# World Heart Passport — Canonical Visual Identity

Revision: `M3.5B-REV2`
Status: **ACTIVE AUTHORITY**
Updated: 2026-08-30

This document is the visual identity authority for the current production
pipeline. A technically valid GLB is not automatically visually canonical. A
slot can be `FORMAL_ACCEPTED` for engineering and still be `BLOCKED` for visual
identity until the required comparison evidence exists.

## Authority order

When two references disagree, use the first applicable source below:

1. `LOCKED_CINEMATIC_CONTENT`
2. this canonical visual identity specification
3. the latest approved controlled rebuild specification
4. approved Day 1 visual references
5. older concept sheets
6. legacy or experimental AI material

Older concepts may remain as archived reference material. They do not reopen a
locked decision and must not be used to justify a new runtime variant.

## Product identity locks

| Item | Canonical value | Evidence / rule |
|---|---|---|
| Chinese title | `世界心动护照` | Exact string; no alternate translation in active UI. |
| English title | `WORLD HEART PASSPORT` | Exact string; `WORLD PASSPORT OF THE HEART` is forbidden. |
| Master emblem | `assets/brand/world-heart-passport-emblem.svg` | SHA-256 `a442f4434d6648226e3a2b2087ca085fad8f87c307cd5e53a094bc8cf59f4cff`; one canonical singleton. |
| Runtime emblem mirror | `client/public/assets/brand/world-heart-passport-emblem.svg` | Must remain byte-identical to the master. |
| Title decal derivative | `assets/brand/world-heart-passport-title-decal.svg` | Approved vector derivative; it is not a second emblem. |
| Primary palette | deep navy `#0D1B2A`, passport gold `#C8A46B` | Burgundy `#6B1D2A` and charcoal `#1A1A1A` are supporting colors. |
| Legacy icon files | `assets/ui/butler_bust_passport_icon*.png` | `REFERENCE_LEGACY` / archive only; never the core passport emblem. |

The canonical manifest is `CANONICAL_BRAND_ASSETS.json`. Code and exported
scenes must resolve brand identity through that authority rather than embedding
an untracked logo, alternate title or inline pending texture.

## Character identity locks

### Butler

The locked source is
`client/public/assets/cinematics/butler_intro_final.mp4`, SHA-256
`f1b18c332abd9bd5b8cf6147e5958a956998a021b9022bc22e0f920105854c82`.

The canonical Butler is a mature, broad, bearded male wearing dark sunglasses,
a deep burgundy suit with a dark shirt, black gloves and black high heels. A
future `assets/3d/characters/butler_rig.glb` must match the locked face/body,
costume and passport handoff anatomy. **That formal Butler GLB does not exist at
this checkpoint.** No proxy, concept image or procedural model may be promoted
to fill this gap.

### Player

The player identity authority is the approved Stage 2 semi-realistic traveler
specification plus the saved `AvatarDescriptor`. The real
`assets/3d/characters/player_rig.glb` is technically `FORMAL_ACCEPTED` with all
five required clips and the Stage 2 visual evidence remains the engineering
reference. A separate M3.5B-REV2 canonical identity record for the player has
not been installed, so the identity audit records the slot as
`BLOCKED_REFERENCE_COMPARISON`, not as an aggregate visual pass.

### Davis

Davis remains the approved adult camera-operator identity from the Stage 3
pipeline and the canonical encounter line is unchanged. The real
`assets/3d/characters/davis_rig.glb` is technically `FORMAL_ACCEPTED` with
`Idle` and `Dialogue`; identity comparison against the approved portrait/world
reference is still `BLOCKED_REFERENCE_COMPARISON` in this REV2 audit. This does
not invalidate the Stage 3 technical acceptance.

## Prop identity locks

### Passport

The gameplay passport is one vertical premium object: deep navy cover,
passport-gold detailing, exact Chinese/English titles and exactly one canonical
emblem. The embedded Study passport passed the identity contract in
`DAY1_RELEASE_EVIDENCE/CANONICAL_IDENTITY/passport.json`. A standalone
`assets/3d/props/world_heart_passport.glb` remains `MISSING_FORMAL`; the embedded
object must not be counted as that standalone delivery.

### Globe

The gameplay globe contains exactly one Earth sphere, an aged brass/dark-wood
stand and muted cartography. Activation rotates the Earth only; the stand,
table and scene remain fixed. The embedded Study globe passed the identity and
singleton checks in `DAY1_RELEASE_EVIDENCE/CANONICAL_IDENTITY/globe.json` and
the formal runtime recheck. A standalone globe GLB remains `MISSING_FORMAL`.

## Environment identity locks

The accepted Butler Study is a spacious private travel lounge with walnut,
leather, navy, burgundy and brass, separated desk/passport/globe zones and no
baked gameplay text. Its canonical evidence is
`DAY1_RELEASE_EVIDENCE/CANONICAL_IDENTITY/butler_study.json`; it is the only
environment in this audit with a completed REV2 identity evidence record.

Times Square and Harbor have engineering-accepted formal GLBs and their locked
cinematic/panorama dependencies are protected. Their REV2 identity comparison
records are still required before they can be called canonical visual passes.
Heartline Lobby, Heartline Room and the shared NPC kit remain missing formal
deliveries.

## Runtime classification

- `FORMAL_ACCEPTED`: real asset passed its technical contract and the relevant
  scope-specific runtime gate.
- `FORMAL_CANDIDATE`: real production candidate, not yet promoted.
- `DEV_PROXY`: development-only fallback. It is never formal art or visual-pass
  evidence.
- `BLOCKED_REFERENCE_COMPARISON`: technical asset exists, but the REV2 identity
  comparison evidence is not complete.
- `MISSING_FORMAL`: no real delivery exists.

Current aggregate status is intentionally split: engineering has accepted the
Player, Davis, Times Square, Harbor and Butler Study slots; canonical identity
is complete only for the embedded Study passport/globe and Study environment;
production remains blocked by missing formal scenes/NPC/audio and downstream
release gates. No `Production Visual PASS` is claimed.
