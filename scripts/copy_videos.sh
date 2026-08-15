#!/usr/bin/env bash
set -euo pipefail

HARVARD_DIR="${1:-$HOME/Downloads/Harvard}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

copy_set() {
  local label="$1"
  local src="$2"
  local dst="$3"
  local expected="$4"

  echo ""
  echo "[$label]"
  echo "  source: $src"
  echo "  target: $dst"

  if [[ ! -d "$src" ]]; then
    echo "  ERROR: source directory does not exist."
    return 1
  fi

  mkdir -p "$dst"
  find "$src" -maxdepth 2 -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.webm' \) -print0 | while IFS= read -r -d '' f; do
    base="$(basename "$f")"
    # The current site data expects the evaluator/export filenames (0000.mp4, 0001.mp4, ...).
    cp -f "$f" "$dst/$base"
  done

  count=$(find "$dst" -maxdepth 1 -type f -iname '*.mp4' | wc -l | tr -d ' ')
  size=$(du -sh "$dst" | awk '{print $1}')
  echo "  copied: $count mp4 files ($size)"
  if [[ "$count" != "$expected" ]]; then
    echo "  WARNING: expected $expected mp4 files for the current data table."
  fi
}

copy_set "LVP" \
  "$HARVARD_DIR/LVP/robowm_lvp_records/robowm_lvp_68_numbered/videos" \
  "$ROOT/videos/lvp" 68

copy_set "Cosmos 3 seed101" \
  "$HARVARD_DIR/Cosmos3/seed101" \
  "$ROOT/videos/cosmos3-seed101" 68

copy_set "Cosmos 2.5" \
  "$HARVARD_DIR/Cosmos2.5/Videos" \
  "$ROOT/videos/cosmos2.5" 61

echo ""
echo "Done. Start a local server from: $ROOT"
echo "  python3 -m http.server 8000"
echo "Then open: http://localhost:8000"
