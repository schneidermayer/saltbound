#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f dist/index.html ]]; then
  echo "Missing dist/index.html — run 'npm run build' first." >&2
  exit 1
fi
mkdir -p .work
tmp="$(mktemp -d .work/build.XXXXXX)"
trap 'rm -rf "$tmp"' EXIT
base="$tmp/Saltbound.app/Contents"
mkdir -p "$base/MacOS" "$base/Resources/Credits" "$tmp/Icon.iconset"
swiftc -O -swift-version 6 -target arm64-apple-macos14.0 macos/Saltbound.swift -o "$base/MacOS/Saltbound"
swift macos/Icon.swift "$tmp/Icon.iconset"
iconutil -c icns -o "$base/Resources/Saltbound.icns" "$tmp/Icon.iconset"
cp macos/Info.plist "$base"
tag="$(git describe --tags --abbrev=0 2>/dev/null || echo 0.0)"
commits="$(git rev-list "${tag}..HEAD" --count 2>/dev/null || echo 0)"
version="${tag}-${commits}"
build="$(git rev-list --count HEAD 2>/dev/null || echo 1)"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $version" -c "Set :CFBundleVersion $build" "$base/Info.plist"
cp -R dist "$base/Resources/Game"
cp docs/Map.md "$base/Resources/Credits/"
for dependency in three @fontsource-variable/manrope @fontsource-variable/cormorant-garamond; do
  cp "node_modules/$dependency/LICENSE" "$base/Resources/Credits/$(basename "$dependency").txt"
done
# Developer ID when the keychain has one, ad-hoc otherwise.
identity="$(security find-identity -v -p codesigning | sed -n '/Developer ID Application/{s/.*"\(.*\)"/\1/p;q;}')"
codesign --force --options runtime --timestamp --sign "${identity:--}" "$tmp/Saltbound.app"
codesign --verify --strict "$tmp/Saltbound.app"
if [[ -d Saltbound.app ]]; then mv Saltbound.app "$tmp/previous.app"; fi
mv "$tmp/Saltbound.app" .
echo "Built $PWD/Saltbound.app ($version)"
