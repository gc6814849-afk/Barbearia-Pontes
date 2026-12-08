/* Paginador dos catálogos em PDF.
   #src guarda páginas prontas (.pg) e fluxos (.flow). Cada fluxo vira quantas páginas A4 precisar:
   - bloco com .brk começa página nova; .kw fica junto do bloco seguinte;
   - bloco com data-items é dividido entre páginas (linhas de tabela, cartões, itens de lista);
   - fluxo com data-junto continua na página anterior, se houver espaço;
   - bloco com .opc só entra se couber na página atual (senão fica de fora).
   No fim numera as páginas, preenche [data-ref] e marca window.__ok. */
(async function () {
  var D = document;
  window.__avisos = [];
  try { await D.fonts.ready; } catch (e) {}
  await Promise.all([].slice.call(D.images).map(function (im) {
    return im.complete ? 0 : new Promise(function (r) { im.onload = im.onerror = r; });
  }));
  [].slice.call(D.querySelectorAll("[data-qr]")).forEach(function (q) { q.innerHTML = window.serranaQR.svg(q.getAttribute("data-qr")); });

  var src = D.getElementById("src"), out = D.getElementById("out"), tpl = D.getElementById("tpl");
  var body = null, pagina = null;

  function nova(fl) {
    var pg = tpl.content.firstElementChild.cloneNode(true);
    pg.querySelector(".hd .t").textContent = fl.getAttribute("data-hd") || "";
    var tab = fl.getAttribute("data-tab");
    if (tab) {
      var t = D.createElement("div"), n = +tab, tot = +fl.getAttribute("data-tabs"), h = Math.min(14, 240 / tot);
      t.className = "tab"; t.textContent = String(n).padStart(2, "0");
      t.style.top = (24 + (n - 1) * h) + "mm"; t.style.height = (h - 1) + "mm";
      pg.appendChild(t);
    }
    out.appendChild(pg); pagina = pg; body = pg.querySelector(".bd");
  }
  function cheio() { return body.scrollHeight > body.clientHeight + 1; }

  function dividir(b) {
    var sel = b.getAttribute("data-items");
    if (!sel) return null;
    var its = [].slice.call(b.querySelectorAll(sel));
    var min = +(b.getAttribute("data-min") || 3);
    if (its.length < min + 1) return null;
    var tirados = [];
    var k = its.length;
    while (cheio() && k > min) { k--; tirados.unshift([its[k], its[k].parentNode]); its[k].remove(); }
    if (cheio() || !tirados.length) {
      tirados.forEach(function (x) { x[1].appendChild(x[0]); });
      return null;
    }
    var c = b.cloneNode(true);
    c.removeAttribute("id");
    c.classList.add("cont"); c.classList.remove("brk");
    [].slice.call(c.querySelectorAll(sel)).forEach(function (x) { x.remove(); });
    [].slice.call(c.querySelectorAll("[id]")).forEach(function (x) { x.removeAttribute("id"); });
    var box = c.hasAttribute("data-box") ? c : c.querySelector("[data-box]");
    tirados.forEach(function (x) { box.appendChild(x[0]); });
    return c;
  }

  // Falta pouco para caber: aperta só os espaços dos blocos deste produto que estão na página (.ap); a letra não diminui.
  function apertar(b) {
    var k = b.getAttribute("data-p");
    if (!k) return false;
    var alvo = [].slice.call(body.children).filter(function (x) { return x.getAttribute("data-p") === k && !x.classList.contains("ap"); });
    if (!alvo.length) return false;
    alvo.forEach(function (x) { x.classList.add("ap"); });
    if (!cheio()) return true;
    alvo.forEach(function (x) { x.classList.remove("ap"); });
    return false;
  }

  function por(b, fl) {
    if (b.classList.contains("brk") && body.children.length) {
      var leva0 = [];
      while (body.lastElementChild && body.lastElementChild.classList.contains("kw")) leva0.unshift(body.lastElementChild), body.lastElementChild.remove();
      if (body.children.length) nova(fl);
      leva0.forEach(function (x) { body.appendChild(x); });
    }
    body.appendChild(b);
    if (!cheio() || apertar(b)) return;
    if (b.classList.contains("opc")) { b.remove(); return; }   // nota opcional: só entra se couber na página atual
    var resto = dividir(b);
    if (resto) { nova(fl); por(resto, fl); return; }
    var antes = [].slice.call(body.children).filter(function (x) { return x !== b && !x.classList.contains("kw"); }).length;
    if (!antes) {  // sozinho na página (só com títulos) e ainda não cabe: aperta e diminui a foto; se nem assim couber, fica e avisa
      if (b.classList.contains("p-top")) {
        b.classList.add("ap");
        if (cheio()) b.classList.add("ap2");
        if (!cheio()) return;
      }
      window.__avisos.push("Bloco maior que a página: " + (b.id || b.className) + " em " + (fl.getAttribute("data-hd") || ""));
      return;
    }
    b.remove();
    var leva = [b];
    while (body.lastElementChild && body.lastElementChild.classList.contains("kw")) { leva.unshift(body.lastElementChild); body.lastElementChild.remove(); }
    nova(fl);
    leva.forEach(function (x) { por(x, fl); });
  }

  // Produtos que passam um pouco de uma página: tenta a versão apertada (.ap); fica com ela só se couber numa página.
  function altura(nodes) {
    var pg = tpl.content.firstElementChild.cloneNode(true);
    out.appendChild(pg);
    var bd = pg.querySelector(".bd"), lim = bd.clientHeight;
    nodes.forEach(function (n) { bd.appendChild(n.cloneNode(true)); });
    var h = bd.scrollHeight;
    pg.remove();
    return h <= lim + 1 ? 1 : h / lim;   // 1 = cabe (mesma tolerância do paginador)
  }
  [].slice.call(src.querySelectorAll(".flow")).forEach(function (fl) {
    var grupos = {}, ordem = [];
    [].slice.call(fl.children).forEach(function (b) {
      var k = b.getAttribute("data-p");
      if (!k) return;
      if (!grupos[k]) { grupos[k] = []; ordem.push(k); }
      grupos[k].push(b);
    });
    function cabe(g) {
      var r = altura(g);
      if (r === 1) return true;
      if (r > 1.6) return false;
      g.forEach(function (n) { n.classList.add("ap"); });
      if (altura(g) === 1) return true;
      g.forEach(function (n) { n.classList.remove("ap"); });
      return false;
    }
    ordem.forEach(function (k) {
      var g = grupos[k];
      var i = g.findIndex(function (n) { return n.classList.contains("p-top"); });
      var intro = g.slice(0, i), prod = g.slice(i);
      if (cabe(g) || !intro.length) return;
      // introdução + produto não cabem numa página: a introdução se solta e o produto tenta caber sozinho
      intro[intro.length - 1].classList.remove("kw");
      cabe(prod);
    });
  });

  [].slice.call(src.children).forEach(function (n) {
    if (n.classList.contains("pg")) { out.appendChild(n); body = null; return; }
    if (!n.classList.contains("flow")) return;
    if (!(n.hasAttribute("data-junto") && body && body.children.length)) nova(n);
    [].slice.call(n.children).forEach(function (b) { por(b, n); });
  });

  var pgs = [].slice.call(out.children);
  pgs.forEach(function (pg, i) { var n = pg.querySelector(".ft .n"); if (n) n.textContent = i + 1; });
  [].slice.call(D.querySelectorAll("[data-ref]")).forEach(function (r) {
    var alvo = D.getElementById(r.getAttribute("data-ref"));
    var pg = alvo && alvo.closest(".pg");
    r.textContent = pg ? pgs.indexOf(pg) + 1 : "";
    if (!pg) window.__avisos.push("Referência sem alvo: " + r.getAttribute("data-ref"));
  });
  pgs.forEach(function (pg, i) {
    if (pg.querySelector(".bd") && !pg.classList.contains("fix") && !pg.querySelector(".bd").children.length) window.__avisos.push("Página vazia: " + (i + 1));
  });
  window.__paginas = pgs.length;
  window.__ok = true;
})().catch(function (e) { window.__erro = String(e && e.stack || e); window.__ok = true; });
