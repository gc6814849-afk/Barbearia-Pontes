# Catálogo digital Serrana Ferramentas

Catálogo de todos os produtos do site (927 produtos, 28 marcas), na ordem STIHL, DeWalt,
Makita, Garthen, Motomil, Chiaperini, Branco, Lynus, Vonder, Trapp, Eletroplas e demais marcas.

O que fica pronto em `dist/catalogo/`:

- `/catalogo/`: busca geral, catálogos por marca e capítulos em destaque.
- `/catalogo/<marca>/`: capa da marca, sumário, vídeos e capítulos.
- `/catalogo/<marca>/<capitulo>/`: comparativo ordenável, "qual modelo é o ideal" (seletor),
  página de cada produto com galeria, ficha técnica (127 V e 220 V lado a lado), o que vem na caixa,
  modo de uso, segurança, cuidados, acessórios, vídeo, WhatsApp e orçamento.
- `/catalogo/<marca>/completo/`: a marca inteira numa página, para baixar em PDF.
- `/catalogo/selecao/`: catálogo personalizado (produtos salvos, nome do cliente na capa, link e PDF).
- `/catalogo/sitemap.xml`: as 155 páginas do catálogo, para o Google.

## Como publicar

O site é gerado pelo Hugo e publicado pelo Netlify CLI. Copie a pasta `dist/catalogo`
para dentro de `static/` do projeto (fica `static/catalogo/...`) e publique como sempre.
Nada do site atual é alterado: o catálogo só acrescenta a pasta `/catalogo/`.

Para o catálogo aparecer no menu do site, inclua um link para `/catalogo/` no menu principal
e no rodapé (as páginas do catálogo já trazem esse link).

## Como atualizar

    python3 src/coletar.py   # lê de novo os produtos do site no ar
    python3 src/build.py     # gera dist/catalogo

Guias de uso por tipo de máquina: `src/guias.py`. Marcas, cores e capítulos: `src/familias.py`.
