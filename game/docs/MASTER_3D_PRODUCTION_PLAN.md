# World Heart Passport 3D — Master Production Ledger

Status: `IN DEVELOPMENT`
Release status: `DELIVERY CANDIDATE BLOCKED`
Scope authority: the approved MASTER PRODUCTION PLAN supplied on 2026-08-27.

## Product definition

“3D 完整版”只表示纽约 Day 1–30 从开场到结局形成稳定、可发布的完整 3D 游戏闭环。其他城市保持锁定，不以空壳、预告或代理内容充当完成内容。程序化模型、二维全景和 DEV_PROXY 只可用于开发，不可获得 `FORMAL_ACCEPTED` 或 Production Visual PASS。

## Mandatory order

| Stage | Deliverable | Status | Exit authority |
|---|---|---|---|
| 0 | Baseline freeze and repository audit | `PASS` | `docs/checkpoints/STAGE_0_REPORT.md` |
| 1 | Real 3D toolchain | `PASS` | `docs/checkpoints/STAGE_1_REPORT.md` |
| 2 | Formal player character | `PASS` | `docs/checkpoints/STAGE_2_REPORT.md`; formal player GLB, five clips, provenance, production gate and Babylon runtime acceptance. |
| 3 | Formal Davis/main-NPC pipeline | `PASS` | `docs/checkpoints/STAGE_3_REPORT.md`; formal Davis GLB, Idle/Dialogue, independent atomic actor and canonical encounter runtime acceptance. |
| 4 | New York world kit | `IN PROGRESS — STUDY + HARBOR ACCEPTED / 3 DELIVERIES MISSING` | Times Square, Harbor and Butler Study are formally accepted. Heartline Lobby, Heartline Room and the shared NPC kit retain strict intake/runtime/release gates and remain `MISSING_FORMAL`. See `docs/checkpoints/STAGE_4_REPORT.md` and `docs/checkpoints/STAGE_4D_HARBOR_REPORT.md`. |
| 5 | Environment quality contract | `PASS — FORMAL TIMES SQUARE VERTICAL SLICE` | The exact Stage 5 runtime-accepted GLB is installed at the formal slot, passes Blender/Babylon geometry/material/spawn/collision/navigation/camera/performance and Davis-checkpoint gates, and is isolated from the development review root. See `docs/checkpoints/STAGE_5_REPORT.md`. |
| 6 | New York visual language | `PENDING` | Approved lighting, palette, density and material language. |
| 7 | Opening flow | `PENDING` | Start-to-arrival flow at release quality with locked media intact. |
| 8 | Day 1 gold standard | `PENDING` | Complete formal 3D Day 1 vertical slice; no proxy visual pass. |
| 9 | Core gameplay | `PENDING` | Exploration, city, relationship and discovery systems. |
| 10 | Quest presentation | `PENDING` | Premium, readable quest and objective presentation. |
| 11 | Camera and movement | `PENDING` | Release-quality locomotion, collision and camera behavior. |
| 12 | Day 2–24 production | `PENDING` | Authored, playable daily content using approved pipelines. |
| 13 | Day 25–29 decision arc | `PENDING` | Complete decision arc and relationship consequences. |
| 14 | Day 30 ending system | `PENDING` | Complete endings, credits and post-ending save behavior. |
| 15 | Audio | `BLOCKED` | Licensed final music, ambience, SFX, voice plan and mix. |
| 16 | World feel | `PENDING` | Final density, responsiveness, polish and regression closeout. |

## Checkpoint rule

Every stage must be implemented, run, tested, visually inspected where possible, stress-tested, repaired, documented and closed by a stage report. Work cannot skip ahead when a report says `Allowed to proceed: NO`.

Current next authority: Stage 4 formal production/intake for Heartline Lobby
first, then Heartline Room and the shared NPC kit. Butler Study and Harbor have
passed their scoped formal acceptance; the three remaining strict GLB/runtime
contracts are implemented and remain `MISSING_FORMAL`. Only after Stage 4 closes may work
proceed to visual language, opening polish, Day 1 Gold, audio, playability,
performance hardening and regression. Day 2, Delivery Candidate status and
overall Production Visual PASS remain unauthorized.

## Release gate

No build may be called a Delivery Candidate until asset, 3D, game-loop, story, save, visual, playability, performance, audio and regression gates all pass. `pnpm build` success alone is not release approval. Production/Visual-PASS builds must use a gate that rejects missing formal assets.
