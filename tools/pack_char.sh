#!/bin/bash
# Shrink built characters for the web: pack_char.sh name... (full) or name:lo (crowd version, fewer triangles and smaller pictures)
cd "$(dirname "$0")/.." || exit 1
for a in "$@"; do (
  n=${a%%:*}; K="--compress meshopt --texture-compress webp --flatten false --join false --palette false --instance false"
  if [ "$a" = "$n" ]; then npx gltf-transform optimize /tmp/w/$n.glb public/models/$n.glb $K --texture-size 2048 --simplify false
  else npx gltf-transform optimize /tmp/w/$n.glb public/models/${n}_lo.glb $K --texture-size 512 --simplify true --simplify-ratio 0.35 --simplify-error 0.002; fi >/tmp/w/pack_$n.log 2>&1 || cat /tmp/w/pack_$n.log
) & done; wait; ls -l public/models
