import io
import os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
p = "frontend/src/microapps/screens.test.tsx"
s = io.open(p, encoding="utf-8", newline="").read()
a = s.index("interface ShopLine {")
b = s.index("const [planKey]")
s = s[:a] + s[b:]
a = s.index("function shoppingLines(")
b = s.index("function setup()")
s = s[:a] + s[b:]
s = s.replace(
    "import { bundleIndex, bundleJson, demoProfile, findEntry, liveFetch }",
    "import { bundleJson, demoProfile, findEntry, liveFetch }",
)
io.open(p, "w", encoding="utf-8", newline="").write(s)
print("bundleIndex" in s)
