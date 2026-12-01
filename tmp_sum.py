import io
import json

d = json.load(open("frontend/vt.json", encoding="utf-8"))
out = [f"total={d['numTotalTests']} failed={d['numFailedTests']} failedSuites={d['numFailedTestSuites']}"]
for r in d["testResults"]:
    failed = [a for a in r["assertionResults"] if a["status"] == "failed"]
    if r["status"] == "failed" and not r["assertionResults"]:
        out.append(f"SUITE {r['name'][-70:]}: {r['message'][:300]}")
    for a in failed:
        msg = (a.get("failureMessages") or [""])[0][:300].replace("\n", " ")
        out.append(f"{r['name'][-50:]} :: {a['fullName'][:100]} :: {msg}")
io.open("tmp_sum.txt", "w", encoding="utf-8").write("\n".join(out))
