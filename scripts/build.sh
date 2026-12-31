#!/usr/bin/env bash
# Build every target in build.yaml in parallel and copy the .uf2 files to ./firmware.
# Usage: scripts/build.sh [--clean] [--docker] [target-name ...]
#   --clean   wipe build dirs (keeps the downloaded west workspaces)
#   --docker  run inside the zmkfirmware/zmk-build-arm image (default when no native Zephyr SDK is found)
# Native mode needs: python3 + pyyaml, west, cmake, ninja, git and a Zephyr SDK 0.16.x (ZEPHYR_SDK_INSTALL_DIR).
# build.yaml entries: board, shield, artifact-name, cmake-args as in ZMK, plus
#   fork: moergo   build with the MoErgo ZMK fork (Glove80/Go60) instead of upstream ZMK v0.3.0
#   keymap: path   use this keymap (and the .conf next to it, if any) instead of config/
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE=zmkfirmware/zmk-build-arm:3.5-branch
# Optional overrides for testing other MoErgo firmware, e.g. per-key RGB:
#   MOERGO_REF=refs/pull/36/head EXTRA_CONF=CONFIG_EXPERIMENTAL_RGB_LAYER=y NAME_SUFFIX=_rgb scripts/build.sh go60 glove80
MOERGO_REF="${MOERGO_REF:-}"; EXTRA_CONF="${EXTRA_CONF:-}"; NAME_SUFFIX="${NAME_SUFFIX:-}"
MOERGO_REV=$(cat "$REPO/scripts/moergo-rev")   # moergo-sc/zmk tag v26.09 (latest release)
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
B="$REPO/.build"; mkdir -p "$B" "$REPO/firmware"
[ "$CLEAN" = 1 ] && rm -rf "$B/out"

# mapfile of: fork|board|shield|name|keymap|cmake-args   (targets whose keymap is missing are skipped)
mapfile -t JOBS < <(python3 "$REPO/scripts/targets.py" "$REPO")
want() { [ ${#ONLY[@]} -eq 0 ] && return 0; for o in "${ONLY[@]}"; do [ "$o" = "$1" ] || [ "$o" = "${1%-[lr]h}" ] && return 0; done; return 1; }
need_fork() { for j in "${JOBS[@]}"; do IFS='|' read -r f _ _ n _ _ <<<"$j"; [ "$f" = "$1" ] && want "$n" && return 0; done; return 1; }

# registers Zephyr with CMake (lives in $HOME, so it is not part of the cached workspace) and installs python deps
prep() { west zephyr-export >/dev/null; pip install -q -r zephyr/scripts/requirements-base.txt pyelftools 2>/dev/null || true; }
setup_upstream() {  # upstream ZMK, pinned by config/west.yml
  local ws="$B/ws"; mkdir -p "$ws/config"
  if ! cmp -s "$REPO/config/west.yml" "$ws/config/west.yml" || [ ! -d "$ws/zmk" ]; then
    cp "$REPO/config/west.yml" "$ws/config/west.yml"; cd "$ws"
    [ -d .west ] || west init -l config
    west update --fetch-opt=--filter=tree:0
  fi
  cd "$ws"; prep
}
setup_moergo() {  # MoErgo fork, pinned by MOERGO_REV above
  local ws="$B/ws-moergo"
  if [ -n "$MOERGO_REF" ]; then ws="$B/ws-moergo-ref"; MOERGO_REV=$(git ls-remote https://github.com/moergo-sc/zmk "$MOERGO_REF" | cut -f1); fi
  if [ ! -f "$ws/.rev-$MOERGO_REV" ]; then
    rm -rf "$ws"; mkdir -p "$ws/zmk"; cd "$ws/zmk"
    git init -q; git fetch -q --depth 1 https://github.com/moergo-sc/zmk "$MOERGO_REV"; git checkout -q FETCH_HEAD
    cd "$ws"; mkdir .west; printf "[manifest]\npath = zmk\nfile = app/west.yml\n" > .west/config
    west update --fetch-opt=--filter=tree:0
    touch ".rev-$MOERGO_REV"
  fi
  cd "$ws"; prep
}
need_fork upstream && setup_upstream
need_fork moergo && setup_moergo

export CCACHE_DIR="$B/ccache"
LAUNCH=(); command -v ccache >/dev/null && LAUNCH=(-DCMAKE_C_COMPILER_LAUNCHER=ccache)
build() {
  local base fork board shield name keymap args cfg ws extra=()
  IFS='|' read -r fork board shield name keymap args <<<"$1"
  want "$name" || return 0
  if [ -n "$NAME_SUFFIX" ] && [ "$fork" = moergo ]; then name="${name%-[lr]h}${NAME_SUFFIX}-${name##*-}"; fi
  if [ "$fork" = moergo ]; then ws="$B/ws-moergo"; [ -n "$MOERGO_REF" ] && ws="$B/ws-moergo-ref"; extra=(); else ws="$B/ws"; extra=(-DZMK_EXTRA_MODULES="$REPO"); fi
  cfg="$REPO/config"
  if [ -n "$keymap" ]; then  # stage the keymap as <board>.keymap in its own config dir
    cfg="$B/cfg/$name"; rm -rf "$cfg"; mkdir -p "$cfg"
    base="${board%_[lr]h}"; cp "$REPO/$keymap" "$cfg/$base.keymap"
    [ -f "${REPO}/${keymap%.keymap}.conf" ] && cp "${REPO}/${keymap%.keymap}.conf" "$cfg/$base.conf"
    # per-key RGB layer colours only exist in MoErgo PR 36; drop the setting for release builds
    [ -z "$MOERGO_REF" ] && [ -f "$cfg/$base.conf" ] && sed -i '/^CONFIG_EXPERIMENTAL_RGB_LAYER=/d' "$cfg/$base.conf"
    [ -n "$EXTRA_CONF" ] && [ "$fork" = moergo ] && printf "\n%s\n" "$EXTRA_CONF" >> "$cfg/$base.conf"
    [ -f "$(dirname "$REPO/$keymap")/info.json" ] && cp "$(dirname "$REPO/$keymap")/info.json" "$cfg/"
  fi
  sh=(); [ "$shield" != - ] && sh=(-DSHIELD="$shield")
  cd "$ws"
  if west build -s zmk/app -d "$B/out/$name" -b "$board" -- "${sh[@]}" -DZMK_CONFIG="$cfg" "${extra[@]}" \
       "${LAUNCH[@]}" $args >"$B/$name.log" 2>&1; then
    cp "$B/out/$name/zephyr/zmk.uf2" "$REPO/firmware/$name.uf2"; echo "OK   $name"
  else echo "FAIL $name (full log: .build/$name.log)"; grep -E "error|Error|ERROR" "$B/$name.log" | head -20; return 1; fi
}
command -v ccache >/dev/null && ccache -z >/dev/null
SECONDS=0; pids=(); rc=0
for j in "${JOBS[@]}"; do build "$j" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || rc=1; done
# MoErgo boards: join the halves into one file (left then right) like MoErgo'"'"'s own build does
for l in "$REPO"/firmware/*-lh.uf2; do [ -f "$l" ] || continue; r="${l%-lh.uf2}-rh.uf2"; [ -f "$r" ] && cat "$l" "$r" > "${l%-lh.uf2}.uf2" && echo "JOINED $(basename "${l%-lh.uf2}").uf2"; done
echo "built in ${SECONDS}s"; command -v ccache >/dev/null && ccache -s | grep -iE "hit|miss" | head -4
exit $rc
