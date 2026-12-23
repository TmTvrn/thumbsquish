#!/bin/bash
# build, shoot the match view at 640 (or $2), and compare: tools/go.sh "query" [size] [crop]
S=/tmp/claude-0/s/908408837463/scratchpad; cd /home/user/thumbsquish; node build.mjs >/dev/null || exit 1
node tools/shot.mjs $S/a.png "match=1&$1" ${2:-640} | grep -v "GPU stall\|No avail\|not available"; python3 tools/cmp.py $S/a.png $S/c.png $3
