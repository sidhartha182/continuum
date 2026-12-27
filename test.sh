#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p Screenshots build
node Tests/logic.cjs
swiftc -Osize -swift-version 5 -target arm64-apple-macosx14.0 -module-cache-path "$PWD/build/modules" Native/{Store,Models,Files,Vault}.swift Tests/Storage.swift -o build/stress && build/stress
bash build.sh qa
CONTINUUM_QA=1 QA_SCREENSHOTS="$PWD/Screenshots" QA_IMAGE="$PWD/Screenshots/Dark.png" build/Check.app/Contents/MacOS/Continuum > build/native.log
head -1 build/native.log
tail -1 build/native.log
grep -q '^PASS' build/native.log
