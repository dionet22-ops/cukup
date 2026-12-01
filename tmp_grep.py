import glob, io, os, re, sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))
pat = re.compile(sys.argv[1])
for f in glob.glob("frontend/src/**/*.*", recursive=True):
    if not f.endswith((".ts", ".tsx", ".json")):
        continue
    for i, l in enumerate(io.open(f, encoding="utf-8")):
        if pat.search(l):
            print(f"{f}:{i + 1}: {l.strip()[:160]}")
