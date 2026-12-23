# Rekam semua kalimat game dengan Supertonic 3 (TTS lokal, lisensi OpenRAIL-M).
# Pakai: node tools/list-voices.mjs > daftar.json && python tools/make-voices.py daftar.json FOLDER_MODEL
# Perlu: pip install supertonic, dan ffmpeg. Rekaman yang sudah ada dilewati.
import json, os, subprocess, sys
import numpy as np
from supertonic import TTS

VOICE = {'pandu': 'F3', 'pria': 'M1', 'wanita': 'F2'}
clips = json.load(open(sys.argv[1])); tts = TTS(model_dir=sys.argv[2], auto_download=False)
styles = {k: tts.get_voice_style(v) for k, v in VOICE.items()}
for i, c in enumerate(clips):
    if os.path.exists(c['file']): continue
    os.makedirs(os.path.dirname(c['file']), exist_ok=True)
    wav, _ = tts.synthesize(c['speak'], voice_style=styles[c['voice']], lang='id', total_steps=16, speed=1.05)
    pcm = np.asarray(wav, dtype=np.float32).squeeze()
    # potong hening di ujung, samakan kenyaringan, mp3 mono kecil
    af = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.08'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-af', af, '-ar', '24000', '-b:a', '40k', '-map_metadata', '-1', c['file']], input=pcm.tobytes(), check=True)
    if i % 25 == 0: print(i, '/', len(clips), flush=True)
