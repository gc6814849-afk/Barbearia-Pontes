// node render.js FPS DUR WORKERS outdir
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const [FPS, DUR, W, OUT] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const N = Math.ceil(FPS * DUR);
async function worker(k) {
  const a = Math.floor(N * k / W), b = Math.floor(N * (k + 1) / W);
  const b_ = await chromium.launch(); const p = await b_.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on("pageerror", e => console.log("ERRO", k, String(e)));
  await p.goto("file://" + __dirname + "/web/index.html"); await p.evaluate(() => window.ready);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(FPS), `${OUT}/parte-${k}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now();
  for (let i = a; i < b; i++) {
    const t = i / FPS;
    await p.evaluate(([t, first]) => { render(t); if (first) render(t); }, [t, i === a]);
    const buf = await p.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
    if ((i - a) % 300 === 0) console.log(`w${k} ${i - a}/${b - a} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); await b_.close();
  console.log(`w${k} pronto ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
Promise.all([...Array(W).keys()].map(worker)).then(() => console.log("FIM"));
