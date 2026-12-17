#!/bin/bash
set -eu
cd -- "$(dirname -- "$0")"
if ! command -v python3 >/dev/null 2>&1 || ! python3 --version >/dev/null 2>&1; then
  printf '请安装 Python 3，再运行此文件。\n'; exit 1
fi
url="http://127.0.0.1:3000/"
python3 -u -m http.server --bind 127.0.0.1 3000 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
sleep 1
if ! kill -0 "$server" 2>/dev/null; then
  printf '无法启动。请关闭此前正在使用 3000 端口的试玩服务器后重试。\n'; wait "$server"; exit 1
fi
printf '纽约开发试玩：%s\n关闭这个窗口会停止试玩服务器。\n' "$url"
if command -v open >/dev/null 2>&1; then open "$url" || true; fi
wait "$server"
