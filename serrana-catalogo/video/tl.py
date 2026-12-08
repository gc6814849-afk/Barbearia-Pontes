import json, subprocess
R = json.load(open("roteiro.json"))
CFG = {
 "intro":   dict(pre=1.6, post=2.4),
 "abrir":   dict(pre=0.5, extra={1: 1.5}, post=1.9),
 "capa":    dict(pre=0.7, extra={0: 0.3}, post=1.5),
 "passar":  dict(pre=0.4, extra={0: 1.4}, post=1.3),
 "zoom":    dict(pre=0.4, extra={0: 1.2}, post=1.2),
 "sumario": dict(pre=1.4, extra={0: 0.5, 1: 0.6}, post=0.5),
 "tocar":   dict(pre=0.3, post=1.4),
 "capitulo":dict(pre=0.5, extra={0: 0.4, 1: 0.6}, post=1.6),
 "produto": dict(pre=0.6, extra={0: 0.6}, post=0.9),
 "preco":   dict(pre=0.6, post=0.9),
 "whats":   dict(pre=0.5, extra={0: 1.3, 1: 0.5}, post=1.8),
 "qr":      dict(pre=1.1, extra={1: 0.4}, post=1.0),
 "ficha":   dict(pre=1.1, post=2.2),
 "modo":    dict(pre=1.6, extra={0: 0.6}, post=0.9),
 "abas":    dict(pre=0.8, post=1.1),
 "indice":  dict(pre=1.6, extra={0: 0.5}, post=1.6),
 "marcas":  dict(pre=1.3, post=2.2),
 "fim":     dict(pre=0.6, extra={0: 0.5, 1: 0.7, 2: 0.6}, post=3.4),
}
GAP = 0.55
def dur(f):
    return float(subprocess.check_output(["ffprobe","-v","quiet","-show_entries","format=duration","-of","csv=p=0",f]))
t = 0.0; k = 0; out = []
for s in R:
    c = CFG[s["id"]]; sc = dict(id=s["id"], passo=s["passo"], titulo=s["titulo"], t0=round(t,3), linhas=[])
    t += c["pre"]
    n = len(s["linhas"])
    for i, (tts, cap) in enumerate(s["linhas"]):
        d = dur(f"voz/l-{k:02d}.wav")
        sc["linhas"].append(dict(t0=round(t,3), t1=round(t+d,3), cap=cap, wav=f"voz/l-{k:02d}.wav"))
        t += d
        if i < n-1: t += GAP + c.get("extra", {}).get(i, 0)
        k += 1
    t += c["post"]; sc["t1"] = round(t,3); out.append(sc)
json.dump(out, open("tl.json","w"), ensure_ascii=False, indent=1)
open("web/tl.js","w").write("window.TL=" + json.dumps(out, ensure_ascii=False) + ";")
print("total", round(t,2), "s")
for s in out: print(s["id"], s["t0"], s["t1"])
