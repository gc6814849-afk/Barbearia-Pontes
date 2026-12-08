#!/usr/bin/env bash
# Vídeo tutorial "Como usar os catálogos" (vertical 1080x1920, 30 fps).
# Requer: os PDFs já gerados (../pdf), poppler-utils, ffmpeg, Node + Playwright,
# Python com piper-tts e numpy, e a voz Piper pt_BR-faber-medium (CC0) em ./vozes
# (https://huggingface.co/rhasspy/piper-voices, pasta pt/pt_BR/faber/medium).
set -euo pipefail
cd "$(dirname "$0")"
PDF=../pdf/STIHL/00-Catalogo-STIHL-Serrana-Ferramentas-Completo.pdf
DW=../pdf/Marcas/01-DeWalt.pdf
mkdir -p voz pg web partes

echo "1/6 narração"
python3 -c "import json; r=json.load(open('roteiro.json')); json.dump([l[0] for s in r for l in s['linhas']], open('voz/linhas.json','w'), ensure_ascii=False)"
python3 falar.py voz/linhas.json voz/l
# opcional: conferir a pronúncia com  python3 ouvir.py small voz/l-*.wav  (faster-whisper)

echo "2/6 páginas do catálogo"
for n in 1 2 3 4 5 6 7 8 9 10 11 44 45 220 223 232 237 238 240; do
  pdftoppm -f $n -l $n -r 220 -png -singlefile "$PDF" pg/p$n 2>/dev/null
done
pdftoppm -f 1 -l 1 -r 220 -png -singlefile "$DW" pg/dewalt1 2>/dev/null
python3 - <<'PY'
from PIL import Image
import glob, os, numpy as np
for f in glob.glob("pg/*.png"):
    im = Image.open(f).convert("RGB"); h = round(im.height * 1300 / im.width)
    im.resize((1300, h), Image.LANCZOS).save("web/" + os.path.basename(f)[:-4] + ".jpg", quality=90)
Image.open("../cache/logos/serrana.png").save("web/logo.png")
g = np.random.default_rng(7).normal(128, 40, (256, 256)).clip(0, 255).astype("uint8")
Image.fromarray(g, "L").save("web/grain.png")
PY

echo "3/6 linha do tempo"
python3 tl.py
DUR=$(python3 -c "import json,math; print(math.ceil(json.load(open('tl.json'))[-1]['t1']))")

echo "4/6 áudio (voz + trilha + toques)"
node eventos.js
python3 audio.py
ffmpeg -v error -y -f f32le -ar 48000 -ac 2 -i mix.f32 -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 -c:a pcm_s16le audio.wav

echo "5/6 quadros ($DUR s)"
node render.js 30 "$DUR" 4 partes

echo "6/6 montagem"
: > partes/lista.txt
for k in 0 1 2 3; do echo "file 'parte-$k.mp4'" >> partes/lista.txt; done
ffmpeg -v error -y -f concat -safe 0 -i partes/lista.txt -i audio.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest Como-usar-os-catalogos-Serrana-Ferramentas.mp4
echo "pronto: video/Como-usar-os-catalogos-Serrana-Ferramentas.mp4"
