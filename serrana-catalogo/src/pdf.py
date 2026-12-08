#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gera os catálogos da Serrana Ferramentas em PDF (A4), independentes do site.

Uso:  python3 -I src/pdf.py                     todos (sem preços)
      python3 -I src/pdf.py --com-preco         todos, com preço de cada produto
      python3 -I src/pdf.py --so stihl          só a pasta STIHL (completo + um PDF por máquina)
      python3 -I src/pdf.py --so DeWalt         uma marca ("outras" = Outras marcas)
      python3 -I src/pdf.py --teste lavadoras   só o PDF STIHL de um capítulo (para conferir o visual)

Entradas: dados/produtos.json, dados/completo.json, src/guias.py, src/familias.py,
          cache/stihl/<id>.jpg  (fotos oficiais STIHL: Media Center e stihl.com.br; mesmos ids do site)
          cache/logos/*.png     (logos das marcas e da Serrana, do site)
Saída:    pdf/STIHL/*.pdf e pdf/Marcas/*.pdf (+ pdf/indice.json)
"""
import argparse, collections, unicodedata, concurrent.futures as cf, datetime, hashlib, io, json, os, re, ssl, subprocess, sys, urllib.parse, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from build import (e, brl, carregar, montar_catalogo, guia, limpar_ficha, dividir_tensao, frase_equip, chave_valor,
                   num_cmp, SITE, FONE_VISIVEL, RAIZ)
from familias import ROTULO_ENERGIA, ORDEM_FAMILIAS, familia_de, sem_acento, COR_PADRAO
from build import escurecer
from PIL import Image

CACHE = os.path.join(RAIZ, "cache")
SAIDA = os.path.join(RAIZ, "pdf")
WA = "5537991023117"
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
HOJE = datetime.date.today()
EDICAO = f"{MESES[HOJE.month - 1]} de {HOJE.year}"
PRECO = False   # --com-preco: mostra os preços do site; sem ele, os catálogos saem sem nenhum valor em R$
CTX_SSL = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt") if os.path.exists("/root/.ccr/ca-bundle.crt") else None

# Fotos de uso (Media Center STIHL), sem corte e sem texto por cima, como pede a licença do Media Center.
CAPA_STIHL, LOJA_STIHL, TRABALHO_STIHL = 100292, 100290, 117604
HEROIS = {"motosserras": 94046, "rocadeiras": 11583, "pulverizadores": 27895, "lavadoras": 116526, "motopodas": 98179,
          "motobombas": 95255, "geradores": 128303, "motocultivadores": 97533, "cortadores-de-grama": 139453,
          "acessorios-de-corte": 54047, "ferramentas-a-bateria": 120064, "perfuradores": 45140,
          "podadores-de-cerca-viva": 155056, "baterias-e-carregadores": 117618, "acessorios-para-lavadora": 116525,
          "protecao-individual": 122618}
HEROI_CAPA = {"rocadeiras": 117604, "motopodas": 97381}   # versões deitadas para as capas dos PDFs por máquina
TRABALHOS = [("Cortar lenha, derrubar e podar árvores", "motosserras"),
             ("Roçar mato, limpar terreno e aparar beiradas", "rocadeiras"),
             ("Juntar folhas e limpar calçada, quintal e galpão", "sopradores"),
             ("Lavar carro, moto, piso, muro e máquinas", "lavadoras"),
             ("Cortar a grama do jardim e do gramado", "cortadores-de-grama"),
             ("Aparar cerca viva e arbustos", "podadores-de-cerca-viva"),
             ("Pulverizar horta, pomar, jardim e lavoura", "pulverizadores"),
             ("Podar galhos altos sem subir na escada", "motopodas"),
             ("Preparar a terra para horta e canteiros", "motocultivadores"),
             ("Puxar água, irrigar e esvaziar tanques", "motobombas"),
             ("Ter energia na obra, no sítio ou na falta de luz", "geradores"),
             ("Abrir buracos para mourão, poste e plantio", "perfuradores"),
             ("Aspirar sujeira seca e molhada", "aspiradores"),
             ("Trabalhar sem barulho, sem fumaça e sem gasolina", "ferramentas-a-bateria"),
             ("Correntes, sabres, fios, lâminas e discos", "acessorios-de-corte"),
             ("Óleo 2 tempos, óleo de corrente e mistura pronta", "oleos-e-mistura"),
             ("Capacete, viseira, luvas e proteção auditiva", "protecao-individual")]


def url_arq(p):
    return "file://" + urllib.parse.quote(p)


# ----------------------------------------------------------------------------------------------
# Fotos: tudo vira JPG local, no tamanho certo para o A4 (PDF leve e nítido)
# ----------------------------------------------------------------------------------------------
TAM = {"h": 1800, "g": 1100, "v": 900, "m": 620, "s": 380}
JOBS = {}


def stihl_arq(sid):
    f = os.path.join(CACHE, "stihl", f"{sid}.jpg")
    return f if os.path.exists(f) else None


def foto(f, t):
    """f: id de foto STIHL (int) ou dict de foto do site {f,t,z}. Devolve a URL file:// do JPG preparado."""
    if isinstance(f, int):
        nome, src = f"stihl-{f}", ("arq", stihl_arq(f))
    else:
        m = re.search(r"/fotos/stihl/(\d+)\.\w+$", f["f"])
        if m and stihl_arq(m.group(1)):
            nome, src = f"stihl-{m.group(1)}", ("arq", stihl_arq(m.group(1)))
        else:
            if t in ("g", "h", "v"):
                cands = [f.get("z"), f["f"]]
            elif t == "m":
                cands = [f["f"], f.get("z")]
            else:
                cands = [f.get("t"), f["f"]]
            nome = re.sub(r"[^a-z0-9]+", "-", re.sub(r"^/(t|x)/", "/", f["f"]).lower()).strip("-")
            src = ("web", [SITE + c for c in cands if c])
    local = os.path.join(CACHE, "pdfimg", f"{nome}-{t}.jpg")
    JOBS[local] = (src, TAM[t])
    return url_arq(local)


def baixar(u):
    arq = os.path.join(CACHE, "web", hashlib.md5(u.encode()).hexdigest() + os.path.splitext(u)[1][:6])
    if os.path.exists(arq) and os.path.getsize(arq) > 200:
        return open(arq, "rb").read()
    req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (catalogo-serrana)"})
    dado = urllib.request.urlopen(req, context=CTX_SSL, timeout=60).read()
    open(arq, "wb").write(dado)
    return dado


def preparar_fotos():
    os.makedirs(os.path.join(CACHE, "pdfimg"), exist_ok=True)
    os.makedirs(os.path.join(CACHE, "web"), exist_ok=True)
    pend = [(k, v) for k, v in JOBS.items() if not os.path.exists(k)]

    def um(item):
        local, (src, tam) = item
        try:
            if src[0] == "arq":
                im = Image.open(src[1])
            else:
                dado, erro = None, ""
                for u in src[1]:
                    for _ in range(3):
                        try:
                            dado = baixar(u)
                            break
                        except Exception as ex:
                            erro = str(ex)[:60]
                    if dado:
                        break
                if not dado:
                    raise RuntimeError(erro)
                im = Image.open(io.BytesIO(dado))
            im.load()
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                fundo = Image.new("RGB", im.size, "white")
                fundo.paste(im, mask=im.split()[3])
                im = fundo
            else:
                im = im.convert("RGB")
            im.thumbnail((tam, tam), Image.LANCZOS)
            im.save(local, "JPEG", quality=82, optimize=True)
            return None
        except Exception as ex:
            Image.new("RGB", (8, 8), "white").save(local, "JPEG")
            return f"{os.path.basename(local)}: {ex}"

    with cf.ThreadPoolExecutor(8) as ex:
        erros = [r for r in ex.map(um, pend) if r]
    print(f"fotos: {len(JOBS)} usadas, {len(pend)} preparadas agora, {len(erros)} com erro")
    for x in erros[:20]:
        print("  !", x)
    return erros


def proporcao(sid):
    w, h = Image.open(stihl_arq(sid)).size
    return w / h


def logo(marca):
    nome = "".join(c if c.isalnum() else "-" for c in marca.lower()).strip("-")
    f = os.path.join(CACHE, "logos", nome + ".png")
    return url_arq(f) if os.path.exists(f) else ""


SERRANA = url_arq(os.path.join(CACHE, "logos", "serrana.png"))


# ----------------------------------------------------------------------------------------------
# Pedaços
# ----------------------------------------------------------------------------------------------
def wa_link(txt):
    return f"https://wa.me/{WA}?text=" + urllib.parse.quote(txt)


def wa_prod(p):
    cod = f", cód. {p['cod']}" if p.get("cod") else ""
    return wa_link(f"Olá! Vi no catálogo da Serrana Ferramentas: {p['nome_completo']}{cod}. Quero comprar / saber mais.")


def fotos_de(p):
    vistos, todas = set(), []
    for f in p["fotos"]:
        k = os.path.basename(f["f"]).rsplit(".", 1)[0]
        if k not in vistos:
            vistos.add(k)
            todas.append(f)
    estudio = [f for f in todas if not f.get("cover")]
    acao = [f for f in todas if f.get("cover")]
    main = (estudio or todas)[0]
    vida = acao[0] if acao and acao[0] is not main else None
    ths = [f for f in todas if f is not main and f is not vida][:3]
    return main, vida, ths


def score(p):
    return (len(p["ficha"]) + 2 * len(p.get("equip", [])) + len(p.get("sobre", "")) / 250 + len(p.get("caixa", [])) / 3
            + len(p.get("passos", [])) + len(p.get("feats", [])) / 2)


def tipo(p, cp):
    if cp["compacto"]:
        return "C"
    return "P" if score(p) >= 12 else "H"


def chaves(p, n=4):
    ks = [(a, b) for a, b in p["keys"] if not re.match(r"(?i)marca$", a.strip())][:n]
    if not ks:
        ks = [(a, b) for a, b in limpar_ficha(p["ficha"]) if len(b) <= 18 and not re.search(r"(?i)c[oó]digo|modelo|marca", a)][:n]
    return ks


def tiles(p):
    ks = chaves(p)
    if not ks:
        return ""
    out = []
    for lab, val in ks:
        n, u = chave_valor(val)
        txt = " t" if (not u and not re.match(r"^\d", n)) or len(n) > 9 else ""
        if txt:
            n, u = val, ""
        out.append(f'<div class="k{txt}"><small>{e(lab)}</small><b>{e(n)}{f"<i>{e(u)}</i>" if u else ""}</b></div>')
    return '<div class="p-keys">' + "".join(out) + "</div>"


def preco_html(p):
    if not PRECO:
        return '<div class="ask">Consulte o preço</div><div class="px">No WhatsApp ou na loja · 10x sem juros no cartão ou 5% de desconto à vista</div>'
    t = p.get("preco_av") or ""
    if not t:
        return '<div class="ask">Preço sob consulta</div><div class="px">Fale com a gente no WhatsApp</div>'
    desde = t.lower().startswith("a partir")
    m = re.search(r"R\$\s*[\d.,]+", t)
    valor = m.group(0) if m else t
    s = ('<div class="de">a partir de</div>' if desde else "") + f'<div class="av">{e(valor)}<small>à vista</small></div>'
    if p.get("preco_px"):
        s += f'<div class="px">{e(p["preco_px"])}</div>'
    return s


def versoes_html(p):
    if not p.get("versoes") or len(p["versoes"]) < 2:
        return ""
    li = []
    for v in p["versoes"][:6]:
        partes = v["t"].split(" · ")
        rot = partes[0]
        m = re.search(r"R\$\s*[\d.,]+", v["t"])
        pr = m.group(0) if m else "consulte"
        cod = f" · cód. {v['cod']}" if v.get("cod") else ""
        if not PRECO:
            pr, cod = (f"cód. {v['cod']}" if v.get("cod") else ""), ""
        li.append(f"<li><span>{e(rot)}{e(cod)}</span><span>{e(pr)}</span></li>")
    return '<ul class="vers">' + "".join(li) + "</ul>"


def cod_html(p):
    return f'<div class="cod">Código na loja: <b>{e(p["cod_txt"])}</b></div>' if p.get("cod_txt") and not (p.get("versoes") and len(p["versoes"]) > 1) else ""


def ficha_bloco(p, dividir=True):
    rows = limpar_ficha(p["ficha"])
    if not rows:
        return ""
    it = (lambda s: f' data-items="{s}"') if dividir else (lambda s: "")
    if any(re.search(r"127\s*/\s*220", v) for k, v in rows):
        trs = []
        for k, v in rows:
            if re.search(r"tens[aã]o nominal", k, re.I):
                continue
            d = dividir_tensao(v)
            if d and d[0] != d[1]:
                trs.append(f"<tr><th>{e(k)}</th><td>{e(d[0])}</td><td>{e(d[1])}</td></tr>")
            else:
                trs.append(f'<tr><th>{e(k)}</th><td colspan="2" class="ig">{e(d[0] if d else v)} <small>(igual nas duas)</small></td></tr>')
        return (f'<table class="dual"{it("tbody tr")} data-min="4"><thead><tr><th>Item</th><th>127 V</th><th>220 V</th></tr></thead>'
                f'<tbody data-box>{"".join(trs)}</tbody></table>')
    rs = "".join(f'<div class="r"><span>{e(k)}</span><b>{e(v)}</b></div>' for k, v in rows)
    return f'<div class="kv{" um" if len(rows) <= 4 else ""}"{it(".r")} data-box>{rs}</div>'


def qr_bloco(p):
    v = ""
    if p.get("video"):
        v = f'<div class="q v" data-qr="https://youtu.be/{e(p["video"])}" title="Vídeo"></div>'
    txt = "Fotos, vídeo e compra no site." if p.get("video") else "Mais fotos e compra no site."
    vid = "<br>Ao lado: veja funcionando." if v else ""
    return (f'<div class="p-qr"><div class="q" data-qr="{SITE}{e(p["u"])}"></div>'
            f'<p><b>Aponte a câmera</b>{txt}{vid}<a class="btn-wa" href="{e(wa_prod(p))}">Pedir no WhatsApp</a></p>{v}</div>')


def marca_lbl(p, ctx):
    return f'<span class="mc">{e(p["marca"])}</span>' if ctx["marca_visivel"] else ""


def produto_p(p, i, tot, cp, ctx):
    main, vida, ths = fotos_de(p)
    a = "p-" + p["ancora"]
    th = ""
    if ths:
        th = '<div class="p-ths">' + "".join(f'<div class="ph"><img src="{foto(f, "s")}" alt=""></div>' for f in ths) + "</div>"
    ind = f'<div class="p-ind"><b>Indicado para</b>{e(p["indicado"])}</div>' if p.get("indicado") else ""
    blocos = [f'<div class="p-top brk" id="{e(a)}"><div class="p-lab"><span>{e(cp["titulo"])}</span><span class="nn">{i:02d} / {tot:02d}</span></div>'
              f'<h2 class="p-nome">{marca_lbl(p, ctx)}{e(p["nome"])}</h2><p class="p-tag">{e(p["tagline"])}</p>'
              f'<div class="p-fotos{"" if ths else " so"}"><div class="ph p-main"><img src="{foto(main, "g")}" alt="{e(p["nome_completo"])}"></div>{th}</div>'
              f'{tiles(p)}<div class="p-info"><div>{ind}<div class="prc">{preco_html(p)}{cod_html(p)}{versoes_html(p)}</div></div>{qr_bloco(p)}</div></div>']
    # Destaques
    dest = []
    sobre = p.get("sobre") or ""
    if sobre or vida:
        tit = f'<h4>{e(p["sobre_titulo"])}</h4>' if p.get("sobre_titulo") and sobre else ""
        texto = sobre or (p["tagline"] + (". Indicado para: " + p["indicado"] if p.get("indicado") else ""))
        img = f'<img class="vida" src="{foto(vida, "v")}" alt="">' if vida else ""
        dest.append(f'<div class="p-sobre{" f" if vida else ""} blk">{img}<div>{tit}<p>{e(texto)}</p></div></div>')
    if p.get("feats"):
        dest.append('<ul class="oks" data-items="li" data-box>' + "".join(f"<li>{e(x)}</li>" for x in p["feats"]) + "</ul>")
    if p.get("equip"):
        itens = []
        for t, x in p["equip"][:8]:
            cab, corpo = frase_equip(x)
            itens.append(f'<div class="eq"><b>{e(t)}</b><p>{(f"<em>{e(cab)}.</em> " if cab else "")}{e(corpo)}</p></div>')
        dest.append('<div class="eqs" data-items=".eq" data-box>' + "".join(itens) + "</div>")
    if p.get("dica"):
        dest.append(f'<div class="dica"><b>Dica do vendedor:</b> {e(p["dica"])}</div>')
    if dest:
        blocos.append('<h3 class="sh kw">Destaques</h3>')
        blocos += dest
    fb = ficha_bloco(p)
    if fb:
        blocos += ['<h3 class="sh kw">Ficha técnica</h3>', fb]
    if p.get("caixa"):
        blocos += ['<h3 class="sh kw">Na caixa</h3>', '<ul class="caixa" data-items="li" data-box>' + "".join(f"<li>{e(x)}</li>" for x in p["caixa"]) + "</ul>"]
    if p.get("passos"):
        blocos += ['<h3 class="sh kw">Como usar</h3>',
                   '<ol class="steps" data-items="li" data-box>' + "".join(
                       f'<li><span class="n">{k + 1}</span><div><b>{e(t)}</b>{e(x)}</div></li>' for k, (t, x) in enumerate(p["passos"])) + "</ol>"]
    if p.get("cuidados"):
        blocos.append('<div class="box ok" data-items="li"><h3>Cuidados para durar mais</h3><ul data-box>' + "".join(f"<li>{e(x)}</li>" for x in p["cuidados"]) + "</ul></div>")
    if p.get("seguranca"):
        blocos.append('<div class="box warn" data-items="li"><h3>Segurança</h3><ul data-box>' + "".join(f"<li>{e(x)}</li>" for x in p["seguranca"]) + "</ul></div>")
    gid = ctx["guia_de"].get(cp["guia"])
    if gid:
        blocos.append(f'<p class="refl opc">Passo a passo, segurança e cuidados de {e(cp["titulo"].lower())}: '
                      f'<a href="#uso-{gid}">página <span data-ref="uso-{gid}"></span></a>. Leia também o manual que vem na caixa.</p>')
    # marca os blocos do produto: o paginador tenta apertar o produto numa página só quando sobra pouco
    return [re.sub(r"^<(\w+)", lambda m: f'<{m.group(1)} data-p="{e(a)}"', b, count=1) for b in blocos]


def produto_h(p, i, tot, cp, ctx):
    main, _, _ = fotos_de(p)
    chips = "".join(f"<span><small>{e(a)}</small>{e(b)}</span>" for a, b in chaves(p))
    chips = f'<div class="chips">{chips}</div>' if chips else ""
    ind = f'<p class="ind"><b>Indicado para</b>{e(p["indicado"])}</p>' if p.get("indicado") else ""
    fx = ficha_bloco(p, dividir=False)
    if p.get("caixa"):
        fx += f'<p class="cx"><b>Na caixa:</b> {e("; ".join(p["caixa"]))}.</p>'
    fx = f'<div class="fx">{fx}</div>' if fx else ""
    return (f'<div class="h" id="p-{e(p["ancora"])}"><div class="ph"><img src="{foto(main, "m")}" alt="{e(p["nome_completo"])}"></div><div>'
            f'<div class="lab"><span>{e(cp["titulo"])}</span><span class="nn">{i:02d} / {tot:02d}</span></div>'
            f'<h3 class="nm">{marca_lbl(p, ctx)}{e(p["nome"])}</h3><p class="tg">{e(p["tagline"])}</p>{chips}{ind}'
            f'<div class="row"><div class="prc">{preco_html(p)}{cod_html(p)}{versoes_html(p)}</div><div class="q" data-qr="{SITE}{e(p["u"])}"></div></div>'
            f'<a class="btn-wa" href="{e(wa_prod(p))}">Pedir no WhatsApp</a></div>{fx}</div>')


def cartao(p, ctx):
    main, _, _ = fotos_de(p)
    ks = chaves(p, 2)
    li = "".join(f"<li><span>{e(a)}:</span> {e(b)}</li>" for a, b in ks)
    if not PRECO:
        pv = '<div class="pv ask">Consulte o preço</div>'
    elif p.get("preco_av"):
        m = re.search(r"R\$\s*[\d.,]+", p["preco_av"])
        desde = "a partir de " if p["preco_av"].lower().startswith("a partir") else ""
        px = re.sub(r"\s*sem juros", "", p.get("preco_px", ""))
        pv = f'<div class="pv">{e(desde)}{e(m.group(0) if m else p["preco_av"])}<small>à vista{(" · " + e(px)) if px else ""}</small></div>'
    else:
        pv = '<div class="pv ask">Preço no WhatsApp</div>'
    cod = f'<div class="cd">cód. {e(p["cod"])}</div>' if p.get("cod") else ""
    mc = f'<span class="mc">{e(p["marca"])}</span>' if ctx["marca_visivel"] else ""
    return (f'<div class="c" id="p-{e(p["ancora"])}"><div class="ph"><img src="{foto(main, "m")}" alt=""></div>{mc}'
            f'<a class="nm" href="{SITE}{e(p["u"])}">{e(p["nome"])}</a><p class="tg">{e(p["tagline"])}</p>'
            f'{f"<ul>{li}</ul>" if li else ""}<div class="ft2">{pv}{cod}</div></div>')


def produtos_blocos(cp, ctx, ps=None):
    ps = ps or cp["produtos"]
    out, cards = [], []
    tot = len(ps)

    def fecha():
        if cards:
            out.append('<div class="cards" data-items=".c" data-box data-min="3">' + "".join(cards) + "</div>")
            cards.clear()

    for i, p in enumerate(ps, 1):
        t = tipo(p, cp)
        if t == "C":
            cards.append(cartao(p, ctx))
            continue
        fecha()
        out += produto_p(p, i, tot, cp, ctx) if t == "P" else [produto_h(p, i, tot, cp, ctx)]
    fecha()
    return out


def comparativo(cp, ps):
    ps = [p for p in ps if tipo(p, cp) != "C"]
    if len(ps) < 3:
        return []
    cont = collections.Counter(a for p in ps for a, _ in chaves(p))
    labs = [a for a, c in cont.most_common() if c >= max(2, .4 * len(ps))][:4]
    ordem = []
    for p in ps:
        for a, _ in chaves(p):
            if a in labs and a not in ordem:
                ordem.append(a)
    labs = ordem
    melhores = {}
    for a in labs:
        vals = [(num_cmp(dict(chaves(p)).get(a)), p["key"]) for p in ps]
        nums = [v for v, _ in vals if v is not None]
        if len(set(nums)) >= 2 and len(nums) >= 3:
            menor = re.search(r"peso|ru[ií]do|consumo|sonora|vibra", a, re.I)
            alvo = min(nums) if menor else max(nums)
            melhores[a] = {k for v, k in vals if v == alvo}
    th = "".join(f"<th>{e(a)}</th>" for a in labs)
    linhas = []
    for p in ps:
        kv = dict(chaves(p))
        main, _, _ = fotos_de(p)
        tds = "".join(f'<td class="{"best" if p["key"] in melhores.get(a, ()) else ""}">{e(kv.get(a, "—"))}</td>' for a in labs)
        m = re.search(r"R\$\s*[\d.,]+", p.get("preco_av") or "")
        pv = (("a partir de " if (p.get("preco_av") or "").lower().startswith("a partir") else "") + m.group(0)) if m else "Consulte"
        a = "p-" + p["ancora"]
        pv = f'<td class="pv">{e(pv)}</td>' if PRECO else ""
        linhas.append(f'<tr><th><a class="m" href="#{e(a)}"><span class="ph"><img src="{foto(main, "s")}" alt=""></span><span>{e(p["nome"])}</span></a></th>'
                      f'{tds}{pv}<td class="pr"><a href="#{e(a)}" data-ref="{e(a)}"></a></td></tr>')
    nota = "O verde mostra o melhor número de cada coluna. Ficha completa na página de cada modelo."
    if any(any(re.search(r"127\s*/\s*220", v) for _, v in p["ficha"]) for p in ps):
        nota = "Valores máximos de referência: nas máquinas bivolt, a versão 220 V costuma ter mais pressão e potência. " + nota
    return ['<h3 class="sh kw">Compare os modelos</h3>',
            f'<table class="cmp" data-items="tbody tr" data-min="3"><thead><tr><th>Modelo</th>{th}{"<th>À vista</th>" if PRECO else ""}<th style="text-align:right">Pág.</th></tr></thead>'
            f'<tbody data-box>{"".join(linhas)}</tbody></table>', f'<p class="nota">{e(nota)}</p>']


def escolha(g, dp=""):
    """dp: âncora do 1º produto, quando a introdução curta deve ir junto com ele para a mesma página."""
    if not g.get("escolha"):
        return []
    if dp:
        return [f'<h3 class="sh kw" data-p="{dp}">Como escolher</h3>',
                f'<ul class="esc kw" data-p="{dp}">' + "".join(f"<li>{e(x)}</li>" for x in g["escolha"]) + "</ul>"]
    return ['<h3 class="sh kw">Como escolher</h3>',
            '<ul class="esc" data-items="li" data-box>' + "".join(f"<li>{e(x)}</li>" for x in g["escolha"]) + "</ul>"]


def ancora_junto(cp, ps=None):
    """Capítulo sem comparativo e que começa com um produto de página inteira: a introdução vai na página dele."""
    ps = ps or cp["produtos"]
    if len([p for p in ps if tipo(p, cp) != "C"]) >= 3 or not ps or tipo(ps[0], cp) != "P":
        return ""
    return "p-" + ps[0]["ancora"]


GER_ITENS = [("Lâmpadas LED (5 un.)", 50, 1), ("Geladeira", 250, 3), ("Freezer", 300, 3), ("TV + internet", 200, 1),
             ("Ventilador", 120, 1), ("Micro-ondas", 1300, 1), ("Bomba d'água 1/2 cv", 500, 3), ("Chuveiro elétrico", 5500, 1),
             ("Furadeira / esmerilhadeira", 900, 1), ("Betoneira", 1000, 3), ("Ar-condicionado 9.000 BTU", 900, 3),
             ("Notebook e celulares", 120, 1)]


def calc_blocos(g, cp, stihl):
    if g.get("calc") == "mistura" and stihl:
        rows = "".join(f'<tr><td>{l} {"litro" if l == 1 else "litros"} de gasolina</td><td class="n">{l * 20} ml</td></tr>' for l in (1, 2, 3, 5, 10, 20))
        return ['<h3 class="sh kw">Tabela de mistura 2 tempos (1:50)</h3>',
                f'<div class="calc blk"><table class="t2"><thead><tr><th>Gasolina</th><th style="text-align:right">Óleo 2 tempos</th></tr></thead><tbody>{rows}</tbody></table>'
                '<div><p>Na proporção 1:50 vão 20 ml de óleo 2 tempos para cada litro de gasolina. Misture num galão próprio para combustível, '
                'agite bem e abasteça. Faça só a quantidade que vai usar em poucos dias.</p>'
                '<p>Prefere praticidade? A mistura pronta STIHL MotoMix já vem na medida certa e dura mais no galão. '
                'Veja no capítulo Óleos e mistura.</p></div></div>']
    if g.get("calc") == "gerador":
        rows = "".join(f'<tr><td>{e(n)}</td><td class="n">{w:,} W{" ×3 na partida" if f == 3 else ""}</td></tr>'.replace(",", ".") for n, w, f in GER_ITENS)
        gers = []
        for p in cp["produtos"]:
            for a, b in p["keys"] + p["ficha"]:
                if re.search(r"pot[eê]ncia", a, re.I) and num_cmp(b):
                    gers.append(f'<tr><td>{e(p["nome"])}</td><td class="n">{e(b)}</td></tr>')
                    break
        tg = (f'<table class="t2" style="margin-top:3mm"><thead><tr><th>Gerador</th><th style="text-align:right">Potência</th></tr></thead><tbody>{"".join(gers)}</tbody></table>') if gers else ""
        return ['<h3 class="sh kw">Qual gerador aguenta o que eu quero ligar?</h3>',
                f'<div class="calc blk"><table class="t2"><thead><tr><th>Aparelho</th><th style="text-align:right">Consumo aproximado</th></tr></thead><tbody>{rows}</tbody></table>'
                f'<div><p>Some o consumo dos aparelhos que vão ficar ligados ao mesmo tempo. Aparelhos com motor (geladeira, freezer, bomba, '
                f'betoneira, ar-condicionado) puxam cerca de 3 vezes mais na partida: conte esse pico.</p>'
                f'<p>Escolha um gerador com potência acima da soma, com folga de uns 20%. O vendedor confere a conta com você antes da compra.</p>{tg}</div></div>']
    return []


def guia_blocos(cp, g, gid, ctx, titulo=None, brk=None):
    titulo = titulo or cp["titulo"]
    brk = ctx["stihl"] if brk is None else brk
    b = [f'<div class="g-hd{" brk" if brk else ""} kw" id="uso-{gid}"><span class="eb">Modo de uso</span><h2>Como usar: {e(titulo.lower())}</h2>'
         f'<p>Vale para os modelos deste capítulo. Leia também o manual que vem na caixa da máquina.</p></div>']
    if g.get("passos"):
        b += ['<h3 class="sh kw">Passo a passo</h3>',
              '<ol class="gs" data-items="li" data-box>' + "".join(f'<li><span class="n">{k + 1}</span><div><b>{e(t)}</b>{e(x)}</div></li>'
                                                                    for k, (t, x) in enumerate(g["passos"])) + "</ol>"]
    b += calc_blocos(g, cp, ctx["stihl"])
    if g.get("seguranca"):
        b.append('<div class="box warn" data-items="li"><h3>Segurança em primeiro lugar</h3><ul data-box>' + "".join(f"<li>{e(x)}</li>" for x in g["seguranca"]) + "</ul></div>")
    cuid = list(g.get("cuidados", []))
    if not any(t.startswith("Assistência") for t, _ in cuid):
        cuid.append(("Assistência técnica", "Revisão, conserto e peças originais aqui na Serrana Ferramentas."))
    b += ['<h3 class="sh kw">Para durar mais</h3>',
          '<div class="gc" data-items=".gi" data-box data-min="3">' + "".join(f'<div class="gi"><b>{e(t)}</b>{e(x)}</div>' for t, x in cuid) + "</div>"]
    return b


def lista_modelos(ps, titulo="Neste capítulo"):
    c3 = len(ps) > 14
    li = "".join(f'<li><a href="#p-{e(p["ancora"])}"><span>{e(p["nome"])}</span><span class="d"></span><b data-ref="p-{e(p["ancora"])}"></b></a></li>' for p in ps)
    return f'<div class="lista"><h4>{e(titulo)}</h4><ul{" class=c3" if c3 else ""}>{li}</ul></div>'


def faixa(ps):
    if not PRECO:
        return ""
    v = sorted(p["av_n"] for p in ps if p["av_n"])
    if not v:
        return ""
    return brl(v[0]) if len(v) == 1 or v[0] == v[-1] else f"{brl(v[0])} a {brl(v[-1])}"


def stats(cp):
    ps = cp["produtos"]
    s = [("Modelos" if not cp["compacto"] else "Itens", str(len(ps)))]
    f = faixa(ps)
    if f:
        s.append(("Preços à vista", f))
    if not cp["compacto"]:
        en = []
        for p in ps:
            r = ROTULO_ENERGIA.get(p["energia"])
            if r and r not in en and p["energia"] != "manual":
                en.append(r)
        if en:
            s.append(("Energia", " · ".join(en)))
    return '<div class="stats">' + "".join(f"<div><small>{e(a)}</small><b>{e(b)}</b></div>" for a, b in s) + "</div>"


# ----------------------------------------------------------------------------------------------
# Páginas fixas
# ----------------------------------------------------------------------------------------------
def cab(txt, marca_logo=""):
    lg = f'<img src="{marca_logo}" alt="">' if marca_logo else ""
    return f'<div class="hd"><span class="t">{e(txt)}</span><span class="s">{lg}<img src="{SERRANA}" alt=""><span>Serrana Ferramentas</span></span></div>'


def rod(titulo):
    return (f'<div class="ft"><a class="wa" href="https://wa.me/{WA}">Serrana Ferramentas · WhatsApp <b>{FONE_VISIVEL}</b></a>'
            f'<span class="r"><span>{e(titulo)}</span><span class="n"></span></span></div>')


def base_capa(ctx):
    ml = f'<img class="ml" src="{ctx["logo"]}" alt="">' if ctx["logo"] else ""
    return (f'<div class="base"><div class="sl"><img src="{SERRANA}" alt="Serrana Ferramentas"></div>'
            f'<div class="tx"><b>Serrana Ferramentas</b>{"Revendedor autorizado STIHL · " if ctx["stihl"] else ""}Nova Serrana e Moema · MG</div>'
            f'{ml}<a class="fone" href="https://wa.me/{WA}">WhatsApp<b>{FONE_VISIVEL}</b></a></div>')


def tira(ps):
    if not ps:
        return ""
    return '<div class="tira">' + "".join(
        f'<div><span class="ph"><img src="{foto(fotos_de(p)[0], "s")}" alt=""></span>{e(p["nome"])}</div>' for p in ps[:5]) + "</div>"


def capa_foto(ctx, sid, eb, titulo, sub, texto, chips, ps=None):
    ch = "".join(f"<span>{e(c)}</span>" for c in chips)
    lg = " class=lg" if len(titulo) > 16 else ""
    return (f'<div class="pg fix capa"><img class="foto" src="{foto(sid, "h")}" alt="">'
            f'<div class="band"><span class="eb">{e(eb)}</span><h1{lg}>{e(titulo)}<span>{e(sub)}</span></h1><p>{e(texto)}</p>'
            f'<div class="chips2">{ch}</div>{tira(ps)}</div>{base_capa(ctx)}</div>')


def capa_grade(ctx, ps, eb, titulo, sub, texto, chips):
    ch = "".join(f"<span>{e(c)}</span>" for c in chips)
    ml = f'<img class="ml" src="{ctx["logo"]}" alt="">' if ctx["logo"] else ""
    escolhidos = sorted(ps, key=lambda p: (tipo(p, p["cap"]) == "C", -(p["av_n"] or 0)))[:6]
    tiles_ = "".join(f'<div class="ph"><img src="{foto(fotos_de(p)[0], "m")}" alt=""></div>' for p in escolhidos)
    return (f'<div class="pg fix capa"><div class="topo">{ml}<span class="eb" style="margin-top:8mm;color:inherit;opacity:.85">{e(eb)}</span>'
            f'<h1 style="margin-top:2mm">{e(titulo)}<span>{e(sub)}</span></h1><p>{e(texto)}</p>'
            f'<div class="chips2" style="display:flex;gap:2.4mm;margin-top:5mm;flex-wrap:wrap">{ch}</div></div>'
            f'<div class="grade">{tiles_}</div>{base_capa(ctx)}</div>')


def pagina_loja(ctx):
    if ctx["stihl"]:
        foto_ = f'<img class="foto2" src="{foto(LOJA_STIHL, "v")}" alt="">'
        lead = ("Somos revendedor autorizado STIHL em Nova Serrana e Moema, MG. Aqui você encontra a linha STIHL completa, "
                "peças originais e assistência técnica, com atendimento de quem usa e conhece as máquinas.")
        v5 = ("Revendedor autorizado STIHL", "Máquinas originais, peças e assistência técnica.")
    else:
        foto_ = f'<img class="sl2" src="{SERRANA}" alt="">'
        lead = ("Máquinas e ferramentas para casa, obra, oficina, jardim e campo, em Nova Serrana e Moema, MG. "
                "Mais de 50 marcas, peças e assistência técnica, com atendimento de quem usa e conhece os produtos.")
        v5 = ("Mais de 50 marcas", "STIHL, DeWalt, Makita, Vonder, Tramontina e muito mais.")
    vant = [("10x sem juros", "Parcele no cartão em até 10 vezes sem juros."),
            ("5% de desconto à vista", "Pagando no PIX ou em dinheiro."),
            ("Entrega grátis em Nova Serrana", "Nas compras a partir de R$ 39,90. Consulte as cidades vizinhas." if PRECO
             else "Consulte as condições e as cidades vizinhas."),
            ("Assistência técnica", "Revisão, conserto e peças originais com quem entende."),
            v5,
            ("Atendimento no WhatsApp", "Tire dúvidas, peça orçamento e combine a entrega.")]
    vh = "".join(f"<div><i></i><b>{e(a)}</b>{e(b)}</div>" for a, b in vant)
    como = [("Ficha técnica", "Os números de cada modelo, para comparar com calma."),
            ("Modo de uso", "Passo a passo, segurança e cuidados em cada capítulo."),
            ("QR Code", "Aponte a câmera do celular para ver fotos, vídeo e comprar no site."),
            ("Toque e peça", "No PDF, toque em “Pedir no WhatsApp”: a mensagem já vai pronta.")]
    ch = "".join(f"<div><b>{e(a)}</b>{e(b)}</div>" for a, b in como)
    msg = wa_link(f"Olá! Vi o {ctx['titulo']} da Serrana Ferramentas e quero atendimento.")
    return (f'<div class="pg fix loja">{cab("Serrana Ferramentas", ctx["logo"])}<div class="bd">'
            f'<div class="top2"><div><span class="eb">Quem somos</span><h1>Serrana Ferramentas</h1><p class="lead">{e(lead)}</p></div>{foto_}</div>'
            f'<div class="vant">{vh}</div>'
            '<div class="lojas"><div><b>Loja Nova Serrana</b>Av. José Batista Filho, 2044<br>Park D Gumercinda Martins · Nova Serrana, MG</div>'
            '<div><b>Loja Moema</b>R. Tupis, 747<br>Moema, MG · CEP 35604-000</div></div>'
            '<p class="sm mut" style="margin-top:2mm">Horário: segunda a sexta, 7h30 às 17h30 · sábado, 8h às 12h · Instagram @serrana_ferramentas_ns</p>'
            f'<h3 class="sh" style="margin-top:6mm">Como usar este catálogo</h3><div class="como" style="margin-top:0">{ch}</div>'
            f'<div class="cta"><div class="q" data-qr="{e(msg)}"></div><div><b>WhatsApp {FONE_VISIVEL}</b>'
            f'<p>Aponte a câmera para o código ou toque no botão. Confirmamos preço, estoque e entrega na hora.</p>'
            f'<a class="btn-wa" href="{e(msg)}">Chamar no WhatsApp</a></div></div>'
            f'</div>{rod(ctx["rodape"])}</div>')


def contracapa(ctx):
    ml = f'<img class="ml" src="{ctx["logo"]}" alt="">' if ctx["logo"] else ""
    msg = wa_link(f"Olá! Vi o {ctx['titulo']} da Serrana Ferramentas e quero atendimento.")
    cred = " Fotos de produtos e de uso STIHL: © STIHL (STIHL Media Center e stihl.com.br)." if ctx["stihl"] else ""
    return (f'<div class="pg fix fim"><div class="sl"><img src="{SERRANA}" alt=""></div><div class="in">{ml}'
            f'<h1>Gostou de algum?<br>Chama a gente.</h1><a class="big" href="{e(msg)}">WhatsApp {FONE_VISIVEL}</a>'
            f'<div class="zap"><div class="q" data-qr="{e(msg)}"></div><p>Aponte a câmera do celular para o código e fale com um vendedor. '
            f'Tiramos dúvidas, conferimos o estoque, fechamos o preço e combinamos a entrega ou a retirada na loja.</p></div>'
            '<div class="chips2"><span>10x sem juros no cartão</span><span>5% de desconto à vista</span>'
            '<span>Entrega grátis em Nova Serrana</span><span>Assistência técnica</span></div>'
            '<div class="lj"><div><b>Nova Serrana · MG</b>Av. José Batista Filho, 2044<br>Park D Gumercinda Martins</div>'
            '<div><b>Moema · MG</b>R. Tupis, 747<br>CEP 35604-000</div>'
            '<div><b>Horário</b>Segunda a sexta, 7h30 às 17h30<br>Sábado, 8h às 12h</div>'
            '<div><b>Instagram</b>@serrana_ferramentas_ns<br>serranaferramentasns.netlify.app</div></div>'
            f'<p class="disc">{f"Preços consultados em {EDICAO}, sujeitos a alteração sem aviso. " if PRECO else ""}Preço, estoque e condições são confirmados no atendimento. '
            f'10x sem juros no cartão ou 5% de desconto à vista no PIX ou dinheiro. Fotos ilustrativas.{cred}</p></div></div>')


def abertura(cp, ctx, n, tot):
    ps = cp["produtos"]
    g = ctx["g"](cp)
    sid = HEROIS.get(cp["slug"]) if ctx["stihl"] else None
    eb = f"Capítulo {n:02d} de {tot:02d}"
    txt = f'<span class="eb">{e(eb)}</span><h1>{e(cp["titulo"])}</h1><p class="intro">{e(g.get("intro", ""))}</p>{stats(cp)}'
    lista = lista_modelos(ps)
    if sid and proporcao(sid) >= 1.3:
        corpo = f'<img class="hero" src="{foto(sid, "h")}" alt=""><div class="ab">{txt}</div>{lista}'
        cls = ""
    elif sid:
        corpo = f'<div class="ab"><img class="hero" src="{foto(sid, "h")}" alt=""><div>{txt}</div></div>{lista}'
        cls = " col"
    else:
        mos = "".join(f'<div class="ph"><img src="{foto(fotos_de(p)[0], "m")}" alt=""></div>' for p in ps[:4])
        corpo = f'{cab(cp["titulo"], ctx["logo"])}<div class="mos">{mos}</div><div class="ab">{txt}</div>{lista}'
        cls = ""
    return f'<div class="pg fix abre{cls}" id="cap-{e(cp["slug"])}">{corpo}<div style="flex:1"></div>{rod(ctx["rodape"])}</div>'


def sumario_stihl(M, ctx):
    itens = []
    for n, cp in enumerate(M["caps"], 1):
        sid = HEROIS.get(cp["slug"])
        if sid:
            img = f'<span class="ph"><img src="{foto(sid, "s")}" alt=""></span>'
        else:
            img = f'<span class="ph" style="background:#fff"><img src="{foto(fotos_de(cp["produtos"][0])[0], "s")}" alt=""></span>'
        q = len(cp["produtos"])
        itens.append(f'<a href="#cap-{e(cp["slug"])}">{img}<span><small>Capítulo {n:02d}</small><b>{e(cp["titulo"])}</b>'
                     f'<span class="qt">{q} {"itens" if cp["compacto"] else ("modelo" if q == 1 else "modelos")}</span></span>'
                     f'<span class="pn" data-ref="cap-{e(cp["slug"])}"></span></a>')
    return (f'<div class="pg fix">{cab("Sumário", ctx["logo"])}<div class="bd"><span class="eb">Sumário</span>'
            f'<h1 style="font-size:26pt;margin-top:1.5mm">{len(M["produtos"])} produtos STIHL em {len(M["caps"])} capítulos</h1>'
            f'<div class="sum">{"".join(itens)}</div></div>{rod(ctx["rodape"])}</div>')


def pagina_trabalho(M, ctx):
    caps = {cp["slug"]: cp for cp in M["caps"]}
    rows = "".join(f'<tr><td>{e(t)}</td><td class="cap"><a href="#cap-{s}">{e(caps[s]["titulo"])}</a></td><td class="pn" data-ref="cap-{s}"></td></tr>'
                   for t, s in TRABALHOS if s in caps)
    return (f'<div class="pg fix loja">{cab("Guia rápido", ctx["logo"])}<div class="bd">'
            f'<div class="top2"><div><span class="eb">Guia rápido</span><h1>Qual máquina para o seu trabalho?</h1>'
            f'<p class="lead">Procure o serviço que você quer fazer e vá direto ao capítulo. Em cada um há um comparativo dos modelos, '
            f'a ficha técnica completa e o modo de uso.</p></div><img class="foto2" src="{foto(TRABALHO_STIHL, "v")}" alt=""></div>'
            f'<table class="trab">{rows}</table></div>{rod(ctx["rodape"])}</div>')


def indice_flow(ps, ctx, hd="Índice"):
    grupos = collections.OrderedDict()
    for p in sorted(ps, key=lambda p: sem_acento(p["nome"]).lower()):
        c = sem_acento(p["nome"])[:1].upper()
        c = c if c.isalpha() else "0–9"
        grupos.setdefault(c, []).append(p)
    li = []
    for c, ps_ in grupos.items():
        li.append(f'<li class="l">{e(c)}</li>')
        for p in ps_:
            extra = " · ".join(x for x in ([p["marca"]] if ctx["marca_visivel"] else []) + ([f"cód. {p['cod']}"] if p.get("cod") else []))
            li.append(f'<li><a href="#p-{e(p["ancora"])}"><span>{e(p["nome"])}{f" <small>{e(extra)}</small>" if extra else ""}</span>'
                      f'<b data-ref="p-{e(p["ancora"])}"></b></a></li>')
    return (f'<div class="flow" data-hd="{e(hd)}"><div class="blk kw"><span class="eb">Índice de A a Z</span>'
            f'<h2 style="font-size:22pt;margin:1.5mm 0 3mm">Todos os produtos e a página de cada um</h2></div>'
            f'<ul class="idx" data-items="li" data-box data-min="6">{"".join(li)}</ul></div>')


# ----------------------------------------------------------------------------------------------
# Documentos
# ----------------------------------------------------------------------------------------------
CSS = open(os.path.join(AQUI, "pdf.css"), encoding="utf-8").read()
QRJS = open(os.path.join(AQUI, "qr.js"), encoding="utf-8").read()
PAGJS = open(os.path.join(AQUI, "pdf.js"), encoding="utf-8").read()


def documento(ctx, partes):
    cor, txt = ctx["cor"]
    md = escurecer(cor, 4.6)
    tpl = f'<template id="tpl"><div class="pg">{cab("", ctx["logo"])}<div class="bd"></div>{rod(ctx["rodape"])}</div></template>'
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>{e(ctx["titulo"])}</title>'
            f'<style>{CSS}:root{{--mc:{cor};--mt:{txt};--md:{md}}}</style></head><body><div id="out"></div>'
            f'<div id="src">{"".join(partes)}</div>{tpl}<script>{QRJS}</script><script>{PAGJS}</script></body></html>')


def novo_ctx(titulo, rodape, cor, logo_, stihl, marca_visivel=False):
    return dict(titulo=titulo, rodape=rodape, cor=cor, logo=logo_, stihl=stihl, marca_visivel=marca_visivel, guia_de={}, g=guia)


def flow(blocos, hd, tab=None, tabs=None, junto=False):
    a = f' data-tab="{tab}" data-tabs="{tabs}"' if tab else ""
    return f'<div class="flow" data-hd="{e(hd)}"{a}{" data-junto" if junto else ""}>' + "".join(blocos) + "</div>"


def capitulo_stihl(cp, ctx, n, tot, abrir=True, tab=True):
    g = guia(cp)
    gid = cp["guia"]
    novo = gid not in ctx["guia_de"]
    ctx["guia_de"].setdefault(gid, gid)
    partes = [abertura(cp, ctx, n, tot)] if abrir else []
    blocos = escolha(g, ancora_junto(cp)) + comparativo(cp, cp["produtos"]) + produtos_blocos(cp, ctx)
    if novo:
        blocos += guia_blocos(cp, g, gid, ctx)
    partes.append(flow(blocos, cp["titulo"], n if tab else None, tot if tab else None))
    return partes


def doc_stihl_completo(M):
    ctx = novo_ctx("Catálogo STIHL Serrana Ferramentas", f"Catálogo STIHL · {EDICAO}", ("#F37021", "#fff"), logo("STIHL"), True)
    tot = len(M["caps"])
    partes = [capa_foto(ctx, CAPA_STIHL, "Serrana Ferramentas · Revendedor autorizado STIHL", "Catálogo STIHL",
                        f"Linha completa · edição de {EDICAO}",
                        "Motosserras, roçadeiras, lavadoras, sopradores, ferramentas a bateria e muito mais: "
                        "ficha técnica, comparativos e modo de uso de cada modelo" + (", com preços." if PRECO else "."),
                        [f"{len(M['produtos'])} produtos", f"{tot} capítulos", "Ficha técnica e modo de uso", "10x sem juros"],
                        [next(p for p in cp["produtos"] if tipo(p, cp) == "P") for cp in M["caps"][:5]]),
              pagina_loja(ctx), sumario_stihl(M, ctx), pagina_trabalho(M, ctx)]
    for n, cp in enumerate(M["caps"], 1):
        partes += capitulo_stihl(cp, ctx, n, tot)
    partes += [indice_flow(M["produtos"], ctx), contracapa(ctx)]
    return ctx, documento(ctx, partes)


def doc_stihl_capitulo(M, cp, n):
    ctx = novo_ctx(f"Catálogo STIHL {cp['titulo']}", f"STIHL {cp['titulo']} · {EDICAO}", ("#F37021", "#fff"), logo("STIHL"), True)
    g = guia(cp)
    sid = HEROI_CAPA.get(cp["slug"]) or HEROIS.get(cp["slug"])
    q = len(cp["produtos"])
    chips = [f"{q} {'itens' if cp['compacto'] else ('modelo' if q == 1 else 'modelos')}"]
    f = faixa(cp["produtos"])
    if f:
        chips.append("à vista: " + f)
    chips.append("Ficha técnica e modo de uso")
    eb = "Catálogo STIHL · Serrana Ferramentas"
    if sid and proporcao(sid) >= 1.3:
        capa = capa_foto(ctx, sid, eb, cp["titulo"], f"Edição de {EDICAO}", g.get("intro", ""), chips, cp["produtos"] if len(cp["produtos"]) <= 5 else
                         sorted(cp["produtos"], key=lambda p: -(p["av_n"] or 0))[:5][::-1])
    else:
        capa = capa_grade(ctx, cp["produtos"], eb, cp["titulo"], f"Edição de {EDICAO}", g.get("intro", ""), chips)
    partes = [capa, pagina_loja(ctx)]
    partes += capitulo_stihl(cp, ctx, n, len(M["caps"]), abrir=False, tab=False)
    partes.append(contracapa(ctx))
    return ctx, documento(ctx, partes)


def cap_hd(cp, n, tot, logo_="", dp=""):
    g = guia(cp) if cp.get("marca") else {}
    q = len(cp["produtos"])
    lg = f'<img class="lg" src="{logo_}" alt="">' if logo_ else ""
    intro = cp.get("intro") if "intro" in cp else g.get("intro", "")
    dpa = f' data-p="{dp}"' if dp else ""
    return (f'<div class="cap-hd kw" id="cap-{e(cp["slug"])}"{dpa}>{lg}<span class="eb">Capítulo {n:02d} de {tot:02d} · {q} {"produto" if q == 1 else "produtos"}</span>'
            f'<h2>{e(cp["titulo"])}</h2>{f"<p>{e(intro)}</p>" if intro else ""}</div>')


def sumario_flow(caps, hd="Sumário"):
    li = "".join(f'<li><a href="#cap-{e(cp["slug"])}"><span>{n:02d} · {e(cp["titulo"])} <small class="mut">({len(cp["produtos"])})</small></span>'
                 f'<span class="d"></span><b data-ref="cap-{e(cp["slug"])}"></b></a></li>' for n, cp in enumerate(caps, 1))
    return (f'<div class="flow" data-hd="{e(hd)}"><div class="blk kw"><span class="eb">Sumário</span>'
            f'<h2 style="font-size:22pt;margin:1.5mm 0 1mm">Neste catálogo</h2></div>'
            f'<div class="lista" style="margin:0"><ul data-items="li" data-box data-min="4">{li}</ul></div></div>')


def doc_marca(M):
    nome = M["nome"]
    ctx = novo_ctx(f"Catálogo {nome}", f"{nome} · {EDICAO}", (M["cor"], M["cor_txt"]), logo(nome), False)
    caps = M["caps"]
    tot = len(caps)
    q = len(M["produtos"])
    texto = (f"{q} produtos {nome} com ficha técnica, modo de uso{', comparativos e preços' if PRECO else ' e comparativos'}. "
             f"Toque em “Pedir no WhatsApp” ou aponte a câmera para o QR Code de cada produto.")
    chips = [f"{q} produtos", f"{tot} {'capítulo' if tot == 1 else 'capítulos'}", "10x sem juros", "5% à vista"]
    partes = [capa_grade(ctx, M["produtos"], "Serrana Ferramentas", f"Catálogo {nome}", f"Edição de {EDICAO}", texto, chips),
              pagina_loja(ctx)]
    if tot >= 4:
        partes.append(sumario_flow(caps))
    tabs = tot if 3 <= tot <= 20 else None
    for n, cp in enumerate(caps, 1):
        g = guia(cp)
        gid = cp["guia"]
        novo = gid not in ctx["guia_de"]
        ctx["guia_de"].setdefault(gid, gid)
        dp = ancora_junto(cp)
        blocos = [cap_hd(cp, n, tot, dp=dp)]
        if not cp["compacto"]:
            blocos += escolha(g, dp) + comparativo(cp, cp["produtos"])
        blocos += produtos_blocos(cp, ctx)
        if novo:
            blocos += guia_blocos(cp, g, gid, ctx)
        partes.append(flow(blocos, cp["titulo"], n if tabs else None, tabs, junto=True))
    if q > 20:
        partes.append(indice_flow(M["produtos"], ctx))
    partes.append(contracapa(ctx))
    return ctx, documento(ctx, partes)


def doc_outras(M):
    ctx = novo_ctx("Catálogo Outras marcas", f"Outras marcas · {EDICAO}", COR_PADRAO, "", False, marca_visivel=True)
    por = collections.OrderedDict()
    for m in M["inclui"]:
        por[m] = []
    for p in M["produtos"]:
        por.setdefault(p["marca"], []).append(p)
    marcas = sorted([m for m in por if por[m] and m != "Diversas marcas"], key=lambda m: (-len(por[m]), sem_acento(m).lower()))
    if por.get("Diversas marcas"):
        marcas.append("Diversas marcas")
    tot = len(marcas)
    caps = []
    for m in marcas:
        ps = sorted(por[m], key=lambda p: (ORDEM_FAMILIAS.index(p["cap"]["slug"]) if p["cap"]["slug"] in ORDEM_FAMILIAS else 99,
                                          p["av_n"] is None, p["av_n"] or 0))
        caps.append(dict(slug="m-" + re.sub(r"[^a-z0-9]+", "-", sem_acento(m).lower()).strip("-"), titulo=m, produtos=ps,
                         intro=", ".join(sorted({p["cap"]["titulo"] for p in ps}))))
    q = len(M["produtos"])
    texto = (f"{q} produtos de {tot - (1 if 'Diversas marcas' in marcas else 0)} marcas, separados por marca, "
             + ("com ficha técnica, modo de uso e preços." if PRECO else "com ficha técnica e modo de uso."))
    partes = [capa_grade(ctx, M["produtos"], "Serrana Ferramentas", "Outras marcas", f"Edição de {EDICAO}", texto,
                         [f"{q} produtos", f"{tot} marcas", "10x sem juros", "5% à vista"]),
              pagina_loja(ctx), sumario_flow(caps, "Marcas")]
    usados = collections.OrderedDict()
    for p in M["produtos"]:
        if not p["cap"]["compacto"]:
            usados.setdefault(p["cap"]["guia"], p["cap"])
    for gid in usados:
        ctx["guia_de"][gid] = gid
    for n, cp in enumerate(caps, 1):
        blocos = [cap_hd(cp, n, tot, logo(cp["titulo"]))]
        blocos += produtos_mistos(cp["produtos"], ctx)
        partes.append(flow(blocos, cp["titulo"], junto=n > 1))
    gblocos = []
    for gid, pc in usados.items():
        gblocos += guia_blocos(pc, guia(pc), gid, ctx, titulo=pc["titulo"], brk=False)
    partes.append(flow(gblocos, "Modo de uso"))
    partes += [indice_flow(M["produtos"], ctx), contracapa(ctx)]
    return ctx, documento(ctx, partes)


def produtos_mistos(ps, ctx):
    """Produtos de capítulos diferentes (Outras marcas): cada um no formato do seu capítulo."""
    out, cards = [], []
    tot = len(ps)

    def fecha():
        if cards:
            out.append('<div class="cards" data-items=".c" data-box data-min="3">' + "".join(cards) + "</div>")
            cards.clear()

    for i, p in enumerate(ps, 1):
        t = tipo(p, p["cap"])
        if t == "C":
            cards.append(cartao(p, ctx))
            continue
        fecha()
        out += produto_p(p, i, tot, p["cap"], ctx) if t == "P" else [produto_h(p, i, tot, p["cap"], ctx)]
    fecha()
    return out


# ----------------------------------------------------------------------------------------------
def nome_arq(t):
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "-", t).strip("-")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--so", default="")
    ap.add_argument("--teste", default="")
    ap.add_argument("--com-preco", action="store_true")
    a = ap.parse_args()
    global PRECO
    PRECO = a.com_preco
    marcas = montar_catalogo(carregar())
    trabalhos = []   # (ctx, html, pdf, pasta, titulo)
    os.makedirs(os.path.join(CACHE, "html"), exist_ok=True)

    def add(ctx, html_, pasta, arq, titulo):
        h = os.path.join(CACHE, "html", arq + ".html")
        open(h, "w", encoding="utf-8").write(html_)
        os.makedirs(os.path.join(SAIDA, pasta), exist_ok=True)
        trabalhos.append(dict(html=h, pdf=os.path.join(SAIDA, pasta, arq + ".pdf"), pasta=pasta, titulo=titulo))

    so = a.so.lower()
    for M in marcas:
        if M["nome"] == "STIHL" and (not so or so == "stihl" or a.teste):
            if not a.teste:
                ctx, h = doc_stihl_completo(M)
                add(ctx, h, "STIHL", "00-Catalogo-STIHL-Serrana-Ferramentas-Completo", "Catálogo STIHL Serrana Ferramentas (completo)")
            for n, cp in enumerate(M["caps"], 1):
                if a.teste and cp["slug"] != a.teste:
                    continue
                ctx, h = doc_stihl_capitulo(M, cp, n)
                add(ctx, h, "STIHL", f"{n:02d}-STIHL-{nome_arq(cp['titulo'])}", f"STIHL {n:02d} · {cp['titulo']}")
        elif M["nome"] == "Outras marcas" and not a.teste and (not so or so == "outras"):
            ctx, h = doc_outras(M)
            add(ctx, h, "Marcas", "Outras-marcas", "Catálogo Outras marcas")
        elif M["nome"] not in ("STIHL", "Outras marcas") and not a.teste and (not so or so == M["nome"].lower()):
            ctx, h = doc_marca(M)
            ordem = marcas.index(M)
            add(ctx, h, "Marcas", f"{ordem:02d}-{nome_arq(M['nome'])}", f"Catálogo {M['nome']}")
    preparar_fotos()
    jobs = os.path.join(CACHE, "html", "trabalhos.json")
    json.dump([{"html": t["html"], "pdf": t["pdf"]} for t in trabalhos], open(jobs, "w"))
    r = subprocess.run(["node", os.path.join(AQUI, "render.js"), jobs], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-3000:])
        sys.exit(1)
    res = {}
    for linha in r.stdout.splitlines():
        try:
            x = json.loads(linha)
        except ValueError:
            print(linha)
            continue
        res[x["pdf"]] = x
    indice = []
    for t in trabalhos:
        x = res.get(t["pdf"], {})
        tam = os.path.getsize(t["pdf"]) / 1e6 if os.path.exists(t["pdf"]) else 0
        print(f'{x.get("paginas", "?"):>4} pág  {tam:6.1f} MB  {x.get("s", "?"):>4}s  {os.path.relpath(t["pdf"], RAIZ)}')
        for av in (x.get("avisos") or [])[:12]:
            print("      aviso:", av)
        if x.get("erro"):
            print("      ERRO:", x["erro"][:500])
        indice.append(dict(arquivo=os.path.relpath(t["pdf"], SAIDA), titulo=t["titulo"], pasta=t["pasta"],
                           paginas=x.get("paginas"), mb=round(tam, 1)))
    antigo = []
    ip = os.path.join(SAIDA, "indice.json")
    if os.path.exists(ip):
        antigo = [i for i in json.load(open(ip)) if i["arquivo"] not in {x["arquivo"] for x in indice}]
    json.dump(sorted(antigo + indice, key=lambda i: i["arquivo"]), open(ip, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
