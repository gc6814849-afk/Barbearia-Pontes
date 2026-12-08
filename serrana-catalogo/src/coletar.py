#!/usr/bin/env python3
"""Coleta os dados completos de cada produto direto do site publicado.

Uso:  python3 -I src/coletar.py            (baixa só o que falta)
      python3 -I src/coletar.py --tudo     (baixa tudo de novo)

Gera dados/completo.json com fotos, ficha técnica, modo de uso, FAQ etc.
"""
import json, os, re, sys, time, hashlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup

SITE = "https://serranaferramentasns.netlify.app"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.path.join(RAIZ, "dados")
CACHE = os.path.join(DADOS, "html")
os.makedirs(CACHE, exist_ok=True)


def baixar(url, forcar=False):
    nome = hashlib.md5(url.encode()).hexdigest() + ".html"
    caminho = os.path.join(CACHE, nome)
    if not forcar and os.path.exists(caminho) and os.path.getsize(caminho) > 2000:
        return open(caminho, encoding="utf-8").read()
    for tentativa in range(4):
        try:
            req = urllib.request.Request(SITE + url, headers={"User-Agent": "SerranaCatalogo/1.0"})
            with urllib.request.urlopen(req, timeout=40) as r:
                html = r.read().decode("utf-8")
            open(caminho, "w", encoding="utf-8").write(html)
            return html
        except Exception as e:  # noqa
            time.sleep(1.5 * (tentativa + 1))
    print("FALHOU", url, file=sys.stderr)
    return ""


def txt(el):
    return re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip() if el else ""


def secao_por_titulo(main, titulo):
    for h in main.select("section h2"):
        if txt(h).lower().startswith(titulo.lower()):
            return h.find_parent("section")
    return None


def extrair(url, html):
    s = BeautifulSoup(html, "lxml")
    main = s.select_one("main")
    if not main:
        return None
    d = {"u": url}
    info = main.select_one(".pp .info")
    d["nome"] = txt(info.select_one("h1")) if info else ""
    d["tagline"] = txt(info.select_one(".tg")) if info else ""
    bl = info.select_one("a.bl") if info else None
    d["cat_rotulo"] = txt(bl.select_one("span")) if bl else ""
    d["marca_url"] = bl.get("href") if bl else ""
    lg = bl.select_one("img") if bl else None
    d["marca_logo"] = lg.get("src") if lg else ""
    crumbs = [txt(li) for li in main.select(".crumbs li")]
    d["crumbs"] = crumbs

    # fotos
    fotos = []
    for fig in main.select(".gal .main figure"):
        im = fig.select_one("img")
        if not im:
            continue
        src = im.get("src", "")
        srcset = im.get("srcset", "")
        t = ""
        m = re.search(r"(\S+)\s+440w", srcset)
        if m:
            t = m.group(1)
        fotos.append({"f": src, "t": t or src, "z": im.get("data-zoom", ""),
                      "cover": "cover" in (fig.get("class") or [])})
    d["fotos"] = fotos

    # números-chave
    d["keys"] = [[txt(k.select_one("small")), txt(k.select_one("b"))] for k in main.select(".info .keys .key")]

    # preço
    buy = main.select_one(".buy[data-buy]")
    d["preco_av"] = txt(buy.select_one(".pr .av")) if buy else ""
    d["preco_px"] = txt(buy.select_one(".pr .px")) if buy else ""
    pb = buy.select_one("[data-parc]") if buy else None
    d["parc"] = pb.get("data-parc") if pb else ""
    d["av"] = pb.get("data-av") if pb else ""
    d["nx"] = pb.get("data-n") if pb else ""
    d["cod"] = txt(buy.select_one(".cod")) if buy else ""
    add = buy.select_one("[data-add]") if buy else None
    d["add"] = json.loads(add.get("data-add")) if add else None
    sel = buy.select_one("select[data-ver]") if buy else None
    vers = []
    if sel:
        for o in sel.select("option"):
            vers.append({"v": o.get("value", ""), "t": txt(o), "cod": o.get("data-cod", ""),
                         "pv": o.get("data-pv", ""), "pr": o.get("data-pr", "")})
        lab = sel.find_previous("label")
        d["ver_rotulo"] = txt(lab) if lab else "Versão"
    d["versoes"] = vers
    cmp_ = main.select_one("[data-cmp]")
    d["cmp"] = cmp_.get("data-cmp") if cmp_ else ""

    # vídeo
    yt = main.select_one("[data-yt]")
    d["video"] = yt.get("data-yt") if yt else ""
    yim = yt.select_one("img") if yt else None
    d["video_capa"] = yim.get("src") if yim else ""

    # visão geral
    vis = main.select_one("#visao")
    d["sobre_titulo"] = d["sobre"] = d["indicado"] = d["dica"] = ""
    d["feats"] = []
    d["foto_uso"] = ""
    if vis:
        h2 = vis.select_one(".split h2")
        d["sobre_titulo"] = txt(h2)
        d["sobre"] = " ".join(txt(p) for p in vis.select(".split p.lead"))
        d["feats"] = [txt(li) for li in vis.select(".split ul.feats li")]
        for tip in vis.select(".tip"):
            b = tip.select_one("b")
            rot = txt(b).lower()
            corpo = txt(tip)[len(txt(b)):].strip() if b else txt(tip)
            if rot.startswith("indicad"):
                d["indicado"] = corpo
            elif rot.startswith("dica"):
                d["dica"] = corpo
        pic = vis.select_one(".split .pic img")
        if pic:
            d["foto_uso"] = pic.get("src", "")

    d["equip"] = [[txt(e.select_one("b")), txt(e.select_one("p"))] for e in main.select("#equipamentos .eq")]

    # ficha técnica
    d["ficha"] = [[txt(tr.select_one("th")), txt(tr.select_one("td"))] for tr in main.select("#ficha table.spec tr")]
    if not d["ficha"]:
        d["ficha"] = [[txt(tr.select_one("th")), txt(tr.select_one("td"))] for tr in main.select("table.spec tr")]

    caixa = secao_por_titulo(main, "O que vem na caixa")
    d["caixa"] = [txt(li) for li in caixa.select("ul.feats li")] if caixa else []

    # modo de uso
    uso = main.select_one("#uso")
    d["passos"] = []
    d["cuidados"] = []
    d["seguranca"] = []
    if uso:
        d["passos"] = [[txt(li.select_one("b")), txt(li.select_one("p"))] for li in uso.select("ol.steps li")]
        for eq in uso.select(".eq"):
            h3 = txt(eq.select_one("h3")).lower()
            itens = [txt(li) for li in eq.select("li")]
            if "cuidado" in h3:
                d["cuidados"] = itens
            elif "segur" in h3:
                d["seguranca"] = itens

    # acessórios compatíveis
    acc = []
    for c in main.select("#acessorios article.card"):
        a = c.select_one("h3 a")
        im = c.select_one(".ph img")
        acc.append({"n": txt(a), "u": a.get("href") if a else "", "i": im.get("src") if im else "",
                    "av": txt(c.select_one(".pr .av"))})
    d["acessorios"] = acc

    d["faq"] = [[txt(x.select_one("summary")), txt(x.select_one("p"))] for x in main.select("#duvidas details")]
    return d


def main():
    forcar = "--tudo" in sys.argv
    base = json.load(open(os.path.join(DADOS, "produtos.json"), encoding="utf-8"))
    urls = sorted({v["u"] for v in base.values()})
    print(len(urls), "produtos")

    def job(u):
        h = baixar(u, forcar)
        try:
            return u, (extrair(u, h) if h else None)
        except Exception as e:  # noqa
            print("ERRO", u, e, file=sys.stderr)
            return u, None

    out = {}
    with ThreadPoolExecutor(6) as ex:
        for i, (u, d) in enumerate(ex.map(job, urls)):
            if d:
                out[u] = d
            if i % 100 == 0:
                print(i, "…", flush=True)
    json.dump(out, open(os.path.join(DADOS, "completo.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("ok", len(out))


if __name__ == "__main__":
    main()
