#!/bin/zsh
set -e

WHP_PACKAGE_ROOT="${0:A:h}"
WHP_PREVIEW_PORT="4173"
WHP_PREVIEW_LOG="/tmp/world-heart-passport-m34-preview.log"

cd "$WHP_PACKAGE_ROOT"

if ! command -v python3 >/dev/null 2>&1; then
  echo "未找到 python3。请安装 Node.js/pnpm 后在本目录运行：pnpm install && pnpm dev"
  read -r "?按回车键退出。"
  exit 1
fi

python3 -m http.server "$WHP_PREVIEW_PORT" --directory dist/public >"$WHP_PREVIEW_LOG" 2>&1 &
WHP_PREVIEW_PID=$!
trap 'kill "$WHP_PREVIEW_PID" 2>/dev/null || true' EXIT INT TERM

sleep 1
open "http://localhost:${WHP_PREVIEW_PORT}/"

echo "《世界心动护照》Day 1 M3.4 已启动：http://localhost:${WHP_PREVIEW_PORT}/"
echo "请保持本窗口开启；按 Control-C 停止试玩。"
wait "$WHP_PREVIEW_PID"
