/* Catálogo digital Serrana — interações (sem dependências) */
(function () {
"use strict";
var D = document, H = D.documentElement, W = window;
var $ = function (s, r) { return (r || D).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); };
var norm = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9,.\/ ]+/g, " ").replace(/\s+/g, " ").trim(); };
var brl = function (v) { return "R$ " + Number(v).toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
var store = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
var SITE = "https://serranaferramentasns.netlify.app";
var params = new URLSearchParams(location.search);

/* ---------- aviso rápido ---------- */
var toastEl, toastT;
function toast(msg) {
  if (!toastEl) { toastEl = D.createElement("div"); toastEl.className = "cx-toast"; toastEl.setAttribute("role", "status"); D.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add("on"); clearTimeout(toastT);
  toastT = setTimeout(function () { toastEl.classList.remove("on"); }, 2600);
}

/* ---------- janela (vídeo, foto, PDF) ---------- */
function modal(cls, html, onClose) {
  var m = D.createElement("div");
  m.className = "cx-modal " + cls; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
  m.innerHTML = '<div class="bg"></div><div class="pn">' + html + '<button type="button" class="iconbtn x" aria-label="Fechar"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>';
  var antes = D.activeElement;
  function fechar() { m.remove(); D.removeEventListener("keydown", tecla); H.style.overflow = ""; if (onClose) onClose(); if (antes && antes.focus) antes.focus(); }
  function tecla(e) { if (e.key === "Escape") fechar(); }
  $(".bg", m).addEventListener("click", fechar); $(".x", m).addEventListener("click", fechar);
  D.addEventListener("keydown", tecla); D.body.appendChild(m); H.style.overflow = "hidden";
  setTimeout(function () { $(".x", m).focus(); }, 30);
  m._fechar = fechar; return m;
}

/* ---------- abas ---------- */
function initTabs(root) {
  $$(".cx-tabs", root).forEach(function (tl) {
    if (tl._ok) return; tl._ok = 1;
    var tabs = $$("[role=tab]", tl);
    function ativa(t, foco) {
      tabs.forEach(function (x) {
        var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
        var p = D.getElementById(x.getAttribute("aria-controls")); if (p) p.hidden = !on;
      });
      if (foco) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { ativa(t); });
      t.addEventListener("keydown", function (e) {
        var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
        if (j === null) return; e.preventDefault(); ativa(tabs[(j + tabs.length) % tabs.length], true);
      });
    });
  });
}

/* ---------- galeria ---------- */
function initGal(root) {
  $$(".cx-gal", root).forEach(function (g) {
    if (g._ok) return; g._ok = 1;
    var tr = $(".cx-track", g), figs = $$("figure", tr), ths = $$(".cx-th button", g), cnt = $(".cx-cnt", g), atual = 0;
    function marca(i) {
      atual = i; if (cnt) cnt.textContent = (i + 1) + " / " + figs.length;
      ths.forEach(function (b, j) { b.classList.toggle("on", j === i); });
      var b = ths[i]; if (b && b.parentNode.scrollWidth > b.parentNode.clientWidth) b.parentNode.scrollTo({left: b.offsetLeft - 40, behavior: "smooth"});
    }
    function vai(i) { i = (i + figs.length) % figs.length; tr.scrollTo({left: tr.clientWidth * i, behavior: "smooth"}); marca(i); }
    var tm; tr.addEventListener("scroll", function () { clearTimeout(tm); tm = setTimeout(function () { var i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); if (i !== atual) marca(i); }, 60); }, {passive: true});
    ths.forEach(function (b, i) { b.addEventListener("click", function () { vai(i); }); });
    var l = $(".cx-nv.l", g), r = $(".cx-nv.r", g);
    if (l) l.addEventListener("click", function () { vai(atual - 1); });
    if (r) r.addEventListener("click", function () { vai(atual + 1); });
    tr.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); vai(atual + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); vai(atual - 1); } });
    function zoom() { lightbox(figs.map(function (f) { var im = $("img", f); return {src: im.getAttribute("data-z") || im.src, alt: im.alt}; }), atual); }
    figs.forEach(function (f) { f.addEventListener("click", zoom); });
    var z = $(".cx-zoom", g); if (z) z.addEventListener("click", zoom);
  });
}
function lightbox(fotos, i) {
  var m = modal("lb", '<img alt=""><button type="button" class="nv l" aria-label="Foto anterior"><svg class="i" aria-hidden="true"><use href="#i-chev-l"/></svg></button><button type="button" class="nv r" aria-label="Próxima foto"><svg class="i" aria-hidden="true"><use href="#i-chev-r"/></svg></button><span class="cnt"></span>');
  var img = $("img", m), cnt = $(".cnt", m);
  function mostra(j) { i = (j + fotos.length) % fotos.length; img.src = fotos[i].src; img.alt = fotos[i].alt || ""; cnt.textContent = (i + 1) + " / " + fotos.length; }
  $(".nv.l", m).addEventListener("click", function () { mostra(i - 1); });
  $(".nv.r", m).addEventListener("click", function () { mostra(i + 1); });
  if (fotos.length < 2) { $(".nv.l", m).hidden = true; $(".nv.r", m).hidden = true; }
  m.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") mostra(i + 1); if (e.key === "ArrowLeft") mostra(i - 1); });
  var x0 = null; img.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, {passive: true});
  img.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) mostra(i + (dx < 0 ? 1 : -1)); x0 = null; });
  mostra(i);
}

/* ---------- vídeo ---------- */
D.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-cxyt]"); if (!b) return;
  var id = String(b.getAttribute("data-cxyt") || "").replace(/[^\w-]/g, ""); if (!id) return;
  modal("vid", '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" title="' + esc(b.getAttribute("data-t") || "Vídeo") + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>');
  try { if (W.serranaTrack) W.serranaTrack("video_catalogo", {produto: b.getAttribute("data-t") || ""}); } catch (x) {}
});

/* ---------- compartilhar produto ---------- */
D.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-cxshare]"); if (!b) return;
  var art = b.closest(".cx-p"), pg = (art && art.getAttribute("data-pg")) || location.pathname;
  var url = location.origin + pg + "#" + b.getAttribute("data-cxshare");
  var d = {title: b.getAttribute("data-t") + " | Serrana Ferramentas", text: "Olha este produto no catálogo da Serrana Ferramentas:", url: url};
  if (navigator.share) navigator.share(d).catch(function () {});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("Link copiado. Cole no WhatsApp para enviar."); });
  else W.open("https://wa.me/?text=" + encodeURIComponent(d.text + " " + url), "_blank", "noopener");
});

/* ---------- versões (127 V / 220 V etc.) ---------- */
function initVer(root) {
  $$("select[data-cxver]", root).forEach(function (s) {
    if (s._ok) return; s._ok = 1;
    var box = s.closest("[data-buy]"), add = $("[data-add]", box);
    function aplica() {
      var o = s.options[s.selectedIndex]; if (!o) return;
      if (o.dataset.pr) $(".pr", box).innerHTML = o.dataset.pr;
      var cd = $(".cod b", box); if (cd && o.dataset.cod) cd.textContent = o.dataset.cod + " · " + (o.dataset.lab || "");
      if (add) { try { var j = JSON.parse(add.getAttribute("data-add")); if (!j._n0) j._n0 = j.n; j.n = j._n0 + " — " + (o.dataset.lab || o.text); j.c = o.dataset.cod || j.c; if (o.dataset.pv) j.pv = +o.dataset.pv; j.v = s.value; var k = JSON.parse(JSON.stringify(j)); add.setAttribute("data-add", JSON.stringify(k)); } catch (x) {} }
      var wa = $("[data-wa]", box); if (wa && o.dataset.cod) { wa.setAttribute("data-wa", wa.getAttribute("data-wa").replace(/cód\. [\w.-]+/, "cód. " + o.dataset.cod).replace(/(\)), cód/, "$1, versão " + (o.dataset.lab || "") + ", cód")); wa._wa = 0; if (W.serranaBind) W.serranaBind(box); }
    }
    s.addEventListener("change", aplica);
  });
}

/* ---------- ordenar comparativo ---------- */
D.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest(".cx-ct [data-sort]"); if (!b) return;
  var tb = b.closest("table").tBodies[0], col = +b.getAttribute("data-sort"), dir = b.getAttribute("data-dir") === "desc" ? "asc" : "desc";
  $$("[data-sort]", b.closest("thead")).forEach(function (x) { x.removeAttribute("data-dir"); });
  b.setAttribute("data-dir", dir);
  var linhas = $$("tr", tb);
  linhas.sort(function (a, c) {
    var x = a.cells[col], y = c.cells[col];
    var vx = x && x.getAttribute("data-v"), vy = y && y.getAttribute("data-v");
    var nx = vx === "" || vx == null ? null : +vx, ny = vy === "" || vy == null ? null : +vy;
    if (nx === null && ny === null) return 0; if (nx === null) return 1; if (ny === null) return -1;
    return dir === "asc" ? nx - ny : ny - nx;
  });
  linhas.forEach(function (r) { tb.appendChild(r); });
});

/* ---------- seleção (catálogo personalizado) ---------- */
var SK = "srn_catsel";
function sel() { return store.get(SK, []); }
function selSave(l) { store.set(SK, l); selDraw(); }
var pill;
function selDraw() {
  var l = sel();
  $$("[data-cxsel]").forEach(function (b) {
    var on = l.indexOf(b.getAttribute("data-cxsel")) > -1;
    b.setAttribute("aria-pressed", on); var h = $(".h", b), t = $(".l", b);
    if (h) h.textContent = on ? "♥" : "♡"; if (t) t.textContent = on ? "Salvo na seleção" : "Salvar na seleção";
  });
  if (D.querySelector("[data-cxselpage]")) return;
  if (!pill && l.length) { pill = D.createElement("a"); pill.className = "cx-selpill"; pill.href = "/catalogo/selecao/"; D.body.appendChild(pill); }
  if (pill) { pill.innerHTML = '<span>♥ Minha seleção</span><b>' + l.length + '</b>'; pill.classList.toggle("on", l.length > 0); }
}
D.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-cxsel]"); if (!b) return;
  var k = b.getAttribute("data-cxsel"), l = sel(), i = l.indexOf(k);
  if (i > -1) { l.splice(i, 1); toast("Removido da sua seleção."); } else { l.push(k); toast("Salvo! Veja em “Minha seleção” e gere o seu catálogo."); }
  selSave(l);
});

/* ---------- busca dentro do catálogo ---------- */
function initBusca() {
  var inp = $("[data-cxbusca]"); if (!inp) return;
  var wrap = $(".cx-wrap"), res = $(".cx-res"), arts = $$(".cx-p", wrap), caps = $$(".cx-cap", wrap), t;
  function filtra() {
    var q = norm(inp.value), ws = q ? q.split(" ") : [], n = 0;
    arts.forEach(function (a) { var ok = !ws.length || ws.every(function (w) { return (a.getAttribute("data-q") || "").indexOf(w) > -1; }); a.hidden = !ok; if (ok) n++; });
    caps.forEach(function (c) { var vis = $$(".cx-p", c).some(function (a) { return !a.hidden; }); c.hidden = ws.length > 0 && !vis; var v = $(".cx-vazio", c); if (v) v.hidden = !ws.length || vis || caps.length > 1; });
    if (wrap) wrap.classList.toggle("cx-filt", ws.length > 0);
    if (res) res.textContent = ws.length ? n + (n === 1 ? " produto" : " produtos") : arts.length + " produtos";
    if (ws.length && caps.length > 1 && !n) { var v0 = $(".cx-vazio", caps[0]); caps[0].hidden = false; if (v0) v0.hidden = false; }
  }
  inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(filtra, 120); });
  inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var a = arts.filter(function (x) { return !x.hidden; })[0]; if (a) a.scrollIntoView({behavior: "smooth", block: "start"}); } });
  if (params.get("q")) { inp.value = params.get("q"); }
  filtra();
}

/* ---------- revista / grade ---------- */
function initView() {
  var bs = $$("[data-cxview]"), wrap = $(".cx-wrap"); if (!bs.length || !wrap) return;
  function aplica(v) { wrap.classList.toggle("cx-g", v === "grid"); bs.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-cxview") === v); }); }
  bs.forEach(function (b) { b.addEventListener("click", function () { var v = b.getAttribute("data-cxview"); aplica(v); store.set("srn_catview", v); }); });
  aplica(store.get("srn_catview", "mag"));
}

/* ---------- seletor "qual é a ideal?" ---------- */
var SIN = {carro: "veiculo carro moto automovel", moto: "moto veiculo", calcada: "calcada piso quintal area externa", piso: "piso calcada garagem",
  lenha: "lenha tora corte madeira", poda: "poda galho arvore", mato: "mato capim rocada terreno", grama: "grama gramado jardim",
  parede: "parede alvenaria concreto", concreto: "concreto alvenaria parede", madeira: "madeira marcenaria", metal: "metal ferro aco serralheria",
  sitio: "sitio fazenda chacara roca", fazenda: "fazenda sitio roca", casa: "casa domestico quintal jardim", obra: "obra construcao reforma",
  profissional: "profissional pesado diario", agua: "agua poco cisterna caixa", pintura: "pintura tinta", pneu: "pneu calibrar borracharia"};
function initSel(root) {
  $$("[data-cxsel-box]", root).forEach(function (box) {
    if (box._ok) return; box._ok = 1;
    var dados = []; try { dados = JSON.parse($(".cx-seld", box).textContent); } catch (e) { return; }
    var st = {nv: 0, pw: "", max: 0, txt: ""}, out = $(".cx-selr", box), rng = $("input[type=range][data-q=max]", box), outR = rng && rng.parentNode.querySelector("output");
    $$(".cx-ops", box).forEach(function (g) {
      var q = g.getAttribute("data-q");
      $$("button", g).forEach(function (b) {
        b.addEventListener("click", function () {
          var v = b.getAttribute("data-v"), ja = b.getAttribute("aria-pressed") === "true";
          $$("button", g).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
          if (q === "nv" && ja) { st.nv = 0; } else { b.setAttribute("aria-pressed", "true"); st[q] = q === "nv" ? +v : v; }
          calc();
        });
      });
    });
    if (rng) rng.addEventListener("input", function () { st.max = +rng.value >= +rng.max ? 0 : +rng.value; outR.textContent = st.max ? "até " + brl(st.max).replace(",00", "") : "Qualquer valor"; calc(); });
    var tx = $("input[data-q=txt]", box), tt;
    if (tx) tx.addEventListener("input", function () { clearTimeout(tt); tt = setTimeout(function () { st.txt = tx.value; calc(); }, 160); });
    function palavras(t) { var ws = norm(t).split(" ").filter(function (w) { return w.length > 2 && ["para", "com", "uma", "que", "nos", "das", "dos", "meu", "minha"].indexOf(w) < 0; }); var mais = []; ws.forEach(function (w) { Object.keys(SIN).forEach(function (k) { if (w.indexOf(k) === 0 || k.indexOf(w) === 0) mais = mais.concat(SIN[k].split(" ")); }); }); return {ws: ws, ext: mais}; }
    function calc() {
      if (!st.nv && !st.pw && !st.max && !st.txt) { out.innerHTML = '<p class="muted">Escolha uma opção e veja aqui os modelos indicados.</p>'; return; }
      var P = palavras(st.txt), lista = dados.map(function (p) {
        var s = 0, pq = [];
        if (st.nv) { var d = Math.abs(p.nv - st.nv); s += 3 - d * 1.7; if (!d) pq.push(["", "Feita para uso leve, em casa", "Boa para uso frequente", "Aguenta uso pesado e profissional"][st.nv]); }
        if (st.pw) { if (p.pw === st.pw) { s += 2.5; pq.push({bateria: "Funciona a bateria, sem fio", gasolina: "Motor a combustão, vai a qualquer lugar", eletrica: "Liga direto na tomada", pneumatica: "Funciona com ar comprimido", manual: "Não precisa de energia"}[p.pw]); } else s -= 6; }
        if (st.max && p.v) { if (p.v <= st.max) { s += 1.5; pq.push("Cabe no seu orçamento"); } else s -= 4 + (p.v - st.max) / st.max * 4; }
        if (P.ws.length) { var hit = 0; P.ws.forEach(function (w) { if (p.q.indexOf(w) > -1) hit += 1.4; }); P.ext.forEach(function (w) { if (p.q.indexOf(w) > -1) hit += .5; }); s += Math.min(hit, 4); if (hit >= 1.4 && p.ind) pq.push("Indicada para: " + p.ind); }
        if (st.nv === 1 && p.v) s -= p.v / 1e5; if (st.nv === 3 && p.v) s += p.v / 1e5;
        return {p: p, s: s, pq: pq};
      }).sort(function (a, b) { return b.s - a.s; });
      var top = lista.filter(function (x) { return x.s > -3; }).slice(0, 3);
      if (!top.length) { out.innerHTML = '<p><b>Nenhum modelo bate com tudo.</b> Tente aumentar o valor ou chame o vendedor no WhatsApp.</p>'; return; }
      out.innerHTML = top.map(function (x, i) {
        var p = x.p;
        return '<div class="cx-rec' + (i ? "" : " top") + '"><img src="' + esc(p.i) + '" alt=""><div><span class="tg">' + (i ? "Também combina" : "Melhor escolha") + '</span><b>' + esc(p.n) + '</b>' +
          '<ul>' + x.pq.slice(0, 3).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + (x.pq.length ? "" : "<li>" + esc(p.tg) + "</li>") + '</ul>' +
          '<div class="btns"><a class="btn dark xs" href="#' + esc(p.a) + '">Ver detalhes</a>' + (p.v ? '<span class="small"><b>' + brl(p.v) + '</b> à vista</span>' : '') + '</div></div></div>';
      }).join("");
    }
  });
}

/* ---------- calculadoras ---------- */
function initCalc(root) {
  $$("[data-cxmix]", root).forEach(function (b) {
    var r = $("input", b), o = $(".cx-rng output", b), res = $(".cx-calco b", b);
    function f() { var l = +r.value; o.textContent = String(l).replace(".", ",") + (l === 1 ? " litro" : " litros"); res.textContent = Math.round(l * 20).toLocaleString("pt-BR") + " ml"; }
    r.addEventListener("input", f); f();
  });
  $$("[data-cxger]", root).forEach(function (b) {
    var ger = []; try { ger = JSON.parse($(".cx-gerd", b).textContent); } catch (e) {}
    var res = $(".cx-calco", b);
    function f() {
      var run = 0, pico = 0;
      $$("input[type=checkbox]", b).forEach(function (c) { if (c.checked) { var w = +c.dataset.w; run += w; pico = Math.max(pico, w * (+c.dataset.f || 1) - w); } });
      if (!run) { res.innerHTML = "<b>0 W</b><span>marque os aparelhos</span>"; return; }
      var prec = Math.round((run + pico) * 1.15 / 100) * 100;
      var ok = ger.filter(function (g) { return g.w >= prec; }).sort(function (a, c) { return a.w - c.w; })[0];
      res.innerHTML = "<b>" + prec.toLocaleString("pt-BR") + " W</b><span>potência recomendada (" + run.toLocaleString("pt-BR") + " W ligados + partida dos motores + folga)</span>" +
        (ok ? '<p style="margin:8px 0 0">Sugestão: <a href="#' + esc(ok.a) + '">' + esc(ok.n) + "</a></p>" : (ger.length ? '<p style="margin:8px 0 0">Acima dos modelos deste catálogo. Fale com o vendedor.</p>' : ""));
    }
    b.addEventListener("change", f); f();
  });
}

/* ---------- preços e nomes ajustados no painel da loja (mesmo cache do site) ---------- */
function prHTML(x, base) {
  var av = +x.av || (+x.parc ? Math.round(+x.parc * 95) / 100 : base.av), nx = base.nx || 10;
  var parc = +x.parc || (+x.av ? Math.round(+x.av / 0.95 * 100) / 100 : base.parc);
  return (x.selo ? '<span class="ajselo">' + esc(x.selo) + '</span>' : '') + (+x.de && +x.de > av ? '<s class="ajde">de ' + brl(+x.de) + '</s>' : '') +
    (av ? '<span class="av">' + brl(av) + ' <small>à vista</small></span>' + (parc ? '<span class="px">ou ' + nx + 'x de ' + brl(parc / nx) + ' sem juros</span>' : '') : '<span class="ask">Preço pelo WhatsApp</span>');
}
var ajV = null;
function aplicaAj() {
  var AJ = store.get("srn_aj", null); if (!AJ || !AJ.p || AJ.v === ajV) return; ajV = AJ.v;
  $$(".cx-p[data-u]").forEach(function (a) {
    var x = AJ.p[a.getAttribute("data-u")]; if (!x) return;
    if (x.off) { a.classList.add("aj-off"); return; }
    if (x.n) { var h = $(".cx-name", a); if (h) h.textContent = x.n; }
    if (x.f) { var t = $(".cx-tag", a); if (t) t.textContent = x.f; }
    var pr = $(".cx-buy .pr", a);
    if (pr && (x.parc || x.av || x.de || x.selo) && !$("select[data-cxver]", a)) {
      var av0 = +(a.getAttribute("data-av") || 0), m = (pr.textContent || "").match(/(\d+)x de R\$\s*([\d.,]+)/), nx = m ? +m[1] : 10;
      pr.innerHTML = prHTML(x, {av: av0, parc: av0 ? Math.round(av0 / .95 * 100) / 100 : 0, nx: nx});
      var ad = $("[data-add]", a); if (ad) { try { var j = JSON.parse(ad.getAttribute("data-add")); var v = +x.av || (+x.parc ? Math.round(+x.parc * 95) / 100 : 0); if (v) j.pv = v; if (x.n) j.nm = x.n; ad.setAttribute("data-add", JSON.stringify(j)); } catch (e) {} }
    }
  });
}

/* ---------- QR code (gerador próprio: modo byte, correção M, versões 1 a 10) ---------- */
var QR = (function () {
  var EXP = [], LOG = [];
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function rs(data, n) {
    var g = [1];
    for (var i = 0; i < n; i++) { var ng = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; }
    var r = new Array(n).fill(0);
    data.forEach(function (b) { var f = b ^ r[0]; r.shift(); r.push(0); for (var k = 0; k < n; k++) r[k] ^= mul(g[k + 1], f); });
    return r;
  }
  // [ec por bloco, [qtd blocos, dados por bloco]...] — nível M
  var BL = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  var AL = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  function cap(v) { var b = BL[v], t = 0; for (var i = 1; i < b.length; i++) t += b[i][0] * b[i][1]; return t; }
  function bits(n, d) { var t = n << 10; while (dig(t) - dig(0x537) >= 0) t ^= 0x537 << (dig(t) - dig(0x537)); return ((n << 10) | t) ^ 0x5412; }
  function vbits(v) { var t = v << 12; while (dig(t) - dig(0x1f25) >= 0) t ^= 0x1f25 << (dig(t) - dig(0x1f25)); return (v << 12) | t; }
  function dig(x) { var n = 0; while (x) { n++; x >>>= 1; } return n; }
  function maskF(m, i, j) { switch (m) { case 0: return (i + j) % 2 === 0; case 1: return i % 2 === 0; case 2: return j % 3 === 0; case 3: return (i + j) % 3 === 0; case 4: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0; case 5: return (i * j) % 2 + (i * j) % 3 === 0; case 6: return ((i * j) % 2 + (i * j) % 3) % 2 === 0; default: return ((i * j) % 3 + (i + j) % 2) % 2 === 0; } }
  function make(text) {
    var bytes = Array.from(new TextEncoder().encode(text)), v = 1;
    while (v <= 10 && (4 + (v < 10 ? 8 : 16) + bytes.length * 8) > cap(v) * 8) v++;
    if (v > 10) return null;
    var bb = [], put = function (val, len) { for (var i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var tot = cap(v) * 8; for (var i = 0; i < 4 && bb.length < tot; i++) bb.push(0); while (bb.length % 8) bb.push(0);
    var data = []; for (i = 0; i < bb.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bb[i + j]; data.push(x); }
    for (var p = 0; data.length < cap(v); p++) data.push(p % 2 ? 0x11 : 0xEC);
    var B = BL[v], ecn = B[0], blocks = [], ecs = [], off = 0;
    for (i = 1; i < B.length; i++) for (j = 0; j < B[i][0]; j++) { var d = data.slice(off, off + B[i][1]); off += B[i][1]; blocks.push(d); ecs.push(rs(d, ecn)); }
    var fin = [], mx = Math.max.apply(null, blocks.map(function (b) { return b.length; }));
    for (i = 0; i < mx; i++) blocks.forEach(function (b) { if (i < b.length) fin.push(b[i]); });
    for (i = 0; i < ecn; i++) ecs.forEach(function (e) { fin.push(e[i]); });
    var N = v * 4 + 17, best = null, bestP = Infinity;
    for (var m = 0; m < 8; m++) { var M = build(v, N, fin, m), pen = penalty(M, N); if (pen < bestP) { bestP = pen; best = M; } }
    return {n: N, m: best};
  }
  function build(v, N, fin, mask) {
    var M = []; for (var r = 0; r < N; r++) M.push(new Array(N).fill(null));
    function finder(r0, c0) { for (var r = -1; r <= 7; r++) for (var c = -1; c <= 7; c++) { var rr = r0 + r, cc = c0 + c; if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue; M[rr][cc] = (r >= 0 && r <= 6 && (c === 0 || c === 6)) || (c >= 0 && c <= 6 && (r === 0 || r === 6)) || (r >= 2 && r <= 4 && c >= 2 && c <= 4); } }
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    var al = AL[v]; al.forEach(function (r0) { al.forEach(function (c0) { if (M[r0][c0] !== null) return; for (var r = -2; r <= 2; r++) for (var c = -2; c <= 2; c++) M[r0 + r][c0 + c] = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0); }); });
    for (var i = 8; i < N - 8; i++) { if (M[i][6] === null) M[i][6] = i % 2 === 0; if (M[6][i] === null) M[6][i] = i % 2 === 0; }
    var fb = bits((0 << 3) | mask);
    for (i = 0; i < 15; i++) {
      var on = ((fb >> i) & 1) === 1;
      if (i < 6) M[i][8] = on; else if (i < 8) M[i + 1][8] = on; else M[N - 15 + i][8] = on;
      if (i < 8) M[8][N - i - 1] = on; else if (i < 9) M[8][15 - i - 1 + 1] = on; else M[8][15 - i - 1] = on;
    }
    M[N - 8][8] = true;
    if (v >= 7) { var vb = vbits(v); for (i = 0; i < 18; i++) { var o = ((vb >> i) & 1) === 1; M[Math.floor(i / 3)][i % 3 + N - 11] = o; M[i % 3 + N - 11][Math.floor(i / 3)] = o; } }
    var inc = -1, row = N - 1, bi = 7, by = 0;
    for (var col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (var c = 0; c < 2; c++) {
          if (M[row][col - c] === null) {
            var dark = by < fin.length ? ((fin[by] >>> bi) & 1) === 1 : false;
            if (maskF(mask, row, col - c)) dark = !dark;
            M[row][col - c] = dark; bi--; if (bi === -1) { by++; bi = 7; }
          }
        }
        row += inc; if (row < 0 || row >= N) { row -= inc; inc = -inc; break; }
      }
    }
    return M;
  }
  function penalty(M, N) {
    var p = 0, r, c, k, dark = 0;
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (M[r][c]) dark++;
      if (r < N - 1 && c < N - 1) { var s = M[r][c]; if (s === M[r + 1][c] && s === M[r][c + 1] && s === M[r + 1][c + 1]) p += 3; }
    }
    for (var dir = 0; dir < 2; dir++) for (r = 0; r < N; r++) {
      var run = 1;
      for (c = 1; c < N; c++) { var a = dir ? M[c][r] : M[r][c], b = dir ? M[c - 1][r] : M[r][c - 1]; if (a === b) { run++; if (c === N - 1 && run >= 5) p += 3 + run - 5; } else { if (run >= 5) p += 3 + run - 5; run = 1; } }
      for (c = 0; c < N - 10; c++) {
        var seq = []; for (k = 0; k < 11; k++) seq.push(dir ? M[c + k][r] : M[r][c + k]);
        var s1 = seq.join(), A = [true, false, true, true, true, false, true, false, false, false, false].join(), Bq = [false, false, false, false, true, false, true, true, true, false, true].join();
        if (s1 === A || s1 === Bq) p += 40;
      }
    }
    p += Math.floor(Math.abs(dark * 100 / (N * N) - 50) / 5) * 10;
    return p;
  }
  function svg(text) {
    var q = make(text); if (!q) return "";
    var d = "", Q = 4;
    for (var r = 0; r < q.n; r++) for (var c = 0; c < q.n; c++) if (q.m[r][c]) d += "M" + (c + Q) + " " + (r + Q) + "h1v1h-1z";
    var s = q.n + Q * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + s + " " + s + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#0E1013"/></svg>';
  }
  return {svg: svg};
})();
W.serranaQR = QR;
function qrs() { $$("[data-qr]").forEach(function (q) { if (q._ok) return; q._ok = 1; q.innerHTML = QR.svg(q.getAttribute("data-qr")); }); }

/* ---------- PDF / impressão ---------- */
function pdfOpcoes() {
  var temPreco = !!$(".cx-p .pr .av"), temUso = !!$(".cx-guia");
  var m = modal("pdf", '<h3 style="margin:0 0 4px">Baixar em PDF</h3><p class="muted small" style="margin:0">Na janela que vai abrir, escolha <b>Salvar como PDF</b> (ou a sua impressora).</p>' +
    '<div class="cx-pdfo">' + (temPreco ? '<label><input type="checkbox" data-o="np"> <span><b>Esconder os preços</b><br><small class="muted">Bom para catálogo que vai circular por mais tempo.</small></span></label>' : '') +
    (temUso ? '<label><input type="checkbox" data-o="nu"> <span><b>Sem o modo de uso</b><br><small class="muted">PDF mais curto, só com os produtos.</small></span></label>' : '') + '</div>' +
    '<button type="button" class="btn dark full" data-go>Gerar PDF</button>');
  $("[data-go]", m).addEventListener("click", function () {
    H.classList.toggle("cx-np", !!($("[data-o=np]", m) || {}).checked);
    H.classList.toggle("cx-nu", !!($("[data-o=nu]", m) || {}).checked);
    m._fechar(); imprimir();
  });
}
function imprimir() {
  qrs();
  $$(".cx-track").forEach(function (t) { t.scrollLeft = 0; var im = $("figure img", t); if (im) { im.loading = "eager"; } });
  $$(".cx-p img, .cx-pcov img, .cx-ct img").forEach(function (im) { im.loading = "eager"; });
  try { if (W.serranaTrack) W.serranaTrack("catalogo_pdf", {pagina: location.pathname}); } catch (x) {}
  setTimeout(function () { W.print(); }, 700);
}
D.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-cxpdf]"); if (!b) return; e.preventDefault(); pdfOpcoes(); });
W.addEventListener("beforeprint", qrs);

/* ---------- busca geral (página /catalogo/) ---------- */
var IDX = null;
function indice() { if (IDX) return Promise.resolve(IDX); return fetch("/catalogo/indice.json").then(function (r) { return r.json(); }).then(function (j) { IDX = j; return j; }); }
function initHub() {
  var box = $("[data-cxhub]"); if (!box) return;
  var inp = $("input", box), out = $(".cx-hr", box), t;
  function busca() {
    var q = norm(inp.value); if (q.length < 2) { out.hidden = true; return; }
    indice().then(function (ix) {
      var ws = q.split(" "), r = ix.filter(function (p) { return ws.every(function (w) { return p.q.indexOf(w) > -1; }); });
      r.sort(function (a, b) { return (norm(b.n).indexOf(ws[0]) > -1) - (norm(a.n).indexOf(ws[0]) > -1); });
      out.innerHTML = r.length ? r.slice(0, 14).map(function (p) { return '<a href="' + esc(p.u) + '"><img src="' + esc(p.i) + '" alt=""><span><b>' + esc(p.n) + '</b><small>' + esc(p.m + " · " + p.c) + '</small></span><span class="p">' + esc(p.p) + '</span></a>'; }).join("") + (r.length > 14 ? '<p class="none">+ ' + (r.length - 14) + ' resultados. Seja mais específico ou <a href="/buscar/?q=' + encodeURIComponent(inp.value) + '">busque no site</a>.</p>' : "")
        : '<p class="none">Nada encontrado no catálogo. <a href="/buscar/?q=' + encodeURIComponent(inp.value) + '">Buscar no site</a> ou pergunte no WhatsApp.</p>';
      out.hidden = false;
    });
  }
  inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(busca, 140); });
  inp.addEventListener("focus", function () { if (inp.value) busca(); });
  D.addEventListener("click", function (e) { if (!box.contains(e.target)) out.hidden = true; });
  inp.addEventListener("keydown", function (e) { if (e.key === "Escape") out.hidden = true; if (e.key === "Enter") { var a = $("a", out); if (a) { e.preventDefault(); location.href = a.href; } } });
}

/* ---------- página "Minha seleção" ---------- */
function initSelPage() {
  var pg = $("[data-cxselpage]"); if (!pg) return;
  var lista = $("[data-cxsellist]", pg), vazio = $(".cx-selvazio", pg), car = $(".cx-carreg", pg), para = $("[data-cxpara]");
  var deLink = (params.get("p") || "").split(",").filter(Boolean), keys = deLink.length ? deLink : sel();
  if (deLink.length) { var l0 = sel(); deLink.forEach(function (k) { if (l0.indexOf(k) < 0) l0.push(k); }); store.set(SK, l0); }
  if (para) { para.value = params.get("para") || store.get("srn_catpara", ""); para.addEventListener("input", function () { store.set("srn_catpara", para.value); capa(); }); }
  function capa() {
    var c = $(".cx-pcov", pg); if (!c) return;
    var s = $(".pc-para", c), v = para ? para.value.trim() : "";
    if (s) { s.hidden = !v; s.textContent = v ? "Preparado para " + v : ""; }
  }
  if (!keys.length) { car.hidden = true; vazio.hidden = false; return; }
  indice().then(function (ix) {
    var mapa = {}; ix.forEach(function (p) { mapa[p.k] = p; });
    var itens = keys.map(function (k) { return mapa[k]; }).filter(Boolean);
    var pags = {}; itens.forEach(function (p) { (pags[p.pg] = pags[p.pg] || []).push(p); });
    return Promise.all(Object.keys(pags).map(function (u) { return fetch(u).then(function (r) { return r.text(); }).then(function (h) { return [u, new DOMParser().parseFromString(h, "text/html")]; }); }))
      .then(function (docs) {
        var dd = {}; docs.forEach(function (x) { dd[x[0]] = x[1]; });
        var capaFeita = false;
        itens.forEach(function (p, i) {
          var doc = dd[p.pg]; if (!doc) return;
          if (!capaFeita) { var cv = doc.querySelector(".cx-pcov"); if (cv) { cv = D.importNode(cv, true); var h1 = cv.querySelector("h1"); if (h1) h1.textContent = "Catálogo personalizado"; var pp = cv.querySelector(".m p"); if (pp) pp.textContent = itens.length + (itens.length === 1 ? " produto selecionado" : " produtos selecionados") + " · fotos, ficha técnica e modo de uso"; var ol = cv.querySelector(".cx-pci"); if (ol) ol.innerHTML = itens.map(function (x, j) { return "<li><span>" + esc(x.n) + "</span><b>" + (j + 1) + "</b></li>"; }).join(""); var ml = cv.querySelector(".ml"); if (ml) ml.remove(); pg.insertBefore(cv, lista); capaFeita = true; } }
          var a = doc.getElementById(p.a); if (!a) return;
          a = D.importNode(a, true);
          a.setAttribute("data-pg", p.pg);
          $$("[id]", a).forEach(function (x) { x.id = "s" + i + "-" + x.id; });
          $$("[aria-controls]", a).forEach(function (x) { x.setAttribute("aria-controls", "s" + i + "-" + x.getAttribute("aria-controls")); });
          $$("[aria-labelledby]", a).forEach(function (x) { x.setAttribute("aria-labelledby", "s" + i + "-" + x.getAttribute("aria-labelledby")); });
          $$(".cmpchk", a).forEach(function (x) { x.remove(); });
          var n = $(".cx-num", a); if (n) n.textContent = String(i + 1).padStart(2, "0") + " / " + String(itens.length).padStart(2, "0");
          var lk = $$("a[href^='#'], a[href*='#uso-']", a); lk.forEach(function (x) { var h = x.getAttribute("href"); if (h.charAt(0) === "#") x.setAttribute("href", p.pg + h); });
          a.id = p.a;
          lista.appendChild(a);
        });
        var back = docs.length && docs[0][1].querySelector(".cx-pback"); if (back) pg.appendChild(D.importNode(back, true));
        car.hidden = true; capa();
        if (W.serranaBind) W.serranaBind(lista);
        initTabs(lista); initGal(lista); initVer(lista); selDraw(); aplicaAj();
        if (params.get("pdf")) pdfOpcoes();
      });
  }).catch(function () { car.innerHTML = '<p>Não foi possível carregar agora. Tente de novo em instantes.</p>'; });
  function link() { var u = location.origin + "/catalogo/selecao/?p=" + sel().join(",") + (para && para.value.trim() ? "&para=" + encodeURIComponent(para.value.trim()) : ""); return u; }
  var bl = $("[data-cxsellink]"); if (bl) bl.addEventListener("click", function () { var u = link(), t = "Separei estes produtos para você no catálogo da Serrana Ferramentas:"; if (navigator.share) navigator.share({title: "Catálogo personalizado", text: t, url: u}).catch(function () {}); else W.open("https://wa.me/?text=" + encodeURIComponent(t + " " + u), "_blank", "noopener"); });
  var ba = $("[data-cxseladd]"); if (ba) ba.addEventListener("click", function () {
    if (!W.serranaOrc) return; var l = W.serranaOrc.list(), n = 0;
    $$("[data-add]", lista).forEach(function (b) { try { var d = JSON.parse(b.getAttribute("data-add")); delete d.b; delete d.nm; delete d._n0; if (l.some(function (x) { return x.u === d.u && (x.v || "") === (d.v || ""); })) return; d.q = 1; l.push(d); n++; } catch (e) {} });
    W.serranaOrc.save(l); W.serranaOrc.refresh(); toast(n ? n + " produto(s) foram para o orçamento." : "Esses produtos já estão no orçamento.");
  });
  var bc = $("[data-cxselclr]"); if (bc) bc.addEventListener("click", function () { if (!confirm("Limpar a sua seleção?")) return; store.set(SK, []); location.href = "/catalogo/selecao/"; });
}

/* ---------- destaque ao chegar por link ---------- */
function destaca() {
  var id = decodeURIComponent((location.hash || "").slice(1)); if (!id) return;
  var a = D.getElementById(id); if (!a || !a.classList.contains("cx-p")) return;
  a.classList.add("cx-hl"); setTimeout(function () { a.classList.remove("cx-hl"); }, 2400);
}

/* ---------- início ---------- */
initTabs(D); initGal(D); initVer(D); initSel(D); initCalc(D); initBusca(); initView(); initHub(); initSelPage(); selDraw(); aplicaAj(); destaca();
W.addEventListener("hashchange", destaca);
var tries = 0, iv = setInterval(function () { aplicaAj(); if (++tries > 10) clearInterval(iv); }, 1000);
if (params.get("pdf") && !$("[data-cxselpage]")) setTimeout(pdfOpcoes, 600);
})();
