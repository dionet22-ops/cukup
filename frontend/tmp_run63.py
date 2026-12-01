import subprocess

cmds = [
    "npx.cmd vitest run src/microapps src/state src/app src/lib src/i18n",
    "npm.cmd run lint",
    "npm.cmd run build",
]
import os
os.chdir(r"D:\Dion Folder\20_Ventures\Kiro\cukup\frontend")
with open(r"D:\Dion Folder\20_Ventures\Kiro\cukup\frontend\tmp_out63.txt", "w", encoding="utf-8") as out:
    for c in cmds:
        out.write("=== COMMAND: " + c + "\n")
        out.flush()
        r = subprocess.run(["cmd.exe", "/c", c], capture_output=True, text=True, encoding="utf-8", errors="replace")
        out.write(r.stdout or "")
        out.write(r.stderr or "")
        out.write("\nRETURNCODE " + str(r.returncode) + "\n")
        out.flush()
    out.write("ALLDONE\n")
