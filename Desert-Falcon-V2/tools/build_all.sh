#!/bin/sh
# Rebuild every game asset from the reference images in tools/src.
set -e
cd "$(dirname "$0")"
mkdir -p work ../assets/sprites ../assets/bg ../assets/ui
python3 cutout.py isnet-anime src/hero_raven.png:work/raven.png src/hero_luna.png:work/luna.png src/hero_nova.png:work/nova.png src/hero_titan.png:work/titan.png
python3 prep_heroes.py
python3 build_heroes.py
python3 cut_parts.py
python3 build_env.py
python3 build_ui.py
python3 build_sw.py
