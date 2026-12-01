import subprocess

r = subprocess.run(["cmd.exe", "/c", "python scripts/hooks/engine_guard.py"], capture_output=True)
with open("tmp_out_43c.txt", "w", encoding="utf-8") as f:
    f.write("RETURNCODE %d\n" % r.returncode)
