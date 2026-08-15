#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "Video counts:"
for d in videos/lvp videos/cosmos2.5 videos/cosmos3-seed101; do
  count=$(find "$d" -maxdepth 1 -type f -iname '*.mp4' | wc -l | tr -d ' ')
  size=$(du -sh "$d" | awk '{print $1}')
  echo "  $d: $count files, $size"
done

echo ""
echo "Largest video files:"
find videos -type f -iname '*.mp4' -print0 | xargs -0 du -h 2>/dev/null | sort -hr | head -10 || true

echo ""
echo "Total project size: $(du -sh . | awk '{print $1}')"
echo "GitHub rejects individual regular Git objects above 100 MB. Keep each committed video below that limit."
