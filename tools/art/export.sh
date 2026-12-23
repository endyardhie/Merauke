#!/bin/sh
# Ekspor ikon dan logo ke assets/ (perlu google-chrome dan python3-pil). Jalankan dari akar repo.
set -e
T=$(mktemp -d)
shot() { google-chrome --headless=new --hide-scrollbars --user-data-dir="$T/p" --default-background-color=00000000 --window-size="$2" --virtual-time-budget=3000 --screenshot="$T/$1.png" "file://$PWD/tools/art/$1.html" 2>/dev/null; }
shot icon 1024,1024; shot logo 1220,660
python3 - "$T" <<'PY'
import sys; from PIL import Image
t = sys.argv[1]; i = Image.open(t + '/icon.png').convert('RGB').crop((0, 0, 1024, 1024))
for s in (180, 192, 512): i.resize((s, s), Image.LANCZOS).save(f'assets/icon-{s}.png', optimize=True)
l = Image.open(t + '/logo.png').convert('RGBA'); l.crop(l.getbbox()).save('assets/logo.webp', quality=90)
print(l.getbbox())
PY
