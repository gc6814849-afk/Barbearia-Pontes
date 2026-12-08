#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gera o Catálogo Digital Serrana em dist/catalogo/.

Uso:  python3 -I src/build.py            (usa a casca do site em cache)
      python3 -I src/build.py --casca    (baixa a casca atual do site antes)

Entradas: dados/produtos.json, dados/completo.json (src/coletar.py), src/guias.py, src/familias.py
Saída:    dist/catalogo/** (páginas, c.css, c.js, indice.json)
"""
import collections, hashlib, html, json, os, re, shutil, statistics, sys, time, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from familias import (ORDEM_MARCAS, MIN_PRODUTOS_MARCA, LIMITE_PAGINA_UNICA, CORES, COR_PADRAO, STIHL_CAPS,
                      STIHL_ORDEM, COMPACTOS, ORDEM_FAMILIAS, familia_de, fonte_energia, ROTULO_ENERGIA, slug,
                      sem_acento)
from guias import G, G_STIHL

SITE = "https://serranaferramentasns.netlify.app"
RAIZ = os.path.dirname(AQUI)
DADOS = os.path.join(RAIZ, "dados")
DIST = os.path.join(RAIZ, "dist")
OUT = os.path.join(DIST, "catalogo")
ANO = 2026
FONE_VISIVEL = "(37) 99102-3117"


def e(t):
    return html.escape(str(t if t is not None else ""), quote=True)


def num_br(t):
    t = str(t or "")
    m = re.search(r"-?\d[\d.]*(?:,\d+)?", t)
    if not m:
        return None
    s = m.group(0).replace(".", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def num_cmp(t):
    """Número para comparar/ordenar, com kW e kVA convertidos para W e VA."""
    v = num_br(t)
    if v is not None and re.search(r"\d\s*k(w|va)\b", str(t or ""), re.I):
        v *= 1000
    return v


def brl(v):
    s = f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return "R$ " + s


def hash_arq(p):
    return hashlib.md5(open(p, "rb").read()).hexdigest()[:8]


# ----------------------------------------------------------------------------------------------
# Casca do site (cabeçalho, menu, rodapé, gavetas) — copiada da página /buscar/ publicada
# ----------------------------------------------------------------------------------------------
def casca(baixar=False):
    cam = os.path.join(DADOS, "casca.html")
    if baixar or not os.path.exists(cam):
        req = urllib.request.Request(SITE + "/buscar/", headers={"User-Agent": "SerranaCatalogo/1.0"})
        open(cam, "w", encoding="utf-8").write(urllib.request.urlopen(req, timeout=40).read().decode("utf-8"))
    s = open(cam, encoding="utf-8").read()
    head = s[:s.index("</head>")]
    pre = s[s.index("<body>") + 6:s.index('<main id="conteudo">')]
    pos = s[s.index("</main>") + 7:]
    # tira o que é específico da página de busca
    for pad in [r"<title>.*?</title>", r'<meta name="description"[^>]*>', r'<link rel="canonical"[^>]*>',
                r'<meta name="robots"[^>]*>', r'<meta property="og:[^>]*>', r'<meta name="twitter:[^>]*>',
                r'<script type="application/ld\+json">.*?</script>']:
        head = re.sub(pad, "", head, flags=re.S)
    head = re.sub(r"\n\s*\n+", "\n", head)
    # link "Catálogos" no menu principal e na gaveta do celular
    pre = pre.replace('<a href="/marcas/" class="">Marcas</a>',
                      '<a href="/catalogo/" class="on">Catálogos</a><a href="/marcas/" class="">Marcas</a>', 1)
    pos = pos.replace('<a href="/marcas/">Todas as marcas</a>',
                      '<a href="/catalogo/" style="color:var(--or2)">Catálogos digitais</a><a href="/marcas/">Todas as marcas</a>', 1)
    return head, pre, pos


def mvars(M):
    return f'--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}'


def pagina(c, titulo, desc, url, corpo, imagem="", robots="index,follow", crumbs=None, extra_ld=None, classe="", marca=None):
    head, pre, pos = c["casca"]
    img = SITE + (imagem or "/x/fotos/stihl/6189.webp")
    meta = (f"<title>{e(titulo)}</title>\n<meta name=\"description\" content=\"{e(desc)}\">\n"
            f"<link rel=\"canonical\" href=\"{SITE}{url}\">\n<meta name=\"robots\" content=\"{robots}\">\n"
            f"<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"Serrana Ferramentas\">\n"
            f"<meta property=\"og:title\" content=\"{e(titulo)}\"><meta property=\"og:description\" content=\"{e(desc)}\">\n"
            f"<meta property=\"og:url\" content=\"{SITE}{url}\"><meta property=\"og:image\" content=\"{e(img)}\"><meta property=\"og:locale\" content=\"pt_BR\">\n"
            f"<meta name=\"twitter:card\" content=\"summary_large_image\">\n")
    h = head.replace('<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
                     '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + meta, 1)
    h += f'<link rel="stylesheet" href="/catalogo/c.css?v={c["v_css"]}">\n'
    lds = []
    if crumbs:
        lds.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            dict({"@type": "ListItem", "position": i + 1, "name": n}, **({"item": SITE + u} if u else {}))
            for i, (n, u) in enumerate(crumbs)]})
    if extra_ld:
        lds.append(extra_ld)
    for ld in lds:
        h += '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"
    h += "</head>\n"
    nav = ""
    if crumbs:
        nav = ('<div class="wrap"><nav aria-label="Você está em"><ol class="crumbs">' +
               "".join(f'<li><a href="{u}">{e(n)}</a></li>' if u and i < len(crumbs) - 1 else f'<li aria-current="page">{e(n)}</li>'
                       for i, (n, u) in enumerate(crumbs)) + "</ol></nav></div>")
    p = pos.replace("</body>", f'<script src="/catalogo/c.js?v={c["v_js"]}" defer></script>\n</body>', 1)
    return (h + "<body>" + pre + f'<main id="conteudo" class="cx {classe}"' + (f' style="{mvars(marca)}"' if marca else "") + '>' + nav + corpo + "</main>" + p)


# ----------------------------------------------------------------------------------------------
# Dados
# ----------------------------------------------------------------------------------------------
def carregar():
    base = json.load(open(os.path.join(DADOS, "produtos.json"), encoding="utf-8"))
    full = json.load(open(os.path.join(DADOS, "completo.json"), encoding="utf-8"))
    prods = []
    for ordem, (k, v) in enumerate(base.items()):
        x = full.get(v["u"])
        if not x:
            continue
        p = dict(x)
        p["key"] = k
        p["ordem"] = ordem
        p["marca"] = v["b"]
        p["cat"] = v["c"]
        p["nome"] = x.get("nome") or v["n"]
        p["tagline"] = x.get("tagline") or v.get("t", "")
        p["indicado"] = x.get("indicado") or v.get("id", "")
        p["img"] = v["i"]
        p["pid"] = v["u"].rstrip("/").split("/")[-1]
        p["av_n"] = float(x["av"]) if x.get("av") else num_br(re.sub(r"(?i)a partir de", "", x.get("preco_av", "")))
        if not x.get("preco_av"):
            p["av_n"] = None
        p["parc_n"] = float(x["parc"]) if x.get("parc") else None
        p["nx"] = int(x["nx"]) if x.get("nx") else 10
        cod = re.sub(r"(?i)^código na loja:\s*", "", x.get("cod", ""))
        p["cod_txt"] = cod
        p["cod"] = (re.match(r"[\w.-]+", cod) or [""])[0] if cod else ""
        if not p["fotos"]:
            p["fotos"] = [{"f": v["i"].replace("/t/", "/", 1), "t": v["i"], "z": "", "cover": False}]
        p["energia"] = fonte_energia(p)
        p["nome_completo"] = (p["marca"] + " " + p["nome"]) if not p["nome"].lower().startswith(p["marca"].lower()) else p["nome"]
        prods.append(p)
    return prods


def montar_catalogo(prods):
    por_marca = collections.defaultdict(list)
    for p in prods:
        por_marca[p["marca"]].append(p)
    principais = [m for m in ORDEM_MARCAS if m in por_marca]
    resto = sorted([m for m in por_marca if m not in principais and len(por_marca[m]) >= MIN_PRODUTOS_MARCA
                    and m != "Diversas marcas"], key=lambda m: (-len(por_marca[m]), m))
    outras = [m for m in por_marca if m not in principais and m not in resto]
    marcas = []
    for m in principais + resto:
        marcas.append(dict(nome=m, slug=slug(m), produtos=por_marca[m]))
    marcas.append(dict(nome="Outras marcas", slug="outras-marcas", produtos=[p for m in outras for p in por_marca[m]],
                       inclui=sorted(outras, key=lambda m: -len(por_marca[m]))))

    for M in marcas:
        caps = collections.OrderedDict()
        ps = M["produtos"]
        if M["nome"] == "STIHL":
            for p in ps:
                cs = p["u"].split("/")[2]
                tit, guia = STIHL_CAPS.get(cs, (p["cat"], familia_de(p["cat"])[2]))
                caps.setdefault(cs, dict(slug=cs, titulo=tit, guia=guia, produtos=[]))["produtos"].append(p)
            ordem = {s: i for i, s in enumerate(STIHL_ORDEM)}
            caps = collections.OrderedDict(sorted(caps.items(), key=lambda kv: ordem.get(kv[0], 99)))
        else:
            ncat = len({p["cat"] for p in ps})
            nativo = M["nome"] != "Outras marcas" and len(ps) / max(1, ncat) >= 3
            for p in ps:
                if nativo:
                    fs, ftit, guia = familia_de(p["cat"], p["nome"], p["tagline"])
                    cs, tit = slug(p["cat"]), p["cat"]
                else:
                    cs, tit, guia = familia_de(p["cat"], p["nome"], p["tagline"])
                caps.setdefault(cs, dict(slug=cs, titulo=tit, guia=guia, produtos=[]))["produtos"].append(p)
            if nativo:
                caps = collections.OrderedDict(sorted(caps.items(), key=lambda kv: -len(kv[1]["produtos"])))
            else:
                caps = collections.OrderedDict(sorted(caps.items(), key=lambda kv: ORDEM_FAMILIAS.index(kv[0]) if kv[0] in ORDEM_FAMILIAS else 99))
            for cp in caps.values():  # do mais barato ao mais caro; sem preço no fim
                cp["produtos"].sort(key=lambda p: (p["av_n"] is None, p["av_n"] or 0, p["nome"]))
        M["caps"] = list(caps.values())
        M["unica"] = len(ps) <= LIMITE_PAGINA_UNICA
        M["cor"], M["cor_txt"] = CORES.get(M["nome"], COR_PADRAO)
        M["cor_k"], M["cor_d"] = escurecer(M["cor"], 3.0), escurecer(M["cor"], 4.6)
        base_url = f"/catalogo/{M['slug']}/"
        M["url"] = base_url
        usados = set()
        for i, cp in enumerate(M["caps"]):
            cp["n"] = i + 1
            cp["marca"] = M
            cp["compacto"] = cp["slug"] in COMPACTOS or cp["guia"] in COMPACTOS or cp["guia"] in (
                "acessorios-corte", "acessorios-lavadora", "oleos")
            cp["url"] = base_url + ("#" + cp["slug"] if M["unica"] else cp["slug"] + "/")
            cp["pag"] = base_url if M["unica"] else base_url + cp["slug"] + "/"
            for p in cp["produtos"]:
                a = p["pid"]
                while a in usados or a == cp["slug"]:
                    a += "-x"
                usados.add(a)
                p["ancora"] = a
                p["cap"] = cp
                p["cat_url"] = cp["pag"] + "#" + a
            niveis(cp["produtos"])
    return marcas


def _lum(h):
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    f = lambda c: c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)


def escurecer(h, alvo):
    """Escurece a cor até ter contraste >= alvo sobre branco (para textos)."""
    r, g, b = (int(h[i:i + 2], 16) for i in (1, 3, 5))
    for _ in range(40):
        cor = f"#{r:02X}{g:02X}{b:02X}"
        if 1.05 / (_lum(cor) + .05) >= alvo:
            return cor
        r, g, b = int(r * .92), int(g * .92), int(b * .92)
    return cor


def niveis(ps):
    """Nível de uso 1 (leve) a 3 (pesado), pelo preço dentro do capítulo."""
    precos = sorted(p["av_n"] for p in ps if p["av_n"])
    for p in ps:
        if not precos or len(ps) < 3:
            p["nivel"] = 2 if len(ps) < 3 else 2
            continue
        v = p["av_n"] or statistics.median(precos)
        pos = sum(1 for x in precos if x < v) / max(1, len(precos) - 1) if len(precos) > 1 else .5
        p["nivel"] = 1 if pos < .34 else (2 if pos < .67 else 3)
    if len(ps) >= 3 and not precos:
        for i, p in enumerate(ps):
            p["nivel"] = 1 + min(2, int(3 * i / len(ps)))


def guia(cp):
    g = dict(G.get(cp["guia"], G["outros"]))
    if cp["marca"]["nome"] == "STIHL":
        g.update(G_STIHL.get(cp["guia"], {}))
    elif cp["guia"] in ("motosserras", "rocadeiras", "sopradores", "pulverizadores", "motopodas", "perfuradores", "podadores", "oleos"):
        # mistura e marca citadas nos guias valem para STIHL; nas outras marcas, siga o manual
        g["passos"] = [(t, x.replace("óleo 2 tempos STIHL, na proporção 1:50", "óleo 2 tempos na proporção indicada no manual")
                        .replace("STIHL", "original")) for t, x in g.get("passos", [])]
    return g


# ----------------------------------------------------------------------------------------------
# Pedaços de HTML
# ----------------------------------------------------------------------------------------------
SVG = {
    "wa": '<svg class="i" aria-hidden="true"><use href="#i-wa"/></svg>',
    "list": '<svg class="i" aria-hidden="true"><use href="#i-list"/></svg>',
    "share": '<svg class="i s" aria-hidden="true"><use href="#i-share"/></svg>',
    "play": '<svg class="i s" aria-hidden="true"><use href="#i-play"/></svg>',
    "check": '<svg class="i s" aria-hidden="true"><use href="#i-check"/></svg>',
    "arrow": '<svg class="i s" aria-hidden="true"><use href="#i-arrow-r"/></svg>',
    "search": '<svg class="i s" aria-hidden="true"><use href="#i-search"/></svg>',
    "zoom": '<svg class="i s" aria-hidden="true"><use href="#i-zoom"/></svg>',
    "info": '<svg class="i s" aria-hidden="true"><use href="#i-info"/></svg>',
    "cols": '<svg class="i s" aria-hidden="true"><use href="#i-cols"/></svg>',
    "shield": '<svg class="i" aria-hidden="true"><use href="#i-shield"/></svg>',
    "wrench": '<svg class="i" aria-hidden="true"><use href="#i-wrench"/></svg>',
    "truck": '<svg class="i" aria-hidden="true"><use href="#i-truck"/></svg>',
    "card": '<svg class="i" aria-hidden="true"><use href="#i-card"/></svg>',
    "pin": '<svg class="i s" aria-hidden="true"><use href="#i-pin"/></svg>',
    "chevr": '<svg class="i s" aria-hidden="true"><use href="#i-chev-r"/></svg>',
    "chevl": '<svg class="i s" aria-hidden="true"><use href="#i-chev-l"/></svg>',
    "plus": '<svg class="i s" aria-hidden="true"><use href="#i-plus"/></svg>',
}


def pr_html(p):
    if not p.get("preco_av"):
        return '<span class="ask">Preço pelo WhatsApp</span>'
    t = p["preco_av"]
    desde = t.lower().startswith("a partir de")
    m = re.search(r"R\$\s*[\d.,]+", t)
    valor = m.group(0).replace("R$ ", "R$ ") if m else t
    s = f'<span class="av">{"<small>a partir de</small> " if desde else ""}{e(valor)} <small>à vista</small></span>'
    if p.get("preco_px"):
        s += f'<span class="px">{e(p["preco_px"])}</span>'
    return s


def chave_valor(val):
    m = re.match(r"^(\d[\d.,]*(?:\s*[-–]\s*\d[\d.,]*)?)\s*(.*)$", val.strip())
    if m and len(m.group(1)) <= 9:
        return m.group(1), m.group(2)
    return val, ""


def keys_html(p, cls="cx-keys"):
    if not p["keys"]:
        return ""
    out = []
    for lab, val in p["keys"][:4]:
        n, u = chave_valor(val)
        txt = " t" if not u and not re.match(r"^\d", n) else ""
        out.append(f'<div class="cx-k{txt}"><small>{e(lab)}</small><b>{e(n)}{f"<i>{e(u)}</i>" if u else ""}</b></div>')
    return f'<div class="{cls}">' + "".join(out) + "</div>"


def gal_html(p, prioridade=False, maximo=10):
    fotos = p["fotos"][:maximo]
    figs, ths = [], []
    for i, f in enumerate(fotos):
        lazy = "" if (prioridade and i == 0) else ' loading="lazy"'
        fp = ' fetchpriority="high"' if (prioridade and i == 0) else ""
        srcset = ""
        if f.get("t") and f["t"] != f["f"]:
            srcset = f' srcset="{e(f["t"])} 440w, {e(f["f"])} 1000w" sizes="(max-width:900px) 92vw, 560px"'
        alt = f'{p["nome_completo"]} — foto {i + 1} de {len(fotos)}'
        figs.append(f'<figure class="{"cover" if f.get("cover") else ""}"><img src="{e(f["f"])}"{srcset} data-z="{e(f.get("z") or f["f"])}" alt="{e(alt)}"{lazy}{fp} decoding="async" width="1000" height="1000"></figure>')
        ths.append(f'<button type="button" class="{"on" if i == 0 else ""}" aria-label="Ver foto {i + 1}"><img src="{e(f.get("t") or f["f"])}" alt="" loading="lazy" decoding="async"{" class=cov" if f.get("cover") else ""}></button>')
    nav = ""
    if len(fotos) > 1:
        nav = (f'<button type="button" class="cx-nv l" aria-label="Foto anterior">{SVG["chevl"]}</button>'
               f'<button type="button" class="cx-nv r" aria-label="Próxima foto">{SVG["chevr"]}</button>'
               f'<span class="cx-cnt">1 / {len(fotos)}</span>')
    th = f'<div class="cx-th">{"".join(ths)}</div>' if len(fotos) > 1 else ""
    return (f'<div class="cx-gal"><div class="cx-main"><div class="cx-track" tabindex="0" aria-label="Fotos de {e(p["nome_completo"])}">'
            + "".join(figs) + f'</div>{nav}<button type="button" class="cx-zoom" aria-label="Ver foto em tela cheia">{SVG["zoom"]}</button></div>{th}</div>')


def limpar_ficha(rows):
    out, vistos = [], set()
    for k, v in rows:
        if not k or not v:
            continue
        if "°F" in v and any(k == a for a, _ in rows if "°C" in _):
            continue
        if (k, v) in vistos:
            continue
        vistos.add((k, v))
        out.append((k, v))
    return out


def limpa_num(n):
    n = n.strip()
    if re.match(r"^\d[\d.]*,0+$", n):
        n = n.split(",")[0]
    return n


def dividir_tensao(v):
    m = re.match(r"^\s*([\d.,]+)\s*/\s*([\d.,]+)\s*(.*)$", v)
    if not m:
        return None
    a, b, u = m.groups()
    return (limpa_num(a) + (" " + u if u else "")).strip(), (limpa_num(b) + (" " + u if u else "")).strip()


def ficha_html(p):
    rows = limpar_ficha(p["ficha"])
    if not rows:
        return '<p class="muted">Ficha técnica completa com o vendedor.</p>'
    dual = any(re.search(r"127\s*/\s*220", v) for k, v in rows)
    if dual:
        corpo = []
        for k, v in rows:
            if re.search(r"tens[aã]o nominal", k, re.I):
                continue
            d = dividir_tensao(v)
            if d and d[0] != d[1]:
                corpo.append(f"<tr><th>{e(k)}</th><td>{e(d[0])}</td><td>{e(d[1])}</td></tr>")
            else:
                corpo.append(f'<tr><th>{e(k)}</th><td colspan="2">{e(d[0] if d else v)} <small class="muted">(igual nas duas)</small></td></tr>')
        return ('<div class="cx-tbl"><table class="cx-spec dual"><thead><tr><th>Item</th><th>127 V</th><th>220 V</th></tr></thead><tbody>'
                + "".join(corpo) + "</tbody></table></div>")
    corpo = "".join(f"<tr><th>{e(k)}</th><td>{e(v)}</td></tr>" for k, v in rows)
    return f'<div class="cx-tbl"><table class="cx-spec"><tbody>{corpo}</tbody></table></div>'


def frase_equip(t):
    """'LIGAÇÃO CONFORTÁVEL E EFICIENTE. Texto…' -> ('Ligação confortável e eficiente', 'Texto…')"""
    m = re.match(r"^([A-ZÀ-Ü0-9 ,\-–/()+]{6,})\.\s*(.*)$", t)
    if m:
        cab = m.group(1).strip().capitalize()
        return cab, m.group(2)
    return "", t


def destaques_html(p, g):
    out = []
    if p.get("sobre"):
        out.append(f'<p class="cx-sobre">{e(p["sobre"])}</p>')
    if p.get("feats"):
        out.append('<ul class="cx-ok">' + "".join(f"<li>{SVG['check']}<span>{e(f)}</span></li>" for f in p["feats"]) + "</ul>")
    if p.get("equip"):
        itens = []
        for t, x in p["equip"][:6]:
            cab, corpo = frase_equip(x)
            itens.append(f'<div class="cx-eq"><b>{e(t)}</b><p>{(f"<em>{e(cab)}.</em> " if cab else "")}{e(corpo)}</p></div>')
        out.append('<div class="cx-eqs">' + "".join(itens) + "</div>")
    if p.get("dica"):
        out.append(f'<div class="cx-tip"><b>Dica do vendedor</b><span>{e(p["dica"])}</span></div>')
    if not out:
        out.append(f'<p class="cx-sobre">{e(p["tagline"])}.</p>')
    return "".join(out)


def uso_html(p, g, cp):
    out = []
    if p.get("passos"):
        out.append('<ol class="cx-steps">' + "".join(f"<li><b>{e(t)}</b><span>{e(x)}</span></li>" for t, x in p["passos"]) + "</ol>")
    else:
        passos = g.get("passos", [])[:4]
        if passos:
            out.append('<ol class="cx-steps">' + "".join(f"<li><b>{e(t)}</b><span>{e(x)}</span></li>" for t, x in passos) + "</ol>")
    dupla = []
    if p.get("cuidados"):
        dupla.append('<div class="cx-box"><h5>Cuidados para durar mais</h5><ul class="cx-ok">' + "".join(f"<li>{SVG['check']}<span>{e(x)}</span></li>" for x in p["cuidados"]) + "</ul></div>")
    if p.get("seguranca"):
        dupla.append('<div class="cx-box warn"><h5>Segurança</h5><ul class="cx-warn">' + "".join(f"<li><span>{e(x)}</span></li>" for x in p["seguranca"]) + "</ul></div>")
    if dupla:
        out.append('<div class="cx-two">' + "".join(dupla) + "</div>")
    out.append(f'<p class="small muted cx-nopr" style="margin-top:12px">Passo a passo completo, segurança e cuidados no fim do capítulo: <a href="{e(cp["pag"])}#uso-{e(cp["slug"])}">ver modo de uso</a>. Leia também o manual que vem na caixa.</p>')
    return "".join(out)


def wa_msg(p, extra="Quero comprar / saber mais."):
    cod = f", cód. {p['cod']}" if p.get("cod") else ""
    return f"Olá! Vi no catálogo digital da Serrana Ferramentas: {p['nome_completo']} ({p['cat'].lower()}){cod}. {extra}"


def buy_html(p):
    add = dict(p["add"] or {"u": p["u"], "n": p["nome_completo"], "b": p["marca"], "nm": p["nome"], "i": p["img"],
                            "pv": p["av_n"] or 0, "c": p["cod"]})
    if not add.get("pv"):
        add.pop("pv", None)
    vers = ""
    if p.get("versoes"):
        ops = "".join(
            f'<option value="{e(v["v"])}" data-cod="{e(v["cod"])}" data-pv="{e(v["pv"])}" data-pr="{e(v["pr"])}" data-lab="{e(v["t"].split(" · ")[0])}"'
            f'{" selected" if v["cod"] and v["cod"] == p["cod"] else ""}>{e(v["t"])}</option>' for v in p["versoes"])
        vers = (f'<label class="cx-ver"><span>{e(p.get("ver_rotulo") or "Escolha a versão")}</span>'
                f'<select data-cxver aria-label="Escolha a versão">{ops}</select></label>')
    cod = f'<div class="cod">Código na loja: <b>{e(p["cod_txt"])}</b></div>' if p.get("cod_txt") else ""
    return (f'<div class="buy cx-buy" data-buy><div class="pr">{pr_html(p)}</div>{vers}{cod}'
            f'<div class="cx-btns"><a class="btn wa" data-wa="{e(wa_msg(p))}" data-where="catalogo" data-prod="{e(p["nome_completo"])}" href="https://wa.me/5537991023117">{SVG["wa"]}<span>Pedir no WhatsApp</span></a>'
            f'<button type="button" class="btn ghost" data-add="{e(json.dumps(add, ensure_ascii=False))}">{SVG["plus"]}<span>Orçamento</span></button></div></div>')


def minis_html(p):
    v = ""
    if p.get("video"):
        v = f'<button type="button" class="cx-chip" data-cxyt="{e(p["video"])}" data-t="{e(p["nome_completo"])}">{SVG["play"]}Ver funcionando</button>'
    cmp_ = ""
    if p.get("cmp"):
        cmp_ = (f'<label class="cx-chip cmpchk"><input type="checkbox" data-cmp="{e(p["cmp"])}" data-n="{e(p["nome_completo"])}" data-i="{e(p["img"])}">Comparar</label>')
    return (f'<div class="cx-minis">{v}{cmp_}'
            f'<button type="button" class="cx-chip" data-cxsel="{e(p["key"])}" aria-pressed="false"><span class="h" aria-hidden="true">♡</span><span class="l">Salvar na seleção</span></button>'
            f'<button type="button" class="cx-chip" data-cxshare="{e(p["ancora"])}" data-t="{e(p["nome_completo"])}">{SVG["share"]}Enviar</button>'
            f'<a class="cx-chip" href="{e(p["u"])}">{SVG["info"]}Página do produto</a></div>')


def q_txt(p):
    partes = [p["nome_completo"], p["cat"], p["tagline"], p["indicado"], " ".join(p.get("feats", [])[:6]),
              " ".join(v for _, v in p["keys"]), p.get("cod", ""), ROTULO_ENERGIA[p["energia"]]]
    return re.sub(r"\s+", " ", sem_acento(" ".join(partes)))[:600]


def produto_html(p, i, total, cp, g, prioridade=False):
    M = cp["marca"]
    attrs = (f'id="{e(p["ancora"])}" class="cx-p" style="--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}" data-k="{e(p["key"])}" data-u="{e(p["u"])}" data-q="{e(q_txt(p))}" '
             f'data-nv="{p["nivel"]}" data-pw="{p["energia"]}" data-av="{p["av_n"] or ""}"')
    ind = f'<p class="cx-ind"><b>Indicada para:</b> {e(p["indicado"])}</p>' if p.get("indicado") else ""
    qr = (f'<div class="cx-qr pronly"><div class="q" data-qr="{SITE}{e(p["u"])}"></div>'
          f'<span><b>Aponte a câmera</b>Fotos, vídeo e compra deste produto no site.</span></div>')
    head = (f'<div class="cx-top"><span class="cx-cat">{e(cp["titulo"])}</span><span class="cx-num">{i:02d} / {total:02d}</span></div>'
            f'<h3 class="cx-name">{e(p["nome"])}</h3><p class="cx-tag">{e(p["tagline"])}</p>')
    if cp["compacto"]:
        mini_keys = ""
        if p["keys"]:
            mini_keys = '<ul class="cx-mk">' + "".join(f"<li><small>{e(a)}</small> {e(b)}</li>" for a, b in p["keys"][:4]) + "</ul>"
        ficha = ficha_html(p) if p["ficha"] else ""
        det = f'<details class="cx-det"><summary>Ficha técnica</summary>{ficha}</details>' if ficha else ""
        return (f'<article {attrs} data-mode="c"><div class="cx-cimg">{gal_html(p, prioridade, maximo=6)}</div><div class="cx-cbody">{head}{mini_keys}{ind}'
                f'{buy_html(p)}{minis_html(p)}{det}</div></article>')
    abas = [("dest", "Destaques", destaques_html(p, g)), ("ficha", "Ficha técnica", ficha_html(p))]
    if p.get("caixa"):
        abas.append(("caixa", "Na caixa", '<ul class="cx-box2">' + "".join(f"<li>{e(x)}</li>" for x in p["caixa"]) + "</ul>"))
    abas.append(("uso", "Como usar", uso_html(p, g, cp)))
    if p.get("acessorios"):
        acc = "".join(f'<a class="cx-acc" href="{e(a["u"])}"><img src="{e(a["i"])}" alt="" loading="lazy" decoding="async"><span><b>{e(a["n"])}</b><small>{e(a["av"] or "Preço pelo WhatsApp")}</small></span></a>'
                      for a in p["acessorios"][:8])
        abas.append(("acc", "Acessórios", f'<div class="cx-accs">{acc}</div>'))
    base = f'{p["ancora"]}'
    tabs = "".join(f'<button type="button" role="tab" id="t-{e(base)}-{k}" aria-controls="a-{e(base)}-{k}" aria-selected="{"true" if j == 0 else "false"}"{"" if j == 0 else " tabindex=-1"}>{e(n)}</button>'
                   for j, (k, n, _) in enumerate(abas))
    gen = not (p.get("passos") or p.get("cuidados") or p.get("seguranca"))
    panes = "".join(f'<div role="tabpanel" class="cx-pane{" gen" if k == "uso" and gen else ""}{" longa" if k == "ficha" and len(p.get("ficha", [])) > 11 else ""}" id="a-{e(base)}-{k}" aria-labelledby="t-{e(base)}-{k}"{"" if j == 0 else " hidden"}><h4 class="cx-ph">{e(n)}</h4>{c}</div>'
                    for j, (k, n, c) in enumerate(abas))
    return (f'<article {attrs}><div class="cx-pg"><div class="cx-media">{gal_html(p, prioridade)}{qr}</div><div class="cx-info">{head}'
            f'{keys_html(p)}{ind}{buy_html(p)}{minis_html(p)}</div></div>'
            f'<div class="cx-more"><div class="cx-tabs" role="tablist" aria-label="Informações de {e(p["nome_completo"])}">{tabs}</div>{panes}</div></article>')


def comparativo_html(cp):
    ps = cp["produtos"]
    if len(ps) < 2:
        return ""
    cont = collections.Counter(a for p in ps for a, _ in p["keys"][:4])
    labs = [a for a, c in cont.most_common() if c >= max(2, .4 * len(ps))][:5]
    ordem_lab = []
    for p in ps:
        for a, _ in p["keys"]:
            if a in labs and a not in ordem_lab:
                ordem_lab.append(a)
    labs = ordem_lab
    melhores = {}
    for a in labs:
        vals = [(num_cmp(dict(p["keys"]).get(a)), p["key"]) for p in ps]
        nums = [v for v, _ in vals if v is not None]
        if len(set(nums)) >= 2 and len(nums) >= 3:
            menor = re.search(r"peso|ru[ií]do|consumo|sonora|vibra", a, re.I)
            alvo = min(nums) if menor else max(nums)
            melhores[a] = {k for v, k in vals if v == alvo}
    dual = any(any(re.search(r"127\s*/\s*220", v) for _, v in p["ficha"]) for p in ps)
    th = "".join(f'<th scope="col"><button type="button" data-sort="{j + 1}">{e(a)}</button></th>' for j, a in enumerate(labs))
    linhas = []
    for p in ps:
        kv = dict(p["keys"])
        tds = "".join(f'<td class="{"best" if p["key"] in melhores.get(a, ()) else ""}" data-v="{num_cmp(kv.get(a)) if num_cmp(kv.get(a)) is not None else ""}">{e(kv.get(a, "—"))}</td>' for a in labs)
        preco = pr_html(p) if p.get("preco_av") else '<span class="ask">Consulte</span>'
        linhas.append(f'<tr data-k="{e(p["key"])}"><th scope="row"><a href="#{e(p["ancora"])}"><img src="{e(p["img"])}" alt="" loading="lazy" decoding="async"><span>{e(p["nome"])}</span></a></th>{tds}'
                      f'<td class="n cx-nopr" data-v="{p["av_n"] or ""}">{preco}</td></tr>')
    nota = '<p class="small muted">Valores máximos de referência; nas lavadoras e máquinas bivolt, a versão 220 V costuma ter mais pressão e potência. Ficha completa em cada modelo.</p>' if dual else '<p class="small muted">Toque no nome da coluna para ordenar. O destaque verde mostra o melhor número de cada linha.</p>'
    return (f'<div class="cx-cmp"><div class="cx-tbl cx-sc"><table class="cx-ct"><thead><tr><th scope="col">Modelo</th>{th}<th scope="col" class="cx-nopr"><button type="button" data-sort="{len(labs) + 1}">À vista</button></th></tr></thead>'
            f'<tbody>{"".join(linhas)}</tbody></table></div>{nota}</div>')


def seletor_html(cp):
    ps = cp["produtos"]
    if len(ps) < 3 or cp["compacto"]:
        return ""
    energias = collections.Counter(p["energia"] for p in ps)
    precos = [p["av_n"] for p in ps if p["av_n"]]
    dados = [{"k": p["key"], "a": p["ancora"], "n": p["nome"], "i": p["img"], "v": p["av_n"], "pw": p["energia"],
              "nv": p["nivel"], "ind": p["indicado"], "tg": p["tagline"], "q": q_txt(p)} for p in ps]
    q_energia = ""
    if len(energias) > 1:
        q_energia = ('<fieldset class="cx-q"><legend>Como prefere?</legend><div class="cx-ops" data-q="pw">'
                     + "".join(f'<button type="button" data-v="{k}" aria-pressed="false">{ROTULO_ENERGIA[k]}</button>' for k in energias)
                     + '<button type="button" data-v="" aria-pressed="true">Tanto faz</button></div></fieldset>')
    q_preco = ""
    if len(precos) >= 2:
        lo, hi = int(min(precos) // 50 * 50), int(-(-max(precos) // 50) * 50)
        q_preco = (f'<fieldset class="cx-q"><legend>Até quanto quer investir?</legend><div class="cx-rng">'
                   f'<input type="range" min="{lo}" max="{hi}" step="{max(10, (hi - lo) // 40 // 10 * 10 or 10)}" value="{hi}" data-q="max" aria-label="Valor máximo">'
                   f'<output>Qualquer valor</output></div></fieldset>')
    return (f'<section class="cx-sel" id="ideal-{e(cp["slug"])}" data-cxsel-box><div class="cx-selh"><span class="eyebrow">Ajuda inteligente</span>'
            f'<h3>Qual modelo é o ideal pra você?</h3><p class="muted">Responda e o catálogo mostra as melhores opções na hora.</p></div>'
            f'<div class="cx-selg"><div class="cx-selq">'
            f'<fieldset class="cx-q"><legend>Como vai usar?</legend><div class="cx-ops" data-q="nv">'
            f'<button type="button" data-v="1" aria-pressed="false"><b>Uso leve</b><small>Em casa, de vez em quando</small></button>'
            f'<button type="button" data-v="2" aria-pressed="false"><b>Uso frequente</b><small>Sítio ou toda semana</small></button>'
            f'<button type="button" data-v="3" aria-pressed="false"><b>Uso pesado</b><small>Profissional, todo dia</small></button></div></fieldset>'
            f'{q_energia}{q_preco}'
            f'<fieldset class="cx-q"><legend>Qual serviço? <small class="muted">(opcional)</small></legend><input type="search" data-q="txt" placeholder="Ex.: lavar carro e calçada" autocomplete="off"></fieldset>'
            f'</div><div class="cx-selr" aria-live="polite"><p class="muted">Escolha uma opção e veja aqui os modelos indicados.</p></div></div>'
            f'<script type="application/json" class="cx-seld">{json.dumps(dados, ensure_ascii=False).replace("</", "<\\/")}</script></section>')


def calc_html(g, cp):
    if g.get("calc") == "mistura":
        return ('<section class="cx-calc" data-cxmix><div><span class="eyebrow">Calculadora</span><h3>Mistura 2 tempos</h3>'
                '<p class="muted">Quanto óleo colocar na gasolina (proporção 1:50).</p></div><div class="cx-calcf">'
                '<label>Gasolina<div class="cx-rng"><input type="range" min="0.5" max="20" step="0.5" value="5" aria-label="Litros de gasolina"><output>5 litros</output></div></label>'
                '<div class="cx-calco"><b>100 ml</b><span>de óleo 2 tempos</span></div></div>'
                '<p class="small muted">Confira sempre a proporção indicada no manual da sua máquina. <a href="/dicas/calculadora-de-mistura/">Mais sobre a mistura</a></p></section>')
    if g.get("calc") == "gerador":
        itens = [("Lâmpadas LED (5 un.)", 50, 1), ("Geladeira", 250, 3), ("Freezer", 300, 3), ("TV + internet", 200, 1),
                 ("Ventilador", 120, 1), ("Micro-ondas", 1300, 1), ("Bomba d'água 1/2 cv", 500, 3), ("Chuveiro elétrico", 5500, 1),
                 ("Furadeira / esmerilhadeira", 900, 1), ("Betoneira", 1000, 3), ("Ar-condicionado 9.000 BTU", 900, 3),
                 ("Notebook e celulares", 120, 1)]
        ger = []
        for p in cp["produtos"]:
            w = None
            for a, b in p["keys"] + p["ficha"]:
                if re.search(r"pot[eê]ncia", a, re.I):
                    v = num_br(b)
                    if v:
                        w = v * 1000 if re.search(r"kva|kw", b, re.I) else v
                        break
            if w:
                ger.append({"a": p["ancora"], "n": p["nome"], "w": w})
        lis = "".join(f'<label><input type="checkbox" data-w="{w}" data-f="{f}"><span>{e(n)}</span><small>{w} W</small></label>' for n, w, f in itens)
        return ('<section class="cx-calc" data-cxger><div><span class="eyebrow">Calculadora</span><h3>Qual gerador aguenta a minha casa?</h3>'
                '<p class="muted">Marque o que vai ligar junto. Aparelhos com motor precisam de mais força na partida.</p></div>'
                f'<div class="cx-gerl">{lis}</div><div class="cx-calco"><b>0 W</b><span>marque os aparelhos</span></div>'
                f'<script type="application/json" class="cx-gerd">{json.dumps(ger, ensure_ascii=False)}</script>'
                '<p class="small muted">Estimativa. O vendedor confere com você antes da compra.</p></section>')
    return ""


def guia_html(cp, g):
    s = cp["slug"]
    passos = "".join(f'<li><span class="n">{i + 1}</span><div><b>{e(t)}</b><p>{e(x)}</p></div></li>' for i, (t, x) in enumerate(g.get("passos", [])))
    seg = "".join(f'<li><span class="ex" aria-hidden="true">!</span><span>{e(x)}</span></li>' for x in g.get("seguranca", []))
    cui = "".join(f'<div class="cx-cui"><b>{e(t)}</b><p>{e(x)}</p></div>' for t, x in g.get("cuidados", []))
    links = "".join(f'<a class="btn light sm" href="{e(u)}">{e(t)}</a>' for t, u in g.get("links", []))
    return (f'<section class="cx-guia" id="uso-{e(s)}"><div class="cx-gh"><span class="eyebrow">Modo de uso</span><h3>Como usar: {e(cp["titulo"].lower())}</h3>'
            f'<p class="muted">Vale para os modelos deste capítulo. Leia também o manual que vem na caixa.</p></div>'
            f'<ol class="cx-passos">{passos}</ol></section>'
            f'<section class="cx-guia2"><div class="cx-segc" id="seguranca-{e(s)}"><h3>Segurança em primeiro lugar</h3><ul class="cx-seg">{seg}</ul></div>'
            f'<div class="cx-cuic" id="cuidados-{e(s)}"><h3>Para durar mais</h3>{cui}'
            + ("" if any(t.startswith("Assistência") for t, _ in g.get("cuidados", [])) else '<div class="cx-cui"><b>Assistência técnica</b><p>Revisão, conserto e peças originais aqui na Serrana Ferramentas.</p></div>') + '</div>'
            f'</section>{f"<div class=cx-links>{links}</div>" if links else ""}')


def acessorios_cap_html(cp):
    vistos, itens = set(), []
    for p in cp["produtos"]:
        for a in p.get("acessorios", []):
            if a["u"] in vistos:
                continue
            vistos.add(a["u"])
            itens.append(a)
    if not itens:
        return ""
    cards = "".join(f'<a class="cx-acc" href="{e(a["u"])}"><img src="{e(a["i"])}" alt="" loading="lazy" decoding="async"><span><b>{e(a["n"])}</b><small>{e(a["av"] or "Preço pelo WhatsApp")}</small></span></a>' for a in itens[:12])
    return f'<section class="cx-accsec"><h3>Acessórios que combinam</h3><div class="cx-accs">{cards}</div></section>'


def faq_html(cp):
    p0 = cp["produtos"][0]
    qs = [(q, r) for q, r in p0["faq"] if not re.match(r"(?i)(quanto custa|qual o pre)", q)]
    if not qs:
        return ""
    return ('<section class="cx-faq"><h3>Perguntas frequentes</h3><div class="faq">'
            + "".join(f"<details><summary>{e(q)}</summary><p>{e(r)}</p></details>" for q, r in qs) + "</div></section>")


def mosaico(ps, n=4, cls="cx-mos"):
    imgs = []
    for p in ps[:n]:
        imgs.append(f'<span><img src="{e(p["img"])}" alt="" loading="lazy" decoding="async"></span>')
    return f'<div class="{cls}">' + "".join(imgs) + "</div>"


def faixa_preco(ps):
    v = [p["av_n"] for p in ps if p["av_n"]]
    return ("a partir de " + brl(min(v))) if v else "preço pelo WhatsApp"


def capitulo_html(cp, cap_total, solo=True):
    """Conteúdo completo de um capítulo. solo=True quando é a página do capítulo."""
    M = cp["marca"]
    g = guia(cp)
    ps = cp["produtos"]
    s = cp["slug"]
    indice = "".join(f'<a href="#{e(p["ancora"])}"><img src="{e(p["img"])}" alt="" loading="lazy" decoding="async"><b>{e(p["nome"])}</b><small class="cx-nopr">{e(pr_short(p))}</small></a>' for p in ps)
    escolha = "".join(f"<li>{SVG['check']}<span>{e(x)}</span></li>" for x in g.get("escolha", []))
    nome_cap = cp["titulo"]
    tag = "h1" if solo else "h2"
    hero = (f'<header class="cx-ch" id="{e(s)}"><div class="cx-chb"><span class="eyebrow">Catálogo {e(M["nome"])} {ANO} · Capítulo {cp["n"]} de {cap_total}</span>'
            f'<{tag}>{e(nome_cap)}</{tag}><p class="lead">{e(g.get("intro", ""))}</p>'
            f'<ul class="cx-stats"><li><b>{len(ps)}</b> {"modelo" if len(ps) == 1 else "modelos"}</li><li class="cx-nopr"><b>{e(faixa_preco(ps))}</b></li><li><b>10x</b> sem juros · 5% off à vista</li></ul>'
            f'<div class="cx-chbtn"><a class="btn dark sm" href="#modelos-{e(s)}">Ver os modelos</a>'
            f'{f"<a class=\"btn ghost sm\" href=\"#ideal-{e(s)}\">Qual escolher?</a>" if len(ps) >= 3 and not cp["compacto"] else ""}'
            f'<a class="btn ghost sm" href="#uso-{e(s)}">Modo de uso</a></div></div>{mosaico(ps, 4, "cx-mos")}</header>')
    partes = [hero]
    partes.append(f'<nav class="cx-idx" aria-label="Modelos deste capítulo"><span class="cx-idxh">Neste capítulo</span><div>{indice}</div></nav>')
    if len(ps) >= 2:
        partes.append(f'<section class="cx-sec cx-pb" id="comparativo-{e(s)}"><div class="cx-sh"><span class="eyebrow">Comparativo</span><h3>Qual é o ideal? Veja lado a lado</h3></div>{comparativo_html(cp)}'
                      f'{f"<div class=cx-dica><h4>Dica rápida</h4><ul class=cx-ok>{escolha}</ul></div>" if escolha else ""}</section>')
    elif escolha:
        partes.append(f'<section class="cx-sec"><div class="cx-dica"><h4>Como escolher</h4><ul class="cx-ok">{escolha}</ul></div></section>')
    partes.append(seletor_html(cp))
    partes.append(calc_html(g, cp))
    total = len(ps)
    lista = "".join(produto_html(p, i + 1, total, cp, g, prioridade=(solo and i == 0)) for i, p in enumerate(ps))
    partes.append(f'<section class="cx-lista{" cx-comp" if cp["compacto"] else ""}" id="modelos-{e(s)}" aria-label="Modelos de {e(nome_cap)}">{lista}</section>')
    partes.append(f'<div class="cx-vazio" hidden><p><b>Nada encontrado neste capítulo.</b> Tente outra palavra ou chame no WhatsApp.</p></div>')
    partes.append(guia_html(cp, g))
    partes.append(acessorios_cap_html(cp))
    if solo:
        partes.append(faq_html(cp))
    return f'<div class="cx-cap" data-cap="{e(s)}" style="--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}">' + "".join(x for x in partes if x) + "</div>"


def pr_short(p):
    if not p.get("av_n"):
        return "Consulte"
    return ("a partir de " if p["preco_av"].lower().startswith("a partir") else "") + brl(p["av_n"])


def barra_html(alvo="a página", pdf=True):
    return (f'<div class="cx-bar"><div class="wrap"><label class="cx-busca"><span class="sr">Buscar n{alvo}</span>{SVG["search"]}'
            f'<input type="search" data-cxbusca placeholder="Buscar neste catálogo" autocomplete="off" enterkeyhint="search"></label>'
            f'<span class="cx-res" aria-live="polite"></span>'
            f'<div class="cx-vw" role="group" aria-label="Modo de ver"><button type="button" data-cxview="mag" aria-pressed="true">Revista</button><button type="button" data-cxview="grid" aria-pressed="false">Grade</button></div>'
            + (f'<button type="button" class="btn dark sm cx-pdfb" data-cxpdf>Baixar PDF</button>' if pdf else "")
            + "</div></div>")


def capa_print(M, titulo, sub, ps, itens=None):
    """Capa só para o PDF/impressão."""
    lis = ""
    if itens:
        lis = '<ol class="cx-pci">' + "".join(f"<li><span>{e(t)}</span><b>{n}</b></li>" for t, n in itens) + "</ol>"
    logo = f'<img class="ml" src="{e(M.get("logo", ""))}" alt="{e(M["nome"])}">' if M.get("logo") else f'<b class="ml">{e(M["nome"])}</b>'
    return (f'<section class="cx-pcov pronly" style="--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}"><div class="t"><img class="sl" src="/t/img/logo-serrana.webp" alt="Serrana Ferramentas">'
            f'{mosaico(ps, 3, "cx-pmos")}</div><div class="m"><span>CATÁLOGO {ANO}</span><h1>{e(titulo)}</h1><h2>{logo}</h2><p>{e(sub)}</p></div>{lis}'
            f'<div class="f"><span class="pc-para" hidden></span><b>{FONE_VISIVEL}</b><span>WhatsApp · Nova Serrana e Moema / MG · serranaferramentasns.netlify.app</span><div class="q" data-qr="https://wa.me/5537991023117"></div></div></section>')


def contra_capa():
    return ('<section class="cx-pback pronly"><img src="/t/img/logo-serrana.webp" alt=""><h2>Gostou de algum?</h2><p>Chame no WhatsApp e receba seu orçamento.</p>'
            f'<div class="w"><div class="q" data-qr="https://wa.me/5537991023117"></div><div><b>{FONE_VISIVEL}</b><span>Aponte a câmera para falar com a gente</span></div></div>'
            '<p class="s"><b>SERRANA FERRAMENTAS</b><br>Revendedor Autorizado STIHL · Nova Serrana e Moema / MG<br>Venda · Peças originais · Assistência técnica · Entrega grátis em Nova Serrana</p>'
            '<p class="d">Dados técnicos de referência dos fabricantes. Preços e condições sujeitos a alteração; confirme com o vendedor.</p></section>')


def cta_final(M, titulo):
    msg = f"Olá! Estou vendo o catálogo {titulo} no site e quero um orçamento."
    share = f"https://wa.me/?text=" + urllib.request.quote(f"Olha o catálogo {titulo} da Serrana Ferramentas: {SITE}{M['url']}")
    return (f'<section class="cx-cta"><div class="wrap"><div><h2>Gostou de algum?</h2><p>Chame no WhatsApp e receba seu orçamento. Entrega grátis em Nova Serrana; retire também na loja de Moema.</p></div>'
            f'<div class="btns"><a class="btn wa" data-wa="{e(msg)}" data-where="catalogo-cta" data-prod="" href="https://wa.me/5537991023117">{SVG["wa"]}<span>Falar no WhatsApp</span></a>'
            f'<a class="btn ghost" href="{e(share)}" target="_blank" rel="noopener">{SVG["share"]}<span>Enviar o catálogo a alguém</span></a>'
            f'<a class="btn ghost" href="/orcamento/">{SVG["list"]}<span>Meu orçamento</span></a></div></div></section>')


def garantias():
    return ('<ul class="cx-gar"><li>' + SVG["shield"] + '<span><b>Original e com nota</b>Garantia de fábrica</span></li><li>' + SVG["wrench"]
            + '<span><b>Assistência técnica</b>Peças e revisão na loja</span></li><li>' + SVG["truck"]
            + '<span><b>Entrega grátis</b>Em Nova Serrana</span></li><li>' + SVG["card"]
            + '<span><b>10x sem juros</b>ou 5% off à vista</span></li></ul>')


def pagina_marca(c, M):
    caps = M["caps"]
    n = len(M["produtos"])
    titulo_m = M["nome"]
    sub = f"{n} produtos em {len(caps)} {'capítulo' if len(caps) == 1 else 'capítulos'} · fotos, ficha técnica, modo de uso{', vídeos' if any(p.get('video') for p in M['produtos']) else ''} e comparativos"
    logo = f'<img src="{e(M["logo"])}" alt="{e(titulo_m)}" class="cx-mlogo">' if M.get("logo") else ""
    inclui = f'<p class="cx-inc">Marcas: {e(", ".join(M["inclui"]))}.</p>' if M.get("inclui") else ""
    cards = []
    for cp in caps:
        cards.append(f'<a class="cx-capc" href="{e(cp["url"])}">{mosaico(cp["produtos"], 3, "cx-cm")}<span class="n">{cp["n"]:02d}</span>'
                     f'<b>{e(cp["titulo"])}</b><small>{len(cp["produtos"])} {"modelo" if len(cp["produtos"]) == 1 else "modelos"} · <span class="cx-nopr">{e(faixa_preco(cp["produtos"]))}</span></small></a>')
    pdf_link = (M["url"] + "completo/?pdf=1") if not M["unica"] else ""
    capa = (f'<header class="cx-cover" style="--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}"><div class="wrap"><div class="cx-cvt">'
            f'<span class="eyebrow">Catálogo digital {ANO}</span><h1>{"Catálogo " if titulo_m != "Outras marcas" else ""}{e(titulo_m)}</h1>{logo}'
            f'<p class="lead">{e(sub)}.</p>{inclui}<div class="btns"><a class="btn dark" href="#sumario">Abrir o sumário</a>'
            + (f'<a class="btn ghost" href="{e(pdf_link)}">Baixar catálogo completo (PDF)</a>' if pdf_link else '<button type="button" class="btn ghost" data-cxpdf>Baixar PDF</button>')
            + f'</div></div>{mosaico(M["produtos"][:1] + [cp["produtos"][0] for cp in caps[1:]], 6, "cx-cvm")}</div></header>')
    corpo = [capa, garantias()]
    corpo.append(f'<section class="wrap cx-sum" id="sumario"><div class="cx-sh"><span class="eyebrow">Sumário</span><h2>Escolha o capítulo</h2></div><div class="cx-caps">{"".join(cards)}</div></section>')
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": f"Catálogo {titulo_m} {ANO}",
          "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": SITE + p["u"], "name": p["nome_completo"]}
                              for i, p in enumerate(M["produtos"][:200])]}
    if M["unica"]:
        corpo.append(barra_html())
        corpo.append('<div class="wrap cx-wrap">' + capa_print(M, f"Catálogo {titulo_m}", sub, M["produtos"], [(cp["titulo"], len(cp["produtos"])) for cp in caps])
                     + "".join(capitulo_html(cp, len(caps), solo=False) for cp in caps) + faq_html(caps[0]) + contra_capa() + "</div>")
    else:
        com_video = [p for p in M["produtos"] if p.get("video")]
        if com_video:
            rail = "".join(f'<button type="button" class="cx-vid" data-cxyt="{e(p["video"])}" data-t="{e(p["nome_completo"])}"><span class="im"><img src="{e(p.get("video_capa") or p["img"])}" alt="" loading="lazy" decoding="async"><i>{SVG["play"]}</i></span><b>{e(p["nome"])}</b><small>{e(p["cap"]["titulo"])}</small></button>' for p in com_video[:16])
            corpo.append(f'<section class="wrap cx-vids"><div class="cx-sh"><span class="eyebrow">Veja funcionando</span><h2>Vídeos das máquinas</h2></div><div class="cx-rail">{rail}</div></section>')
        corpo.append('<section class="wrap cx-como"><div class="cx-sh"><span class="eyebrow">Como usar o catálogo</span><h2>Tudo num lugar só</h2></div><div class="cx-tips">'
                     '<div><b>1. Compare</b><p>Cada capítulo tem um comparativo lado a lado e uma ajuda para escolher o modelo ideal.</p></div>'
                     '<div><b>2. Veja os detalhes</b><p>Fotos em tela cheia, ficha técnica, o que vem na caixa e o modo de uso.</p></div>'
                     '<div><b>3. Salve e monte o seu</b><p>Toque em “Salvar na seleção” e gere um catálogo só com o que você escolheu.</p></div>'
                     '<div><b>4. Peça no WhatsApp</b><p>Junte tudo no orçamento e mande de uma vez. A gente confirma preço e estoque.</p></div></div></section>')
    corpo.append(cta_final(M, f"{titulo_m}"))
    crumbs = [("Início", "/"), ("Catálogos", "/catalogo/"), (titulo_m, M["url"])]
    desc = f"Catálogo {titulo_m} {ANO} da Serrana Ferramentas: {n} produtos com fotos, ficha técnica, modo de uso e comparativos. Peça pelo WhatsApp."
    return pagina(c, f"Catálogo {titulo_m} {ANO} | Serrana Ferramentas", desc, M["url"], "".join(corpo),
                  imagem=M["produtos"][0]["fotos"][0]["f"], crumbs=crumbs, extra_ld=ld, classe="cx-m", marca=M)


def pagina_capitulo(c, M, cp):
    caps = M["caps"]
    i = caps.index(cp)
    ant = caps[i - 1] if i > 0 else None
    prox = caps[i + 1] if i + 1 < len(caps) else None
    nav = ('<nav class="cx-pn wrap" aria-label="Outros capítulos">'
           + (f'<a href="{e(ant["url"])}" class="a">{SVG["chevl"]}<span><small>Capítulo anterior</small><b>{e(ant["titulo"])}</b></span></a>' if ant else "<span></span>")
           + (f'<a href="{e(prox["url"])}" class="p"><span><small>Próximo capítulo</small><b>{e(prox["titulo"])}</b></span>{SVG["chevr"]}</a>' if prox else "<span></span>")
           + "</nav>")
    chips = "".join(f'<a href="{e(x["url"])}"{" aria-current=page class=on" if x is cp else ""}>{e(x["titulo"])}</a>' for x in caps)
    sub = f"{len(cp['produtos'])} {'modelo' if len(cp['produtos']) == 1 else 'modelos'} · fotos, ficha técnica e modo de uso"
    corpo = (f'<div class="wrap cx-chips" aria-label="Capítulos do catálogo {e(M["nome"])}"><a href="{e(M["url"])}" class="cx-back">{SVG["chevl"]}Catálogo {e(M["nome"])}</a>{chips}</div>'
             + barra_html() + '<div class="wrap cx-wrap">' + capa_print(M, cp["titulo"], f"{M['nome']} · {sub}", cp["produtos"], [(p["nome"], i + 1) for i, p in enumerate(cp["produtos"])][:24])
             + capitulo_html(cp, len(caps), solo=True) + contra_capa() + "</div>" + nav + cta_final(M, f"{cp['titulo']} {M['nome']}"))
    crumbs = [("Início", "/"), ("Catálogos", "/catalogo/"), (M["nome"], M["url"]), (cp["titulo"], cp["url"])]
    desc = f"{cp['titulo']} {M['nome']}: {len(cp['produtos'])} modelos com fotos, ficha técnica, comparativo, modo de uso e segurança. Catálogo {ANO} da Serrana Ferramentas."
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": f"{cp['titulo']} {M['nome']}",
          "itemListElement": [{"@type": "ListItem", "position": j + 1, "url": SITE + p["u"], "name": p["nome_completo"]} for j, p in enumerate(cp["produtos"])]}
    return pagina(c, f"{cp['titulo']} {M['nome']} | Catálogo {ANO} | Serrana Ferramentas", desc, cp["url"], corpo,
                  imagem=cp["produtos"][0]["fotos"][0]["f"], crumbs=crumbs, extra_ld=ld, classe="cx-c", marca=M)


def pagina_completo(c, M):
    caps = M["caps"]
    sub = f"{len(M['produtos'])} produtos em {len(caps)} capítulos · fotos, ficha técnica e modo de uso"
    corpo = (f'<div class="wrap cx-aviso"><p><b>Catálogo completo {e(M["nome"])}</b> em uma página, pronto para salvar em PDF ou imprimir. '
             f'<a href="{e(M["url"])}">Voltar ao catálogo</a></p></div>' + barra_html() + '<div class="wrap cx-wrap">'
             + capa_print(M, f"Catálogo {M['nome']}", sub, M["produtos"], [(cp["titulo"], len(cp["produtos"])) for cp in caps])
             + "".join(capitulo_html(cp, len(caps), solo=False) for cp in caps) + contra_capa() + "</div>")
    crumbs = [("Início", "/"), ("Catálogos", "/catalogo/"), (M["nome"], M["url"]), ("Completo", M["url"] + "completo/")]
    return pagina(c, f"Catálogo completo {M['nome']} {ANO} (PDF) | Serrana Ferramentas", f"Catálogo completo {M['nome']} para baixar em PDF.",
                  M["url"] + "completo/", corpo, imagem=M["produtos"][0]["fotos"][0]["f"], robots="noindex,follow", crumbs=crumbs, classe="cx-full", marca=M)


def pagina_hub(c, marcas):
    cards = []
    for M in marcas:
        logo = f'<img src="{e(M["logo"])}" alt="" class="lg" loading="lazy" decoding="async">' if M.get("logo") else f'<b class="lgt">{e(M["nome"])}</b>'
        caps_txt = ", ".join(cp["titulo"] for cp in M["caps"][:4]) + ("…" if len(M["caps"]) > 4 else "")
        cards.append(f'<a class="cx-mc" href="{e(M["url"])}" style="--mc:{M["cor"]};--mt:{M["cor_txt"]};--mk:{M["cor_k"]};--md:{M["cor_d"]}"><span class="bar"></span>{logo}'
                     f'{mosaico([cp["produtos"][0] for cp in M["caps"]] + M["produtos"], 3, "cx-cm")}'
                     f'<b>{"Catálogo " if M["nome"] != "Outras marcas" else ""}{e(M["nome"])}</b><small>{len(M["produtos"])} produtos · {len(M["caps"])} {"capítulo" if len(M["caps"]) == 1 else "capítulos"}</small><span class="ct">{e(caps_txt)}</span></a>')
    pop = []
    for M in marcas[:11]:
        for cp in M["caps"][:2]:
            if len(cp["produtos"]) >= 2 and not cp["compacto"]:
                pop.append(f'<a href="{e(cp["url"])}"><img src="{e(cp["produtos"][0]["img"])}" alt="" loading="lazy" decoding="async"><span><b>{e(cp["titulo"])}</b><small>{e(M["nome"])} · {len(cp["produtos"])} modelos</small></span></a>')
    total = sum(len(M["produtos"]) for M in marcas)
    corpo = (f'<header class="cx-hub"><div class="wrap"><div><span class="eyebrow">Catálogos digitais {ANO}</span><h1>Catálogo Serrana Ferramentas</h1>'
             f'<p class="lead">{total} produtos de {len(marcas) - 1}+ marcas, com fotos, ficha técnica, modo de uso, comparativos e ajuda para escolher. Busque, compare, salve e peça pelo WhatsApp.</p>'
             f'<div class="cx-hs" data-cxhub><label class="sr" for="cxq">Buscar no catálogo</label>{SVG["search"]}<input id="cxq" type="search" placeholder="O que você procura? Ex.: lavadora, furadeira, compressor" autocomplete="off" enterkeyhint="search">'
             f'<div class="cx-hr" hidden></div></div><div class="chips cx-hchips"><a href="/catalogo/stihl/lavadoras/">Lavadoras</a><a href="/catalogo/stihl/motosserras/">Motosserras</a><a href="/catalogo/stihl/rocadeiras/">Roçadeiras</a>'
             f'<a href="/catalogo/chiaperini/compressores/">Compressores</a><a href="/catalogo/eletroplas/#bombas">Bombas d\'água</a><a href="/catalogo/lynus/solda/">Solda</a><a href="/catalogo/makita/furadeiras/">Furadeiras</a></div></div>'
             f'<img src="/t/img/logo-serrana.webp" alt="" class="cx-hlogo" width="160" height="160"></div></header>'
             + garantias()
             + f'<section class="wrap cx-sum"><div class="cx-sh"><span class="eyebrow">Escolha a marca</span><h2>Catálogos por marca</h2></div><div class="cx-mcs">{"".join(cards)}</div></section>'
             + f'<section class="wrap cx-pop"><div class="cx-sh"><span class="eyebrow">Mais procurados</span><h2>Capítulos em destaque</h2></div><div class="cx-popg">{"".join(pop[:16])}</div></section>'
             + '<section class="wrap cx-como"><div class="cx-sh"><span class="eyebrow">Monte o seu</span><h2>Catálogo personalizado</h2></div><div class="cx-tips">'
               '<div><b>Salve o que gostou</b><p>Em qualquer produto, toque em “Salvar na seleção”.</p></div>'
               '<div><b>Gere o seu catálogo</b><p>Abra <a href="/catalogo/selecao/">Minha seleção</a>: os produtos escolhidos viram um catálogo com ficha completa.</p></div>'
               '<div><b>Envie ou imprima</b><p>Mande o link pelo WhatsApp ou baixe em PDF para o cliente, com o nome dele na capa.</p></div></div></section>'
             + cta_final(dict(url="/catalogo/"), "Serrana Ferramentas"))
    crumbs = [("Início", "/"), ("Catálogos", "/catalogo/")]
    desc = f"Catálogos digitais {ANO} da Serrana Ferramentas: STIHL, DeWalt, Makita, Chiaperini, Lynus, Trapp, Eletroplas e mais, com fotos, ficha técnica e modo de uso."
    return pagina(c, f"Catálogos digitais {ANO} | Serrana Ferramentas", desc, "/catalogo/", corpo, imagem="/x/fotos/stihl/6189.webp", crumbs=crumbs, classe="cx-h")


def pagina_selecao(c):
    corpo = ('<header class="cx-selhd"><div class="wrap"><span class="eyebrow">Catálogo personalizado</span><h1>Minha seleção</h1>'
             '<p class="lead">Os produtos que você salvou viram um catálogo com fotos, ficha técnica e modo de uso. Envie o link ou baixe em PDF.</p>'
             '<div class="cx-selctl"><label>Preparado para <input type="text" data-cxpara placeholder="Nome do cliente (opcional)" maxlength="60"></label>'
             '<div class="btns"><button type="button" class="btn dark sm" data-cxpdf>Baixar PDF</button><button type="button" class="btn ghost sm" data-cxsellink>' + SVG["share"] + '<span>Enviar link</span></button>'
             '<button type="button" class="btn ghost sm" data-cxseladd>' + SVG["list"] + '<span>Tudo para o orçamento</span></button><button type="button" class="btn light sm" data-cxselclr>Limpar</button></div></div></div></header>'
             '<div class="wrap cx-wrap" data-cxselpage><div class="cx-selvazio" hidden><p><b>Sua seleção está vazia.</b> Abra um catálogo e toque em “Salvar na seleção” nos produtos que quiser.</p><a class="btn dark" href="/catalogo/">Ver catálogos</a></div>'
             '<div class="cx-carreg"><p class="muted">Carregando os produtos…</p></div><section class="cx-lista" data-cxsellist></section></div>'
             + cta_final(dict(url="/catalogo/selecao/"), "personalizado"))
    crumbs = [("Início", "/"), ("Catálogos", "/catalogo/"), ("Minha seleção", "/catalogo/selecao/")]
    return pagina(c, "Minha seleção | Catálogo Serrana Ferramentas", "Monte um catálogo só com os produtos que você escolheu.",
                  "/catalogo/selecao/", corpo, robots="noindex,follow", crumbs=crumbs, classe="cx-s")


# ----------------------------------------------------------------------------------------------
def logos(marcas):
    cam = os.path.join(DADOS, "logos.json")
    cache = json.load(open(cam)) if os.path.exists(cam) else {}
    for M in marcas:
        if M["slug"] in cache:
            M["logo"] = cache[M["slug"]]
            continue
        url = f"/t/img/marcas/{M['slug']}.webp"
        ok = ""
        try:
            req = urllib.request.Request(SITE + url, method="HEAD", headers={"User-Agent": "SerranaCatalogo/1.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                if r.status == 200 and "image" in r.headers.get("content-type", ""):
                    ok = url
        except Exception:
            ok = ""
        cache[M["slug"]] = ok
        M["logo"] = ok
    json.dump(cache, open(cam, "w"), indent=1)


def indice(marcas):
    out = []
    for M in marcas:
        for cp in M["caps"]:
            for p in cp["produtos"]:
                out.append({"k": p["key"], "n": p["nome_completo"], "m": M["nome"], "c": cp["titulo"], "u": p["cat_url"],
                            "pg": cp["pag"], "a": p["ancora"], "pu": p["u"], "i": p["img"], "p": pr_short(p), "q": q_txt(p)})
    return out


def escrever(rel, conteudo):
    cam = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(cam), exist_ok=True)
    open(cam, "w", encoding="utf-8").write(conteudo)


def main():
    baixar = "--casca" in sys.argv
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    for f in ("c.css", "c.js"):
        shutil.copy(os.path.join(AQUI, f), os.path.join(OUT, f))
    c = {"casca": casca(baixar), "v_css": hash_arq(os.path.join(OUT, "c.css")), "v_js": hash_arq(os.path.join(OUT, "c.js"))}
    prods = carregar()
    marcas = montar_catalogo(prods)
    logos(marcas)
    paginas = ["/catalogo/", "/catalogo/selecao/"]
    escrever("index.html", pagina_hub(c, marcas))
    escrever("selecao/index.html", pagina_selecao(c))
    for M in marcas:
        escrever(f"{M['slug']}/index.html", pagina_marca(c, M))
        paginas.append(M["url"])
        if not M["unica"]:
            escrever(f"{M['slug']}/completo/index.html", pagina_completo(c, M))
            for cp in M["caps"]:
                escrever(f"{M['slug']}/{cp['slug']}/index.html", pagina_capitulo(c, M, cp))
                paginas.append(cp["url"])
    escrever("indice.json", json.dumps(indice(marcas), ensure_ascii=False, separators=(",", ":")))
    json.dump(paginas, open(os.path.join(DIST, "paginas.json"), "w"), indent=0)
    hoje = time.strftime("%Y-%m-%d")
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"<url><loc>{SITE}{u}</loc><lastmod>{hoje}</lastmod></url>" for u in paginas if u != "/catalogo/selecao/"]
    open(os.path.join(DIST, "catalogo", "sitemap.xml"), "w").write("\n".join(sm + ["</urlset>", ""]))
    tam = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
    print(f"{len(marcas)} catálogos, {sum(len(M['caps']) for M in marcas)} capítulos, {len(prods)} produtos, {len(paginas)} páginas indexáveis, {tam / 1e6:.1f} MB")
    for M in marcas:
        print(f"  {M['nome']:<16} {len(M['produtos']):>4} prod  {len(M['caps']):>3} cap  {'página única' if M['unica'] else 'por capítulo'}  logo={'sim' if M.get('logo') else 'não'}")


if __name__ == "__main__":
    main()
