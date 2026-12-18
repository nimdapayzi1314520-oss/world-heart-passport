#!/bin/zsh
cd "${0:A:h}" || exit 1
exec python3 - <<'PY'
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.request import urlopen
import subprocess
url = "http://127.0.0.1:4202/"
try:
    server = ThreadingHTTPServer(("127.0.0.1",4202), SimpleHTTPRequestHandler)
except OSError:
    with urlopen(url,timeout=2) as page:
        if page.read(2048) != open("index.html","rb").read(2048):
            raise SystemExit("端口 4202 正被其他应用占用，请关闭该应用后重试。")
    subprocess.run(["open",url])
else:
    print("请保留此窗口。按 Control+C 停止试玩。",url,flush=True)
    subprocess.Popen(["open",url])
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
PY
