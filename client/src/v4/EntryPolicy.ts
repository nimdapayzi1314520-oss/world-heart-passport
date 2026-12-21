/**
 * 单入口策略：玩家默认入口只有统一路线（纽约 Day1-3 → 十城 → 新加坡汇合
 * → 锁线/独行 → 结局），进度只存 whp-v4-save 多槽。
 * ?mode=3d / ?mode=v3 / ?mode=world 是开发试玩台：URL 保留供开发核对，
 * 但不在玩家界面露出链接；带 ?dev=1 时才显示开发链接。
 */
export function showDevLinks(search: string): boolean {
  try {
    return new URLSearchParams(search).get("dev") === "1";
  } catch {
    return false;
  }
}

export const DEV_BANNER_TEXT = "开发试玩台 · 进度不与正式旅程互通 · 正式入口在首页";
