import sys, subprocess, json, wave, numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
import os
VOZ = os.environ.get("VOZ", "vozes/pt_BR-faber-medium.onnx")
V = PiperVoice.load(VOZ, config_path=VOZ + ".json")
def falar(texto, arq, ls=1.12):
    cfg = SynthesisConfig(length_scale=ls, noise_scale=0.5, noise_w_scale=0.4)
    with wave.open(arq, "wb") as w:
        V.synthesize_wav(texto, w, syn_config=cfg)
if __name__ == "__main__":
    for i, t in enumerate(json.load(open(sys.argv[1]))):
        falar(t, f"{sys.argv[2]}-{i:02d}.wav")
