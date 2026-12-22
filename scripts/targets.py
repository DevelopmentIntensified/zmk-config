"""Print build.yaml targets as fork|board|shield|name|keymap|cmake-args, one per line.
With --json, print a JSON list of names (used by CI). Targets whose keymap file is missing are skipped."""
import json, os, sys, yaml
repo = sys.argv[1]
names = []
d = yaml.safe_load(open(os.path.join(repo, "build.yaml"))) or {}
rows = list(d.get("include", []))
for b in d.get("board", []):
    for s in d.get("shield", [None]):
        rows.append({"board": b, "shield": s})
for r in rows:
    km = r.get("keymap", "")
    if km and not os.path.exists(os.path.join(repo, km)):
        print(f"skipping {r['board']}: {km} not found", file=sys.stderr); continue
    name = r.get("artifact-name") or "-".join(x for x in (r.get("shield"), r["board"]) if x)
    jn = name[:-3] if r.get("fork") == "moergo" and name[-3:] in ("-lh", "-rh") else name
    if not any(n["name"] == jn for n in names): names.append({"name": jn, "fork": r.get("fork", "upstream")})
    if "--json" not in sys.argv: print("|".join([r.get("fork", "upstream"), r["board"], r.get("shield") or "-", name, km, r.get("cmake-args", "")]))
if "--json" in sys.argv: print(json.dumps(names))
# CI builds cache the west workspace and ccache
