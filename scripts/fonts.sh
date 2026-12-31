#!/usr/bin/env bash
# Subset the full font files in src/fonts to the characters the content uses.
# Needs: fonttools (with brotli) on PATH. Run from the repository root.
set -euo pipefail

python3 - <<'PY'
import glob, pathlib
chars = set()
for f in glob.glob('content/**/*.md', recursive=True):
    chars |= set(pathlib.Path(f).read_text())
chars |= set("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ .,;:!?'\"()[]{}&@#$%*+-=/\\|<>_~^`\u00b7\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u2197\u21a9\u2192\u2190")
pathlib.Path('/tmp/site-chars.txt').write_text(''.join(sorted(c for c in chars if c.isprintable())))
PY

FEATURES='kern,liga,clig,calt,onum,lnum,pnum,tnum,case,ccmp,mark,mkmk'
mkdir -p assets/fonts

for f in newsreader-roman newsreader-italic; do
  fonttools varLib.instancer "src/fonts/$f.woff2" wght=300:520 --output="/tmp/$f-inst.woff2" >/dev/null
  pyftsubset "/tmp/$f-inst.woff2" --text-file=/tmp/site-chars.txt --flavor=woff2 \
    --layout-features="$FEATURES" --output-file="assets/fonts/$f.woff2"
done

pyftsubset src/fonts/fragment-mono-roman.woff2 --text-file=/tmp/site-chars.txt --flavor=woff2 \
  --layout-features="$FEATURES" --output-file=assets/fonts/fragment-mono-roman.woff2

ls -la assets/fonts
