#!/bin/bash
# Builds a PragatStage release from this folder (run on a Mac: npm install first).
# Makes dist/release-<version>/ with the 5 installers, update.json (checksums calculated from the built files) and SHA256SUMS.txt.
# Usage: scripts/build-release.sh "First note" "Second note" ...
set -e
cd "$(dirname "$0")/.."
V=$(node -p "require('./package.json').version"); T=$(mktemp -d)
REPO=https://github.com/bkt-baps-solutions/pragatstage/releases
# Mac: the zips are used by the in-app updater; the DMGs are for people downloading by hand.
for a in arm64 x64; do npx electron-builder --mac zip --$a -c.mac.identity=- -c.mac.hardenedRuntime=false; done
for a in arm64 x64; do
  src=$([ $a = arm64 ] && echo mac-arm64 || echo mac); mkdir -p "$T/$a"
  ditto "dist/$src/Lumen.app" "$T/$a/PragatStage.app"; ln -sfn /Applications "$T/$a/Applications"
  hdiutil create -quiet -ov -volname "PragatStage $V" -srcfolder "$T/$a" -format UDZO -fs HFS+ "dist/PragatStage-$V-mac-$a.dmg"
done
npx electron-builder --win
R=dist/release-$V; rm -rf "$R"; mkdir -p "$R"
cp "dist/PragatStage-$V-mac-arm64.dmg" "$R/PragatStage-Mac-Apple-Silicon.dmg"; cp "dist/PragatStage-$V-mac-x64.dmg" "$R/PragatStage-Mac-Intel.dmg"
cp "dist/PragatStage-$V-arm64-mac.zip" "$R/PragatStage-Mac-Apple-Silicon.zip"; cp "dist/PragatStage-$V-mac.zip" "$R/PragatStage-Mac-Intel.zip"
cp "dist/PragatStage-$V-windows-x64-setup.exe" "$R/PragatStage-Windows-Setup.exe"
node - "$R" "$V" "$REPO" "$@" <<'JS'
const [R, V, REPO, ...notes] = process.argv.slice(2), fs = require('fs'), crypto = require('crypto');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(`${R}/${f}`)).digest('hex');
const files = { 'mac-arm64': 'PragatStage-Mac-Apple-Silicon', 'mac-x64': 'PragatStage-Mac-Intel' };
const u = { version: V, date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), notes: notes.length ? notes : [`PragatStage ${V}`],
  downloads: { 'mac-arm64': `${REPO}/latest/download/PragatStage-Mac-Apple-Silicon.dmg`, 'mac-x64': `${REPO}/latest/download/PragatStage-Mac-Intel.dmg`, 'win-x64': `${REPO}/latest/download/PragatStage-Windows-Setup.exe` },
  page: `${REPO}/tag/v${V}`, install: {} };
for (const [k, f] of Object.entries(files)) u.install[k] = { url: `${REPO}/download/v${V}/${f}.zip`, sha256: sha(`${f}.zip`) };
u.install['win-x64'] = { url: `${REPO}/download/v${V}/PragatStage-Windows-Setup.exe`, sha256: sha('PragatStage-Windows-Setup.exe') };
fs.writeFileSync(`${R}/update.json`, JSON.stringify(u, null, 2) + '\n');
JS
(cd "$R" && shasum -a 256 *.dmg *.zip *.exe > SHA256SUMS.txt && ls -l && cat update.json)
