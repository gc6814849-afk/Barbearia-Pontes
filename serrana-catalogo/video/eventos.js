const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto("file://" + __dirname + "/web/index.html"); await p.evaluate(() => window.ready);
  const ev = await p.evaluate(() => {
    const E = new Map(); const rec = (k, tt) => E.set(k + ":" + tt.toFixed(3), { k, t: +tt.toFixed(3) });
    const T = window.tap, S = window.swipe, P = window.pinch, F = window.flash;
    window.tap = (st, t, tt, ...r) => { rec("tap", tt); return T(st, t, tt, ...r); };
    window.swipe = (st, t, ta, tb, ...r) => { rec("swipe", ta); return S(st, t, ta, tb, ...r); };
    window.pinch = (st, t, ta, tb, ...r) => { rec("pinch", ta); return P(st, t, ta, tb, ...r); };
    window.flash = (st, t, tt) => { rec("jump", tt); return F(st, t, tt); };
    const n = Math.ceil(TL[TL.length - 1].t1) * 30; for (let i = 0; i < n; i++) stateAt(i / 30);
    return [...E.values()].sort((a, b) => a.t - b.t);
  });
  require("fs").writeFileSync(__dirname + "/eventos.json", JSON.stringify(ev));
  console.log(ev.length, JSON.stringify(ev.map(e => e.k[0] + e.t.toFixed(1))));
  await b.close();
})();
