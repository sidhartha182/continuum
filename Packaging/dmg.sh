#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash build.sh
base="$PWD"
stage=$(mktemp -d "$base/build/release.XXXXXX")
mkdir "$stage/image" "$stage/mount"
mounted=0
finish(){
 if [ "$mounted" = 1 ]; then hdiutil detach "$stage/mount" -quiet || return; fi
 case "$stage" in "$base"/build/release.*) rm -rf "$stage";; esac
}
trap finish EXIT
ditto build/Continuum.app "$stage/image/Continuum.app"
ln -s /Applications "$stage/image/Applications"
cp "Packaging/Read Me.txt" "$stage/image/Read Me.txt"
hdiutil create -quiet -ov -format UDZO -volname Continuum -srcfolder "$stage/image" "$stage/Continuum.dmg"
hdiutil verify "$stage/Continuum.dmg" -quiet
hdiutil attach -nobrowse -readonly -mountpoint "$stage/mount" "$stage/Continuum.dmg" -quiet
mounted=1
file="$stage/mount/Continuum.app"
codesign --verify --strict --deep "$file"
test "$(readlink "$stage/mount/Applications")" = /Applications
test -s "$stage/mount/Read Me.txt"
plutil -lint "$file/Contents/Info.plist"
diff -qr "$file/Contents/Resources/UI" UI
cmp "$file/Contents/MacOS/Continuum" build/Continuum.app/Contents/MacOS/Continuum
CONTINUUM_QA=1 "$file/Contents/MacOS/Continuum" 2>"$stage/launch.txt" &
pid=$!
sleep 5
kill -0 "$pid"
kill -TERM "$pid"
wait "$pid" || test "$?" = 143
python3 - "$stage/launch.txt" <<'PY'
import sys,os,pathlib,tempfile,sqlite3,shutil
text=pathlib.Path(sys.argv[1]).read_text()
folder=pathlib.Path(next(l.split(': ',1)[1] for l in text.splitlines() if l.startswith('Test storage: ')))
assert folder.parent.resolve()==pathlib.Path(tempfile.gettempdir()).resolve() and folder.name.startswith('Continuum-QA-')
assert (folder/'library.sqlite').exists()
db=sqlite3.connect(folder/'library.sqlite')
assert db.execute('pragma integrity_check').fetchone()==('ok',)
db.close()
shutil.rmtree(folder)
PY
hdiutil detach "$stage/mount" -quiet
mounted=0
mv "$stage/Continuum.dmg" Continuum.dmg
shasum -a 256 Continuum.dmg > Continuum.dmg.sha256
ls -lh Continuum.dmg
cat Continuum.dmg.sha256
