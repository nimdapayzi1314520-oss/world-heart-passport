#!/bin/zsh
set -eu
cd "${0:A:h}"
runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
if [[ ! -x "$runtime" ]]; then
  runtime="$(command -v node)"
fi
url=http://127.0.0.1:4197/
if curl -fsS --max-time 2 "$url" 2>/dev/null | grep -q '旅行者试衣间'; then
  open "$url"
  exit 0
fi
export WHP_OPEN_REVIEW=1
exec "$runtime" serve.mjs
