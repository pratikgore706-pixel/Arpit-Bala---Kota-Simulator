#!/bin/bash
# build characters in parallel: tools/chars.sh arpit pappu ...
cd "$(dirname "$0")/.."; PY=${PY:-/home/user/bl/bin/python}
printf '%s\n' "$@" | xargs -P4 -I{} sh -c "$PY tools/build_char.py {} > /tmp/w/{}.log 2>&1 || (echo FAIL {}; grep -B6 Error /tmp/w/{}.log | tail -12)"
