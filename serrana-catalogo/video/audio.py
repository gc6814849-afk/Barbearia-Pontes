import json, subprocess, numpy as np
SR = 48000
rng = np.random.default_rng(3)
def load(f):
    raw = subprocess.run(["ffmpeg","-v","quiet","-i",f,"-af","highpass=f=70,lowpass=f=9500","-f","f32le","-ac","1","-ar",str(SR),"-"],capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
tl = json.load(open("tl.json"))
import math
DUR = float(math.ceil(tl[-1]["t1"])); N = int(SR * DUR)
voz = np.zeros(N)
fala = np.zeros(N)  # speech activity for ducking
for s in tl:
    for l in s["linhas"]:
        a = load(l["wav"]); i = int(l["t0"] * SR); a = a[: N - i]
        voz[i:i+len(a)] += a
        fala[max(0,i-int(.25*SR)): i+len(a)+int(.35*SR)] = 1
# gentle compression on voice
pk = np.max(np.abs(voz)); voz = voz / pk * 0.5
# smooth ducking envelope
def suave(x, n):  # media movel (duas passadas) via soma acumulada
    for _ in range(2):
        c = np.cumsum(np.concatenate([np.zeros(n), x, np.zeros(n)]))
        x = (c[2*n:] - c[:-2*n])[:len(x)] / (2*n)
    return x
duck = suave(fala, int(0.2 * SR))

# ---- ambient pad ----
t = np.arange(N) / SR
def note(n): return 440 * 2 ** ((n - 69) / 12)
chords = [[48,55,59,62,64],[45,52,55,59,60],[41,48,52,57,60],[43,50,55,57,62]]  # Cmaj9, Am(add9), Fmaj7, G6sus
seg = 8.0
pad = np.zeros(N)
for ci in range(int(DUR // seg) + 2):
    ch = chords[ci % 4]; st = ci * seg - 2.0; en = st + seg + 4.0
    i0 = max(0, int(st * SR)); i1 = min(N, int(en * SR))
    if i1 <= i0: continue
    tt = t[i0:i1] - st; L = en - st
    env = np.clip(tt / 3.0, 0, 1) * np.clip((L - tt) / 3.0, 0, 1)
    env = env * env * (3 - 2 * env)
    sig = np.zeros(i1 - i0)
    for j, n in enumerate(ch):
        f = note(n); amp = 0.16 if j == 0 else 0.10
        for d in (-0.0025, 0.0, 0.0031):
            ph = rng.uniform(0, 6.28)
            sig += amp * np.sin(2*np.pi*f*(1+d)*tt + ph + 0.4*np.sin(2*np.pi*0.13*tt + j))
        sig += 0.02 * np.sin(2*np.pi*f*2*tt)
    pad[i0:i1] += sig * env
# soft shimmer: slow high bell notes
for bi, tb in enumerate(np.arange(3.0, DUR - 6, 6.5)):
    ch = chords[int(tb // seg) % 4]; f = note(ch[(bi * 3) % len(ch)] + 24)
    i0 = int(tb * SR); n = int(3.5 * SR); tt = np.arange(n) / SR
    s_ = 0.035 * np.sin(2*np.pi*f*tt) * np.exp(-tt / 1.1) * np.clip(tt / 0.02, 0, 1)
    pad[i0:i0+n] += s_[: N - i0]
# reverb via FFT convolution with decaying noise
irn = int(2.8 * SR); ir = rng.normal(0, 1, irn) * np.exp(-np.arange(irn) / SR / 0.9); ir /= np.sqrt((ir**2).sum())
from numpy.fft import rfft, irfft
L = 1 << int(np.ceil(np.log2(N + irn)))
wet = irfft(rfft(pad, L) * rfft(ir, L), L)[:N]
mus = 0.55 * pad + 0.45 * wet
# low-pass-ish smoothing
mus = np.convolve(mus, np.ones(6) / 6, mode="same")
mus /= np.max(np.abs(mus))
fade = np.clip(t / 2.5, 0, 1) * np.clip((DUR - t) / 5.0, 0, 1)
mus *= fade * (0.085 - 0.05 * duck)

# ---- UI sounds ----
fx = np.zeros(N)
ev = json.load(open("eventos.json"))
def put(sig, tt):
    i = int(tt * SR); fx[i:i+len(sig)] += sig[: N - i]
for e in ev:
    if e["k"] == "tap":
        n = int(.09 * SR); tt = np.arange(n) / SR
        click = 0.10 * np.sin(2*np.pi*1650*tt) * np.exp(-tt / .012) + 0.05 * rng.normal(0, 1, n) * np.exp(-tt / .004)
        put(click, e["t"])
    elif e["k"] in ("swipe", "pinch"):
        n = int(.5 * SR); tt = np.arange(n) / SR
        w = rng.normal(0, 1, n); w = np.convolve(w, np.ones(40) / 40, mode="same") - np.convolve(w, np.ones(400) / 400, mode="same")
        env = np.sin(np.pi * np.clip(tt / .5, 0, 1)) ** 2
        put(0.22 * w * env, e["t"])
    elif e["k"] == "jump":
        n = int(.25 * SR); tt = np.arange(n) / SR
        put(0.05 * np.sin(2*np.pi*(880 + 600*tt/.25)*tt) * np.exp(-tt / .06), e["t"])
mix = voz + mus + fx
mix = np.tanh(mix * 1.1) / 1.1
st = np.stack([mix, mix], 1).astype(np.float32)
st.tofile("mix.f32")
print("ok", np.max(np.abs(mix)))
