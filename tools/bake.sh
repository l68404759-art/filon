#!/bin/sh
# Recalcule les trois cartes en qualité finale : sh tools/bake.sh
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
for m in depot canyon givre; do "$B" -b -P tools/blender/levels.py -- $m 2>&1 | grep -E "TRIS|IMAGE|EXPORT|Error|line [0-9]"; done
