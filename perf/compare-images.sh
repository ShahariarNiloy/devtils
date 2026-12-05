#!/bin/sh
# Interleaved before/after comparison for the image tools' memory fix.
#   perf/compare-images.sh [runs]        (default 10; the day run used 3)
# Needs the baseline build served on :3101 and the fixed build on :3100.
# Each comparison runs inside a 4 GB memory cap (one browser at a time), so a
# runaway tab is killed inside the scope instead of pressuring the machine.
set -u
RUNS="${1:-10}"
cd "$(dirname "$0")/.."
run() {
  systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 --quiet -- \
    npx tsx perf/harness/regress.ts --base-url http://localhost:3101 --head-url http://localhost:3100 \
    --tools "$1" --cases "$2" --throttle "$3" --runs "$RUNS" --name "$4" --timeout 300000
}
for t in image-compressor image-converter; do
  run "$t" photos-10,jpeg12mp-10 1,4 "img-$t-10-r$RUNS"
  run "$t" jpeg12mp-100 1 "img-$t-100-r$RUNS"
done
echo ALL-DONE
