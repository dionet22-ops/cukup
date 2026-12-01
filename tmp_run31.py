import subprocess
import sys

cwd, out = sys.argv[1], sys.argv[2]
cmd = sys.argv[3:]
p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", shell=False)
with open(out, "w", encoding="utf-8") as f:
    f.write(f"RC={p.returncode}\n--- stdout ---\n{p.stdout}\n--- stderr ---\n{p.stderr}\n")
