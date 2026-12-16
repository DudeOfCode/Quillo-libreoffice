#!/usr/bin/env bash
# Downloads the LibreOffice WebAssembly engine (pinned) and installs it into the app's assets.
# ~250 MB, MPL-2.0. Needs Node.js 18+ (npm). Safe to re-run: it skips work if the engine is present.
set -euo pipefail

[[ "${SKIP_LO:-0}" == "1" ]] && { echo "SKIP_LO=1: not fetching the LibreOffice engine (app will use its built-in fallbacks)"; exit 0; }

VERSION="2.7.2"                                   # @matbee/libreoffice-converter (LibreOffice 24.8)
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="$HERE/../app/src/main/assets/lo"
STAMP="$DEST/.engine-version"

if [[ -f "$STAMP" && "$(cat "$STAMP")" == "$VERSION" && -f "$DEST/soffice.wasm" ]]; then
  echo "LibreOffice engine $VERSION already installed."; exit 0
fi

command -v npm >/dev/null || { echo "npm is required to fetch the LibreOffice engine (install Node.js 18+)"; exit 1; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
echo "Downloading @matbee/libreoffice-converter@$VERSION …"
( cd "$TMP" && npm pack "@matbee/libreoffice-converter@$VERSION" --silent && tar xzf ./*.tgz )

PKG="$TMP/package"
rm -rf "$DEST"; mkdir -p "$DEST"
cp "$PKG/dist/browser.js"                    "$DEST/"
cp "$PKG/dist/browser.worker.global.js"      "$DEST/"
cp "$PKG/wasm/soffice.js"                    "$DEST/"
cp "$PKG/wasm/soffice.worker.js"             "$DEST/"
cp "$PKG/wasm/soffice.wasm"                  "$DEST/"
cp "$PKG/wasm/soffice.data"                  "$DEST/"
echo "$VERSION" > "$STAMP"
echo "Installed LibreOffice engine into $DEST"; du -sh "$DEST"
