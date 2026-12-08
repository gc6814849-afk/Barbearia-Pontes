// usage: node quadro.js out.png t1 t2 ...   (single frames for review)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto("file://" + __dirname + "/web/index.html"); await p.evaluate(() => window.ready);
  const out = process.argv[2];
  for (const ts of process.argv.slice(3)) {
    const t = +ts; await p.evaluate(t => { render(t); render(t); }, t);
    await p.screenshot({ path: out.replace("%", ts), type: "jpeg", quality: 85 });
  }
  if (errs.length) console.log("ERROS:", errs.join("\n"));
  await b.close();
})();
