#!/usr/bin/env bash
# Assemble the deployable site into dist/ from the source files in this repo.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist
cp index.html style.css app.js ui.js globe.js communes.js regions.js world.js dist/
cp -r data dist/data
cp -r fonts dist/fonts
echo "built dist/"
