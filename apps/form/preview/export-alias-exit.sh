#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p .scratch/alias-exit-preview
scratch=$(mktemp -d "$PWD/.scratch/alias-exit-preview/build.XXXXXXXX")
stage="$scratch/project"
metro_tmp="$scratch/metro-tmp"
cleanup() {
  if [[ -d "$stage" ]]; then rm -r -- "$stage"; fi
  if [[ -d "$metro_tmp" ]]; then rm -r -- "$metro_tmp"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
mkdir -p "$stage/preview" "$metro_tmp"

cp -a --reflink=auto app.json package.json assets src node_modules "$stage/"
cp preview/alias-exit.tsx "$stage/preview/"
cd "$stage"
node -e '
  const fs = require("node:fs");
  const pkg = require("./package.json");
  fs.writeFileSync("package.json", JSON.stringify({ ...pkg, main: "./preview/alias-exit.tsx" }));
'
CI=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 EXPO_NO_DOTENV=1 NODE_ENV=production \
  EXPO_PUBLIC_FORM_API_URL=http://127.0.0.1:9 TMPDIR="$metro_tmp" \
  ./node_modules/.bin/expo export --platform web --max-workers 1 --output-dir "$scratch/web"
printf 'Alias and exit preview export: %s\n' "$scratch/web"
