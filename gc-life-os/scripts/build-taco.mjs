// Converte o CSV da TACO (4ª ed., NEPA/UNICAMP) em JSON compacto para o app.
// Uso: node scripts/build-taco.mjs <taco_composicao.csv> public/data/taco.json
import fs from 'node:fs';
const [, , src, dest] = process.argv;
const text = fs.readFileSync(src, 'utf8');
function parseCSV(t) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const [head, ...rows] = parseCSV(text);
const col = (n) => head.indexOf(n);
// "Tr" (traços) vem como 1e-05 -> 0; célula vazia -> null (sem dado na TACO)
const num = (v, d) => { if (v === '' || v == null) return null; const n = Number(v); if (!isFinite(n)) return null; if (n > 0 && n < 0.001) return 0; const f = 10 ** d; return Math.round(n * f) / f; };
const out = rows.filter(r => r.length > 5).map(r => [
  Number(r[col('numero_alimento')]), r[col('descricao')], r[col('categoria')],
  num(r[col('energia_kcal')], 0), num(r[col('proteina_g')], 1), num(r[col('lipideos_g')], 1),
  num(r[col('carboidrato_g')], 1), num(r[col('fibra_g')], 1), num(r[col('sodio_mg')], 0),
]);
fs.mkdirSync(new URL('.', 'file://' + process.cwd() + '/' + dest).pathname, { recursive: true });
fs.writeFileSync(dest, JSON.stringify({ fonte: 'TACO 4ª ed. ampliada e revisada, NEPA/UNICAMP, 2011. Valores por 100 g de parte comestível.', campos: ['id','nome','categoria','kcal','proteina_g','lipideos_g','carboidrato_g','fibra_g','sodio_mg'], alimentos: out }));
console.log('alimentos:', out.length);
