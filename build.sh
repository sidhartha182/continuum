#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p build
flags=(-swift-version 5 -target arm64-apple-macosx14.0 -module-cache-path "$PWD/build/modules")
name=Continuum
src=(Native/*.swift)
if [[ "${1:-}" == qa ]]; then
 name=Check
 flags+=(-D QA)
 src+=(Tests/NativeQA.swift)
else
 flags+=(-Osize -whole-module-optimization)
fi
dest="build/$name.app/Contents"
mkdir -p "$dest/MacOS" "$dest/Resources/UI"
cp Packaging/Info.plist "$dest/"
cp UI/*.js UI/*.html UI/*.css UI/*.txt "$dest/Resources/UI/"
if [[ "$name" == Check ]];then
 plutil -replace CFBundleIdentifier -string local.continuum.tests "$dest/Info.plist"
 cp Tests/integration.js "$dest/Resources/"
else
 if [[ ! -f build/AppIcon.icns || Packaging/Icon.swift -nt build/AppIcon.icns ]]; then
  swiftc "${flags[@]}" Packaging/Icon.swift -o build/icon-tool
  build/icon-tool
  dir=build/AppIcon.iconset
  mkdir -p "$dir"
  for i in 16 32 128 256 512;do
   sips -z "$i" "$i" build/icon.png --out "$dir/icon_${i}x$i.png" >/dev/null
   sips -z "$((i*2))" "$((i*2))" build/icon.png --out "$dir/icon_${i}x$i@2x.png" >/dev/null
  done
  iconutil -c icns "$dir" -o build/AppIcon.icns
 fi
 cp build/AppIcon.icns "$dest/Resources/"
fi
swiftc "${flags[@]}" "${src[@]}" -o "$dest/MacOS/Continuum"
codesign --force --sign - "$dest/.." 2>/dev/null
codesign --verify --strict "$dest/.."

