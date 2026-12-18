"""Run Blender background work under a child pseudo-terminal on macOS."""
import errno
import os
import pty
import sys


if "--" not in sys.argv or len(sys.argv) < 4:
    raise SystemExit("Usage: run_headless_with_pty.py <blender> -- <blender arguments>")

separator = sys.argv.index("--")
blender = sys.argv[1]
arguments = sys.argv[separator + 1:]
pid, fd = pty.fork()
if pid == 0:
    os.execv(blender, [blender, *arguments])

while True:
    try:
        data = os.read(fd, 4096)
        if not data:
            break
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()
    except OSError as error:
        if error.errno == errno.EIO:
            break
        raise

_, status = os.waitpid(pid, 0)
raise SystemExit(os.waitstatus_to_exitcode(status))
