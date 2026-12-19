# STORY_BIBLE.md — 32 天剧情与分支设定

更新：2026-12-19（32 天排期整合） ｜ 历史恢复 + 明确标注的新设计

## 时间线（32 天排期，gg 2026-12-18/19 拍板；M/C/B 主题文本为历史 restored，排期调整与 T/R 两场为 new-design）
- Day1-3：纽约 Davis M/C + Day3 曼哈顿试映室启程 T 场（零数值零旗标零印章）｜ Day4-5：Noah M/C（温哥华）｜ Day6-7：Luca M/C（里约），Day7 夜 Davis B 远程通话
- Day8-9：Minato M/C（东京）｜ Day10-11：Jaewon M/C（首尔）｜ Day12-13：Élian M/C（日内瓦）
- Day14-15：Conor M/C（都柏林）｜ Day16-17：Alonso M/C（巴塞罗那）｜ Day18-19：Mikkel M/C（哥本哈根）
- 新加坡汇合：Day20 Noah + Luca B + Davis 汇合 R 场（零数值）｜ Day21 Minato + Jaewon + Élian B ｜ Day22 Conor + Mikkel + Alonso B（同夜拆傍晚/夜晚/深夜，逐人汇合动机与场所为 new-design）
- Day23：锁线抉择（新加坡）｜ Day24-31：路线段回锁线角色城市（独行留新加坡），Day29 排他确认、Day31 补确认｜ Day32：回新加坡最终门站
- 九人主线数值公平：M/C/B 全 positive 均为好感 16 / 信任 22；T/R 与 D 场不补发旗标，隐藏剧情不补发正向旗标。

## 核心选择（历史 restored）
每天每场三个选项：主动靠近并说清立场（positive）／先倾听给空间（steady）／保持距离（distant）。
效果：A/T/C 角色数值、正向旗标（keyFlags.positive 按 M/C/B 取 0/1/2）、visit_place 印章、关系阶段；distant 为 T-3 / S+2。
选择只在场景未完成时可用，完成后锁定（历史 complete_core_event 语义）。

## 多条件章节解锁（V4 新设计）
7 类条件：主线 / 支线 / 好感度 / 护照印章 / 城市探索 / 隐藏事件 / 独行挑战；any/all 两种模式；关键伏笔不可绕过。
Day23 为 all 模式（6 枚印章入场，锁线选择本身不作入场条件）。

## 结局（历史 restored + 新设计判定）
优先级：角色 HE → 角色 BE → single_he → 角色 NE → 默认 NE（历史 memory_burn 不可达，已移除，旧存档迁移为 ne）。
HE 门槛好感 45 / 信任 55（gg 2026-12-18 下调，历史 A55/T65 已取代），需全部正向旗标（steady 与 positive 同样获得）、boundaryBrokenCount ≤ 0、排他已确认（Day29 或 Day31 补确认）；final_part 阻断 HE 且文案明示就此别过；锁线后 final_self 为好好告别再独行、按独行完整度判定；独行经 single_he 走独立完整路线。锁线门槛好感 24 / 信任 28。

## 独行路线（历史 restored）
8 段：独自抵达新加坡清晨 → 与九位朋友保持不占有联系 → 重新整理旅行计划 → 把自由与孤独分别写下 → 拒绝用关系证明价值 → 确认不进入排他关系 → 回看九国真实选择 → 为独自返程准备稳定自我锚。
