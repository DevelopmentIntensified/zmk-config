#!/usr/bin/env bash
# Build every board/shield in build.yaml in parallel and copy the .uf2 files to ./firmware.
# Usage: scripts/build.sh [--clean] [--docker] [shield ...]
#   --clean   wipe build dirs (keeps the downloaded west workspace)
#   --docker  run inside the zmkfirmware/zmk-build-arm image (default if no native Zephyr SDK is found)
# Native mode needs: python3, cmake, ninja, and a Zephyr SDK 0.16.x (ZEPHYR_SDK_INSTALL_DIR).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE=zmkfirmware/zmk-build-arm:3.5-branch
CLEAN=0; DOCKER=auto; ONLY=()
for a in "$@"; do case $a in
  --clean) CLEAN=1;; --docker) DOCKER=1;; *) ONLY+=("$a");; esac; done
if [ "$DOCKER" = auto ]; then
  if [ -n "${ZEPHYR_SDK_INSTALL_DIR:-}" ] || ! command -v docker >/dev/null; then DOCKER=0; else DOCKER=1; fi
fi
if [ "$DOCKER" = 1 ] && [ -z "${IN_ZMK_DOCKER:-}" ]; then
  exec docker run --rm -e IN_ZMK_DOCKER=1 -v "$REPO:/repo" -w /repo "$IMAGE" \
    bash scripts/build.sh $([ $CLEAN = 1 ] && echo --clean) "${ONLY[@]}"
fi
WS="$REPO/.build/ws"   # workspace is cached between runs
mkdir -p "$WS/config" "$REPO/firmware"
if ! cmp -s "$REPO/config/west.yml" "$WS/config/west.yml" || [ ! -d "$WS/zmk" ]; then
  cp "$REPO/config/west.yml" "$WS/config/west.yml"
  cd "$WS"; [ -d .west ] || west init -l config
  west update --fetch-opt=--filter=tree:0
  west zephyr-export
  pip install -q -r zephyr/scripts/requirements-base.txt pyelftools 2>/dev/null || true
fi
cd "$WS"
[ "$CLEAN" = 1 ] && rm -rf "$REPO/.build/out"
# board/shield/artifact-name lines from build.yaml
mapfile -t JOBS < <(python3 - "$REPO/build.yaml" <<'PY'
import sys, yaml
d = yaml.safe_load(open(sys.argv[1])) or {}
rows = list(d.get("include", []))
for b in d.get("board", []):
    for s in d.get("shield", [None]): rows.append({"board": b, "shield": s})
for r in rows:
    name = r.get("artifact-name") or "-".join(x for x in (r.get("shield"), r["board"]) if x)
    print(r["board"], r.get("shield") or "-", name, r.get("cmake-args", ""), sep="|")
PY
)
export CCACHE_DIR="$REPO/.build/ccache"
LAUNCH=(); command -v ccache >/dev/null && LAUNCH=(-DCMAKE_C_COMPILER_LAUNCHER=ccache)
build() {
  IFS='|' read -r board shield name args <<<"$1"
  if [ ${#ONLY[@]} -gt 0 ] && [[ ! " ${ONLY[*]} " =~ " $shield " && ! " ${ONLY[*]} " =~ " $name " ]]; then return 0; fi
  sh=(); [ "$shield" != - ] && sh=(-DSHIELD="$shield")
  if west build -s zmk/app -d "$REPO/.build/out/$name" -b "$board" -- "${sh[@]}" \
       -DZMK_CONFIG="$REPO/config" -DZMK_EXTRA_MODULES="$REPO" ${LAUNCH[@]} $args \
       >"$REPO/.build/$name.log" 2>&1; then
    cp "$REPO/.build/out/$name/zephyr/zmk.uf2" "$REPO/firmware/$name.uf2"; echo "OK   $name"
  else echo "FAIL $name (see .build/$name.log)"; tail -20 "$REPO/.build/$name.log"; return 1; fi
}
export -f build; export -a LAUNCH 2>/dev/null; export REPO
declare -a pids=(); rc=0
for j in "${JOBS[@]}"; do build "$j" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || rc=1; done
exit $rc
