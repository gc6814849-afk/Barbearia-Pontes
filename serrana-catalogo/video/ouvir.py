import sys, subprocess, numpy as np
from faster_whisper import WhisperModel
M = WhisperModel(sys.argv[1] if sys.argv[1] in ("small","base","medium") else "small", device="cpu", compute_type="int8")
for f in sys.argv[2:]:
    raw = subprocess.run(["ffmpeg","-v","quiet","-i",f,"-f","f32le","-ac","1","-ar","16000","-"],capture_output=True).stdout
    a = np.frombuffer(raw, np.float32)
    segs,_ = M.transcribe(a, language="pt", beam_size=5)
    print(f, "|", " ".join(s.text.strip() for s in segs))
