# STORY_BIBLE.md — 30 天剧情与分支设定

更新：2026-12-16 ｜ 历史恢复 + 明确标注的新设计

## 时间线（历史 restored）
- Day1-2：Davis M/C（纽约）｜ Day3-4：Noah M/C（温哥华）｜ Day5-6：Luca M/C（里约）｜ Day7：Davis B
- Day8-9：Minato M/C（东京）｜ Day10-11：Jaewon M/C（首尔）｜ Day12-13：Élian M/C（日内瓦）
- Day14-15：Conor + Alonso M/C（都柏林/巴塞罗那）｜ Day16-17：Mikkel M/C（哥本哈根）
- Day18：Noah + Luca B ｜ Day19：Minato + Jaewon + Élian B ｜ Day20：Conor + Mikkel + Alonso B（均在新加坡转运节点）
- Day21：锁线抉择 ｜ Day22-29：九位男主专属路线（8 天）｜ Day30：最终章

## 核心选择（历史 restored）
每天每场三个选项：主动靠近并说清立场（positive）／先倾听给空间（steady）／保持距离（distant）。
效果：A/T/C 角色数值、正向旗标（keyFlags.positive 按 M/C/B 取 0/1/2）、visit_place 印章、关系阶段；distant 为 T-3 / S+2。
选择只在场景未完成时可用，完成后锁定（历史 complete_core_event 语义）。

## 多条件章节解锁（V4 新设计）
7 类条件：主线 / 支线 / 好感度 / 护照印章 / 城市探索 / 隐藏事件 / 独行挑战；any/all 两种模式；关键伏笔不可绕过。
Day21 为 all 模式（锁线事件 + 6 枚印章）。

## 结局（历史 restored + 新设计判定）
优先级：角色 HE → memory_burn → 角色 BE → single_he → 角色 NE → 默认 NE。
HE 门槛 A55/T65/C50/S45/I50，需全部正向旗标且 boundaryBrokenCount ≤ 0；final_part / exclusivity_paused 阻断 HE；独行经 single_he 走独立完整路线。

## 独行路线（历史 restored）
8 段：独自抵达新加坡清晨 → 与九位朋友保持不占有联系 → 重新整理旅行计划 → 把自由与孤独分别写下 → 拒绝用关系证明价值 → 确认不进入排他关系 → 回看九国真实选择 → 为独自返程准备稳定自我锚。
