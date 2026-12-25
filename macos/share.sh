#!/bin/bash
# Notarizes Saltbound.app and packs it as Saltbound-macOS.zip. Needs a Developer ID build.
set -euo pipefail
cd "$(dirname "$0")/.."
pack() { ditto -c -k --sequesterRsrc --keepParent Saltbound.app Saltbound-macOS.zip; }
pack
xcrun notarytool submit Saltbound-macOS.zip --keychain-profile "${NOTARY_PROFILE:-emoji-picker-macos-notary}" --wait
xcrun stapler staple Saltbound.app
pack
ls -lh Saltbound-macOS.zip
