// Abre cada HTML no Chromium, espera o paginador (window.__ok) e salva o PDF A4.
// Uso: node src/render.js trabalhos.json   ([{html, pdf}, ...])
const fs = require("fs");
const { chromium } = require("playwright");

(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1700 } });
  for (const j of jobs) {
    const t0 = Date.now();
    const page = await ctx.newPage();
    await page.emulateMedia({ media: "print" });
    await page.goto("file://" + j.html, { waitUntil: "load", timeout: 600000 });
    await page.waitForFunction("window.__ok === true", null, { timeout: 900000, polling: 500 });
    const info = await page.evaluate(() => ({ paginas: window.__paginas, avisos: window.__avisos, erro: window.__erro }));
    const opts = { path: j.pdf, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true };
    try { await page.pdf(opts); } catch (e) { delete opts.outline; delete opts.tagged; await page.pdf(opts); }
    console.log(JSON.stringify({ pdf: j.pdf, s: Math.round((Date.now() - t0) / 1000), ...info }));
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
