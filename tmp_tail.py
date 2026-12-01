import os
import re

root = os.path.dirname(os.path.abspath(__file__))
raw = open(os.path.join(root, "tmp_fe.txt"), "rb").read()
text = raw.decode("utf-16") if raw[:2] == b"\xff\xfe" else raw.decode("utf-8", "replace")
text = re.sub(r"\x1b\[[0-9;]*m", "", text)
lines = text.splitlines()
keep = [l for l in lines if re.search(r"FAIL|Test Files|Tests  |EXIT|Error|expected|×", l)]
open(os.path.join(root, "tmp_fe8.txt"), "w", encoding="utf-8").write(
    f"total lines {len(lines)}\n" + "\n".join(keep[:300]) + "\n----TAIL----\n" + "\n".join(lines[-15:])
)
