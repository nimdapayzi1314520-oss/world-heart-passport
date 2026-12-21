/**
 * 九位男主立绘资产表（0.14.0-portraits）
 *
 * 资产在 assets-portraits/，命名 <leadId>-<expr>.webp，
 * expr = calm/smile/blush/serious/tired/surprised（原图 3 列×2 行：
 * 上排 平静/微笑/脸红，下排 认真/疲惫/惊讶）。
 * 0.15.0 起换 Codex 立绘包（leads_portraits）：54 张 512×576 RGBA
 * 透明 PNG（藤原凑为克制笑容版、卢卡已补同等高清，不再低清），
 * 裁 alpha bbox 留边 → 宽 384px WebP（q82），总量约 1.4MB。
 * 深色底抽查边缘无白边、浅色衣服未被吃。
 *
 * 对位（按 NineLeads 设定核对）：
 * davis 戴维斯·纽约 / mikkel 米克尔·哥本哈根 / conor 康纳·都柏林 /
 * noah 诺亚·温哥华（户外冲锋衣）/ jaewon 韩载元·首尔 /
 * minato 藤原凑·东京（和服）/ alonso 阿隆索·巴塞罗那 /
 * elian 埃利安·日内瓦 / luca 卢卡·里约（花衬衫）。
 */

import type { PortraitExpression } from "./PortraitExpression";

const modules = import.meta.glob<string>("./assets-portraits/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

/** leadId → expr → 图片 URL。缺图时返回 undefined，调用方不渲染立绘。 */
export const PORTRAITS: Readonly<Record<string, Partial<Record<PortraitExpression, string>>>> =
  (() => {
    const table: Record<string, Partial<Record<PortraitExpression, string>>> = {};
    for (const [path, url] of Object.entries(modules)) {
      const m = /\/([a-z]+)-(calm|smile|blush|serious|tired|surprised)\.webp$/.exec(path);
      if (!m) continue;
      (table[m[1]] ??= {})[m[2] as PortraitExpression] = url;
    }
    return table;
  })();

export function portraitUrl(
  leadId: string | null | undefined,
  expression: PortraitExpression,
): string | undefined {
  if (!leadId) return undefined;
  return PORTRAITS[leadId]?.[expression] ?? PORTRAITS[leadId]?.calm;
}

/** 待补高清清单（0.15.0 卢卡已补高清，现为空）。 */
export const PORTRAIT_LOW_RES_LEADS: readonly string[] = [];
