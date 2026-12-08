# -*- coding: utf-8 -*-
"""Organiza os produtos em capítulos (famílias) e define a ordem das marcas."""
import re, unicodedata

# Ordem pedida pela loja; as outras marcas entram depois, por quantidade de produtos.
ORDEM_MARCAS = ["STIHL", "DeWalt", "Makita", "Garthen", "Motomil", "Chiaperini", "Branco",
                "Lynus", "Vonder", "Trapp", "Eletroplas"]
MIN_PRODUTOS_MARCA = 5          # abaixo disso a marca entra em "Outras marcas"
LIMITE_PAGINA_UNICA = 16        # marcas até este tamanho ficam numa página só

# Cores de destaque por marca (fundo, texto sobre o fundo)
CORES = {
    "STIHL": ("#F37021", "#fff"),
    "DeWalt": ("#FEBD17", "#111"),
    "Makita": ("#008C95", "#fff"),
    "Garthen": ("#2E7D32", "#fff"),
    "Motomil": ("#C62828", "#fff"),
    "Chiaperini": ("#C8102E", "#fff"),
    "Branco": ("#0B4EA2", "#fff"),
    "Lynus": ("#1F2A37", "#fff"),
    "Vonder": ("#F28C00", "#111"),
    "Trapp": ("#D71920", "#fff"),
    "Eletroplas": ("#0061AF", "#fff"),
    "Aqua Tools": ("#0077B6", "#fff"),
    "Viqua": ("#00838F", "#fff"),
    "Tramontina": ("#00A0DF", "#fff"),
    "Halten": ("#B71C1C", "#fff"),
    "Agrojet": ("#2E7D32", "#fff"),
    "Bianchi": ("#263238", "#fff"),
    "Rain Bird": ("#00703C", "#fff"),
    "Krona": ("#0057A0", "#fff"),
    "Gedore": ("#00529B", "#fff"),
    "MTX": ("#E53935", "#fff"),
    "Robust": ("#37474F", "#fff"),
    "Foxlux": ("#F57C00", "#111"),
    "Stanley": ("#FFCC00", "#111"),
    "Irwin": ("#1565C0", "#fff"),
    "Tigre": ("#0060A9", "#fff"),
    "Starrett": ("#B71C1C", "#fff"),
}
COR_PADRAO = ("#16793C", "#fff")

# Capítulos da STIHL: (slug da URL, título, guia)
STIHL_CAPS = {
    "motosserras": ("Motosserras", "motosserras"),
    "rocadeiras": ("Roçadeiras", "rocadeiras"),
    "sopradores": ("Sopradores", "sopradores"),
    "lavadoras": ("Lavadoras de alta pressão", "lavadoras"),
    "cortadores-de-grama": ("Cortadores de grama", "cortadores"),
    "podadores-de-cerca-viva": ("Podadores de cerca viva", "podadores"),
    "pulverizadores": ("Pulverizadores", "pulverizadores"),
    "motopodas": ("Motopodas", "motopodas"),
    "motocultivadores": ("Motocultivadores", "motocultivadores"),
    "motobombas": ("Motobombas", "bombas"),
    "geradores": ("Geradores", "geradores"),
    "perfuradores": ("Perfuradores de solo", "perfuradores"),
    "aspiradores": ("Aspiradores", "aspiradores"),
    "ferramentas-a-bateria": ("Ferramentas a bateria", "bateria-stihl"),
    "baterias-e-carregadores": ("Baterias e carregadores", "bateria-stihl"),
    "acessorios-de-corte": ("Acessórios de corte", "acessorios-corte"),
    "acessorios-para-lavadora": ("Acessórios para lavadora", "acessorios-lavadora"),
    "oleos-e-mistura": ("Óleos e mistura", "oleos"),
    "protecao-individual": ("Proteção individual (EPI)", "epi"),
}
STIHL_ORDEM = list(STIHL_CAPS)
# capítulos mostrados de forma compacta (muitos itens parecidos)
COMPACTOS = {"acessorios-de-corte", "acessorios-para-lavadora", "oleos-e-mistura", "protecao-individual",
             "baterias-e-carregadores", "acessorios", "manuais", "lubrificacao", "epi", "hidraulica",
             "irrigacao", "jardinagem-manual", "outros"}

# Famílias para as demais marcas: (slug, título, guia, regra)
# A regra é testada no texto "categoria || nome || subtítulo" sem acentos; a primeira que bater vence.
FAMILIAS = [
    ("solda", "Solda", "solda", r"sold|inversor|eletrodo|arame de solda|mascara de solda|oculos de solda"),
    ("compressores", "Compressores de ar", "compressores", r"compressor"),
    ("pneumaticas", "Ferramentas pneumáticas", "pneumaticas", r"pneumat|calibrador|inflador|pressao digital para pneus|propulsora de graxa|tornador|^ar e engates|conexoes e engates de ar|registros e valvulas de ar"),
    ("pintura", "Pintura", "pintura", r"pistola de pintura|pistola pulverizadora|hvlp|^pistolas|pintura|pincel|trincha|tinta"),
    ("lavadoras", "Lavadoras de alta pressão", "lavadoras", r"^lavadora(?! de pecas)|aplicador de espuma"),
    ("bombas", "Bombas d'água e pressurizadores", "bombas", r"motobomba|bomba (submers|vibrat|centrif|perif)|^bomba submers|pressurizador|controlador automatico de pressao"),
    ("geradores", "Geradores", "geradores", r"gerador"),
    ("motores", "Motores estacionários", "motores", r"motor estacion"),
    ("calor", "Sopradores térmicos", "calor", r"soprador termico|pistola de calor"),
    ("baterias", "Baterias e carregadores", "acessorios", r"^(bateria|carregador)"),
    ("acessorios", "Acessórios: brocas, discos e bits", "acessorios", r"^(broca|conjunto de brocas|lamina|fresa|ponteiro|escova|kit de bits|kit de acessorios|adaptador para serra|disco|jogo de bits|bits|brocas|serras, arcos|lima rotativa|jogo de serra copo|serra copo|discos|lixas)"),
    ("irrigacao", "Irrigação, esguichos e mangueiras", "irrigacao", r"aspersor|esguicho|engate rapido|conector de latao|adaptador para torneira|adaptador macho|emenda para mangueira|temporizador|irrigador|pistola (multi|de 6)|mangueira|enrolador|microaspersor|gotejador|bocal|^valvulas|^controladores|^sensores|linha de 16|^conexao cotovelo|^aspersor"),
    ("jardim", "Cortadores, aparadores e podadores", "jardim", r"cortador de grama|aparador de grama|rocadeira|podador de galhos|trator cortador"),
    ("sopradores", "Sopradores", "sopradores", r"soprador"),
    ("rural", "Ensiladeiras e trituradores", "rural", r"ensiladeira|triturador|picador|carretinha"),
    ("pulverizadores", "Pulverizadores", "pulverizadores", r"pulverizador"),
    ("oficina", "Oficina, garagem e bancada", "oficina", r"suporte|furadeira de bancada|motoesmeril|morsa|macaco|banqueta|guincho|joelheira|lavadora de pecas|bolsa de ferramentas|betoneira|auxiliar de partida|assentador|misturador|tripe|escada|caixas de ferramentas|rodas e rodizios|carrinho|oficina|rodas, pneus|pneu"),
    ("furadeiras", "Furadeiras e parafusadeiras", "furadeiras", r"furadeira|parafusadeira|chave de impacto|kit a bateria"),
    ("marteletes", "Marteletes e rompedores", "marteletes", r"martelete|rompedor"),
    ("esmerilhadeiras", "Esmerilhadeiras, politrizes e retíficas", "esmerilhadeiras", r"esmerilhadeira|politriz|retifica"),
    ("serras", "Serras elétricas", "serras", r"serra (circular|marmore|tico|sabre|de esquadria|fita|de corte)|serra sabre|^serra"),
    ("lixadeiras", "Lixadeiras e plainas", "lixadeiras", r"lixadeira|plaina"),
    ("aspiradores", "Aspiradores", "aspiradores", r"aspirador"),
    ("medicao", "Medição e nível a laser", "medicao", r"medidor|nivel a laser|trena|medicao|prumo"),
    ("iluminacao", "Lanternas e iluminação", "iluminacao", r"lanterna|luz de trabalho|lampada|iluminacao"),
    ("jardinagem-manual", "Ferramentas de jardim e roça", "jardinagem-manual", r"tesour|podador de altura|serrote|enxad|vassoura|rastelo|ancinho|colhedor|afiador|cavadeira|foice|forcado|picareta|sacho|cabo extens|jardim|roca"),
    ("lubrificacao", "Lubrificação e manutenção", "lubrificacao", r"graxa|graxeira|engraxadeira|lubrific|desengrip|produto multiuso|desengraxante|quimicos"),
    ("epi", "Proteção individual (EPI)", "epi", r"oculos|luva|bota|protetor auditivo|protecao individual|mascara|protecao facial"),
    ("manuais", "Ferramentas manuais", "manuais", r"alicate|chave|soquete|catraca|jogo de ferramentas|kit de ferramentas|martelo|marreta|torques|saca filtro|talhadeira|jogo de soquetes|espatula|bits|ferramentas|faca|facao|faco|canivete|bainha|conjunto|corte|estilete"),
    ("hidraulica", "Hidráulica e conexões", "hidraulica", r"registro|tubo|conex|hidraulic|agua|niple|espigao|veda|cola|ar e engates|engates"),
    ("outros", "Outros produtos", "outros", r"."),
]
ORDEM_FAMILIAS = [f[0] for f in FAMILIAS]


def sem_acento(t):
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def slug(t):
    t = sem_acento(t)
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return t or "x"


def familia_de(cat, nome="", tagline=""):
    cat_s = sem_acento(cat)
    resto = sem_acento(nome) + " || " + sem_acento(tagline)
    genericas = r"^(outros produtos|outras ferramentas|outros)"
    # 1) pela categoria (mais confiável), 2) pelo nome e subtítulo, 3) "outros"
    if not re.search(genericas, cat_s):
        for fslug, titulo, guia, regra in FAMILIAS[:-1]:
            if re.search(regra, cat_s):
                return fslug, titulo, guia
    for fslug, titulo, guia, regra in FAMILIAS[:-1]:
        if regra.startswith("^"):
            continue
        if re.search(regra.replace("^", r"\b"), resto):
            return fslug, titulo, guia
    return "outros", "Outros produtos", "outros"


def fonte_energia(p):
    """bateria | gasolina | eletrica | pneumatica | manual"""
    t = sem_acento(" ".join([p.get("cat", ""), p.get("nome", ""), p.get("tagline", ""),
                              " ".join(a + " " + b for a, b in p.get("ficha", [])[:12])]))
    if (re.search(r"pneumat|pes3|pcm|vazao de ar|consumo de ar", t)
            and not re.search(r"compressor|lavadora|alta pressao", sem_acento(p.get("cat", "") + " " + p.get("nome", "")))):
        return "pneumatica"
    if re.search(r"a bateria|bateria li|20 ?v max|12 ?v max|18 ?v|36 ?v|\bak \d|\bap \d|sistema ak|sistema ap|bateria integrada|sem fio", t):
        return "bateria"
    if re.search(r"cilindrada|gasolina|2 tempos|4 tempos|combust|cm3|cm³|4-mix|motor a explos", t):
        return "gasolina"
    if re.search(r"\d+ ?w\b|127 ?v|220 ?v|tensao|voltagem|eletric|bivolt|cv\b", t):
        return "eletrica"
    return "manual"


ROTULO_ENERGIA = {"bateria": "Bateria", "gasolina": "Gasolina", "eletrica": "Na tomada",
                  "pneumatica": "Ar comprimido", "manual": "Manual"}
