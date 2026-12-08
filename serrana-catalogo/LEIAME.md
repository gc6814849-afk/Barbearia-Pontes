# Catálogos Serrana Ferramentas

Catálogos em PDF (A4) de todos os produtos do site, independentes do site (nada é publicado nele).
Telefone e WhatsApp em todos: (37) 99102-3117. Saem sem preço: no lugar do valor vai
"Consulte o preço" (para sair com os preços do site, use `--com-preco`).
Letras grandes e fotos grandes, pensando em quem lê com mais dificuldade: texto de 10 a 12 pontos,
foto principal de cerca de 12 cm e acessórios em cartões de 2 por linha.

## O que é gerado

`pdf/STIHL/` (uma pasta só para a STIHL):

- `00-Catalogo-STIHL-Serrana-Ferramentas-Completo.pdf`: capa, sumário, "qual máquina para qual
  trabalho", um capítulo por tipo de máquina e índice. Fotos oficiais do Media Center STIHL e do
  site stihl.com.br, sem cortes nem textos por cima (uso permitido a revendedores, conforme os termos
  do Media Center; crédito na contracapa).
- `01-STIHL-Motosserras.pdf` … `19-STIHL-Protecao-individual-EPI.pdf`: cada tipo de máquina separado.

`pdf/Marcas/`: um PDF por marca, na ordem DeWalt, Makita, Garthen, Motomil, Chiaperini, Branco,
Lynus, Vonder, Trapp, Eletroplas e as demais. As marcas com poucos produtos ficam juntas em
`Outras-marcas.pdf`, cada uma no seu capítulo.

Cada produto traz fotos, ficha técnica (127 V e 220 V lado a lado quando há as duas),
o que vem na caixa, modo de uso, cuidados, segurança, QR code para a página do produto (e para o
vídeo, quando há), e link de WhatsApp. Cada capítulo tem comparativo dos modelos, "como escolher" e guia rápido.

## Como gerar

    python3 -I src/pdf.py                     # todos
    python3 -I src/pdf.py --com-preco         # todos, com o preço de cada produto
    python3 -I src/pdf.py --so stihl          # só a pasta STIHL
    python3 -I src/pdf.py --so DeWalt         # uma marca ("outras" = Outras marcas)
    python3 -I src/pdf.py --teste lavadoras   # um capítulo STIHL, para conferir o visual

Precisa de Python 3 com Pillow, Node com Playwright (Chromium) e destas pastas (fora do git):

- `cache/stihl/<id>.jpg`: fotos oficiais STIHL (os mesmos ids das fotos do site);
- `cache/logos/*.png`: logos das marcas e da Serrana.

As fotos das outras marcas são baixadas do site e guardadas em `cache/web/`.

Arquivos: `src/pdf.py` monta as páginas, `src/pdf.css` é o visual, `src/pdf.js` faz a paginação
no navegador, `src/render.js` imprime os PDFs e `src/qr.js` desenha os QR codes.
Guias de uso por tipo de máquina: `src/guias.py`. Marcas, cores e capítulos: `src/familias.py`.

## Vídeo "Como usar os catálogos"

    video/gerar.sh   # gera video/Como-usar-os-catalogos-Serrana-Ferramentas.mp4

Vídeo vertical (1080x1920, cerca de 4 minutos) para mandar aos clientes: um celular mostra o
catálogo STIHL de verdade (páginas tiradas do PDF) e ensina a abrir o arquivo, passar as páginas,
aumentar, usar o sumário e os links, pedir pelo WhatsApp, os QR codes, o modo de uso e o índice.
Narração com voz Piper pt_BR "faber" (licença CC0), legendas grandes e trilha calma feita no próprio
script. O texto falado e as legendas ficam em `video/roteiro.json`; as cenas, em `video/web/index.html`.
Rode depois de gerar os PDFs. A voz (pasta `video/vozes`) fica fora do git: veja o começo de `gerar.sh`.

## Dados dos produtos

    python3 src/coletar.py   # lê de novo os produtos do site no ar (dados/produtos.json)

`src/build.py` gera também uma versão em páginas web (`dist/catalogo/`), que não é publicada.
