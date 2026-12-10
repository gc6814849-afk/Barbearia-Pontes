import { useEffect, useMemo, useState } from 'react';
import { Plus, Droplet, Trash2, ChevronLeft, ChevronRight, Search, ShoppingCart, Utensils, Scale } from 'lucide-react';
import { patch, put, putMany, setDoc, useAll, useDoc, type Rec } from '../db/db';
import type { Profile, Settings } from '../types';
import { addD, ageOn, fmtFull, fmtLong, fmtShort, lastNDays, today } from '../lib/dates';
import { num, sum } from '../lib/format';
import { ACTIVITY, GOALS, bmiLabel, calcTargets, portion, validateInput, type NutritionInput } from '../calc/nutrition';
import { loadTaco, searchFoods, searchOpenFoodFacts, tacoCitation, MEALS, type FoodItem, type MealId } from '../lib/foods';
import { Bar, Check, Chips, confirmRemove, Empty, Field, Item, PageHead, RecordSheet, Section, Seg, Sheet, Stat, toast, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries, LineSeries } from '../ui/charts';

type Tab = 'hoje' | 'peso' | 'calculadora' | 'cardapios' | 'compras' | 'alimentos';
const MACROS = [
  { k: 'kcal', label: 'Calorias', unit: 'kcal', target: 'kcal' },
  { k: 'protein', label: 'Proteínas', unit: 'g', target: 'protein' },
  { k: 'carbs', label: 'Carboidratos', unit: 'g', target: 'carbs' },
  { k: 'fat', label: 'Gorduras', unit: 'g', target: 'fat' },
  { k: 'fiber', label: 'Fibras', unit: 'g', target: 'fiber' },
] as const;
const totals = (items: Rec[]) => ({ kcal: sum(items.map((m) => m.kcal || 0)), protein: sum(items.map((m) => m.protein || 0)), carbs: sum(items.map((m) => m.carbs || 0)), fat: sum(items.map((m) => m.fat || 0)), fiber: sum(items.map((m) => m.fiber || 0)) });

export default function Health() {
  const [tab, setTab] = useState<Tab>('hoje');
  return (
    <div className="page">
      <PageHead title="Saúde e dieta" back />
      <div className="seg" style={{ width: '100%' }}>
        {([['hoje', 'Diário'], ['peso', 'Peso'], ['calculadora', 'Calculadora'], ['cardapios', 'Cardápios'], ['compras', 'Compras'], ['alimentos', 'Alimentos']] as [Tab, string][]).map(([id, l]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      {tab === 'hoje' && <Today />}
      {tab === 'peso' && <Weight />}
      {tab === 'calculadora' && <Calculator onSaved={() => setTab('hoje')} />}
      {tab === 'cardapios' && <Menus />}
      {tab === 'compras' && <Shopping />}
      {tab === 'alimentos' && <CustomFoods />}
    </div>
  );
}

function Today() {
  const [date, setDate] = useState(today());
  const meals = useAll('meals') || [];
  const water = useAll('water') || [];
  const plan = useDoc('nutritionPlan');
  const settings = useDoc<Settings>('settings');
  const [picker, setPicker] = useState<MealId | null>(null);
  const day = meals.filter((m) => m.date === date);
  const tot = totals(day);
  const waterMl = sum(water.filter((w) => w.date === date).map((w) => w.ml));
  const waterGoal = settings?.waterGoalMl || plan?.waterMl || 0;
  const addWater = (ml: number) => put('water', { date, ml }).then(() => toast(`+${ml} ml`));
  const last7 = lastNDays(7, date).map((d) => ({ dia: fmtShort(d), kcal: Math.round(sum(meals.filter((m) => m.date === d).map((m) => m.kcal || 0))) }));
  return (
    <>
      <div className="row-between section">
        <button className="icon-btn solid" aria-label="Dia anterior" onClick={() => setDate(addD(date, -1))}><ChevronLeft size={20} /></button>
        <span className="strong cap">{date === today() ? 'Hoje' : fmtLong(date)}</span>
        <button className="icon-btn solid" aria-label="Próximo dia" disabled={date >= today()} onClick={() => setDate(addD(date, 1))}><ChevronRight size={20} /></button>
      </div>
      <div className="cols section">
        <div className="card stack">
          {!plan && <div className="notice accent small">Ainda sem metas. Use a Calculadora para definir calorias e macros a partir dos seus dados.</div>}
          {MACROS.map((m) => {
            const target = plan?.[m.target] as number | undefined;
            const v = tot[m.k];
            return (
              <div key={m.k}>
                <div className="row-between small"><span>{m.label}</span><span className="tnum"><b>{num(v, m.k === 'kcal' ? 0 : 1)}</b>{target ? <span className="muted"> / {num(target)} {m.unit}</span> : <span className="muted"> {m.unit}</span>}</span></div>
                {target ? <Bar value={v / target} tone={v > target * 1.1 && m.k === 'kcal' ? 'warn' : undefined} /> : null}
              </div>
            );
          })}
        </div>
        <div className="card stack">
          <div className="row-between"><span className="row strong" style={{ gap: 6 }}><Droplet size={18} color="var(--c2)" />Água</span><span className="tnum"><b>{num(waterMl)}</b><span className="muted"> {waterGoal ? `/ ${num(waterGoal)} ` : ''}ml</span></span></div>
          {waterGoal ? <Bar value={waterMl / waterGoal} /> : <p className="xs muted">Defina a meta em Perfil → Metas ou pela calculadora.</p>}
          <div className="grid-3">{[200, 300, 500].map((ml) => <button key={ml} className="btn btn-sm" onClick={() => addWater(ml)}>+{ml} ml</button>)}</div>
          {waterMl > 0 && <button className="btn btn-ghost btn-sm" onClick={async () => { const w = water.filter((x) => x.date === date).sort((a, b) => b.createdAt - a.createdAt)[0]; if (w) await confirmRemove('water', w, 'o último registro de água'); }}>Desfazer último</button>}
        </div>
      </div>
      {MEALS.map((ml) => {
        const items = day.filter((m) => m.meal === ml.id);
        const t = totals(items);
        return (
          <Section key={ml.id} title={ml.label} action={<button className="link" onClick={() => setPicker(ml.id)}>Adicionar</button>}>
            {items.length ? (
              <div className="group">
                {items.map((m) => <Item key={m.id} title={m.foodName} sub={`${num(m.grams)} g · P ${num(m.protein, 1)} · C ${num(m.carbs, 1)} · G ${num(m.fat, 1)}${m.source ? ' · ' + m.source : ''}`} value={m.kcal == null ? 'sem dado' : `${num(m.kcal)} kcal`} onClick={async () => { await confirmRemove('meals', m, 'este alimento'); }} />)}
                <Item title={<span className="small muted">Total</span>} value={<span className="small">{num(t.kcal)} kcal · P {num(t.protein, 1)} g</span>} />
              </div>
            ) : <button className="card" style={{ width: '100%', textAlign: 'left', color: 'var(--muted)', cursor: 'pointer' }} onClick={() => setPicker(ml.id)}>+ Registrar {ml.label.toLowerCase()}</button>}
          </Section>
        );
      })}
      <Section title="Calorias nos últimos 7 dias">
        <div className="card"><BarSeries data={last7} x="dia" series={[{ key: 'kcal', name: 'kcal' }]} refY={plan?.kcal} refLabel={plan?.kcal ? 'meta' : undefined} height={180} /></div>
      </Section>
      <FoodPicker open={!!picker} onClose={() => setPicker(null)} onPick={async (f, grams) => {
        const p = portion(f, grams);
        await put('meals', { date, meal: picker, foodKey: f.key, foodName: f.name, source: f.source, grams, ...p });
        toast(`${f.name.split(',')[0]} adicionado`);
      }} />
    </>
  );
}

export function FoodPicker({ open, onClose, onPick, keepOpen }: { open: boolean; onClose: () => void; onPick: (f: FoodItem, grams: number) => void | Promise<void>; keepOpen?: boolean }) {
  const custom = useAll('foods') || [];
  const [all, setAll] = useState<FoodItem[]>([]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState('100');
  const [off, setOff] = useState<FoodItem[] | null>(null);
  const [offErr, setOffErr] = useState('');
  useEffect(() => { if (open) { loadTaco().then(setAll).catch(() => setAll([])); setQ(''); setSel(null); setOff(null); setOffErr(''); } }, [open]);
  const mine: FoodItem[] = custom.map((c) => ({ key: 'custom:' + c.id, name: c.name, source: 'Meus alimentos', kcal: c.kcal ?? null, protein: c.protein ?? null, fat: c.fat ?? null, carbs: c.carbs ?? null, fiber: c.fiber ?? null, portionName: c.portionName, portionGrams: c.portionGrams }));
  const results = useMemo(() => (q.trim().length < 2 ? mine.slice(0, 12) : [...searchFoods(mine, q, 15), ...searchFoods(all, q, 40)]), [q, all, custom.length]);
  const choose = (f: FoodItem) => { setSel(f); setGrams(String(f.portionGrams || 100)); };
  const p = sel ? portion(sel, Number(grams) || 0) : null;
  return (
    <Sheet open={open} onClose={onClose} title={sel ? 'Quantidade' : 'Adicionar alimento'}>
      {!sel ? (
        <div className="stack">
          <div className="row"><Search size={18} color="var(--muted)" /><input className="input grow" autoFocus placeholder="Buscar: arroz, frango, banana…" value={q} onChange={(e) => { setQ(e.target.value); setOff(null); }} /></div>
          {results.length > 0 && <div className="group">{results.map((f) => <Item key={f.key} title={f.name} sub={`${f.source}${f.category ? ' · ' + f.category : ''}`} value={f.kcal == null ? 'sem dado' : `${num(f.kcal)} kcal/100g`} onClick={() => choose(f)} />)}</div>}
          {q.trim().length >= 2 && !results.length && <p className="small muted">Nada na TACO nem nos seus alimentos.</p>}
          {q.trim().length >= 2 && (
            <>
              <button className="btn btn-block" onClick={async () => { setOffErr(''); try { setOff(await searchOpenFoodFacts(q)); } catch (e: any) { setOffErr(e.message || 'Sem conexão'); } }}>Buscar produto industrializado (Open Food Facts)</button>
              {offErr && <div className="notice neg small">{offErr}</div>}
              {off && (off.length ? <div className="group">{off.map((f) => <Item key={f.key} title={f.name} sub="Open Food Facts · valores do rótulo" value={`${num(f.kcal)} kcal/100g`} onClick={() => choose(f)} />)}</div> : <p className="small muted">Nenhum produto encontrado.</p>)}
            </>
          )}
          <p className="xs muted">Fonte dos alimentos in natura: {tacoCitation()} Não achou? Cadastre em Saúde → Alimentos.</p>
        </div>
      ) : (
        <div className="form">
          <div><div className="strong">{sel.name}</div><div className="small muted">{sel.source} · por 100 g: {num(sel.kcal)} kcal, P {num(sel.protein, 1)} g, C {num(sel.carbs, 1)} g, G {num(sel.fat, 1)} g</div></div>
          <Field label="Quantidade (g)" hint={sel.portionName ? `Porção: ${sel.portionName}` : undefined}><input className="input tnum" type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} autoFocus /></Field>
          <div className="chips">{[50, 100, 150, 200, 250].map((g) => <button key={g} className="chip" aria-pressed={Number(grams) === g} onClick={() => setGrams(String(g))}>{g} g</button>)}</div>
          {p && <div className="card-flat kv"><span>Calorias</span><span>{p.kcal == null ? 'sem dado' : `${num(p.kcal)} kcal`}</span><span>Proteínas</span><span>{num(p.protein, 1)} g</span><span>Carboidratos</span><span>{num(p.carbs, 1)} g</span><span>Gorduras</span><span>{num(p.fat, 1)} g</span><span>Fibras</span><span>{p.fiber == null ? 'sem dado' : `${num(p.fiber, 1)} g`}</span></div>}
          <div className="grid-2">
            <button className="btn" onClick={() => setSel(null)}>Voltar</button>
            <button className="btn btn-primary" disabled={!Number(grams)} onClick={async () => { await onPick(sel, Number(grams)); if (keepOpen) setSel(null); else onClose(); }}>Adicionar</button>
          </div>
          {sel.source === 'Open Food Facts' && <button className="btn btn-ghost btn-sm" onClick={async () => { await put('foods', { name: sel.name, kcal: sel.kcal, protein: sel.protein, fat: sel.fat, carbs: sel.carbs, fiber: sel.fiber, portionGrams: sel.portionGrams, portionName: sel.portionName, source: 'Open Food Facts' }); toast('Salvo em Meus alimentos'); }}>Salvar em Meus alimentos</button>}
        </div>
      )}
    </Sheet>
  );
}

function Weight() {
  const weights = useAll('weights', (a, b) => a.date.localeCompare(b.date)) || [];
  const profile = useDoc<Profile>('profile');
  const plan = useDoc('nutritionPlan');
  const ed = useEditor();
  const last = weights[weights.length - 1];
  const first = weights[0];
  const h = profile?.heightCm;
  const bmi = last && h ? last.kg / (h / 100) ** 2 : null;
  const fields: FieldDef[] = [
    { key: 'date', label: 'Data', type: 'date', required: true },
    { key: 'kg', label: 'Peso (kg)', type: 'number', required: true, step: 0.1 },
    { key: 'bodyFat', label: '% de gordura (opcional)', type: 'number', step: 0.1 },
    { key: 'waist', label: 'Cintura em cm (opcional)', type: 'number', step: 0.5 },
    { key: 'notes', label: 'Observação', type: 'text' },
  ];
  return (
    <>
      <div className="grid-3 section">
        <div className="card card-tight"><Stat k="Peso atual" n={last ? `${num(last.kg, 1)} kg` : '—'} d={last ? fmtFull(last.date) : 'sem registro'} /></div>
        <div className="card card-tight"><Stat k="Variação total" n={last && first && last !== first ? `${last.kg - first.kg > 0 ? '+' : ''}${num(last.kg - first.kg, 1)} kg` : '—'} d={first ? `desde ${fmtShort(first.date)}` : undefined} /></div>
        <div className="card card-tight"><Stat k="IMC" n={bmi ? num(bmi, 1) : '—'} d={bmi ? bmiLabel(bmi) : h ? 'registre o peso' : 'informe a altura no Perfil'} /></div>
      </div>
      <Section title="Evolução do peso" action={<button className="link" onClick={ed.create}>Registrar</button>}>
        <div className="card">{weights.length > 1 ? <LineSeries data={weights.map((w) => ({ data: fmtShort(w.date), peso: w.kg }))} x="data" series={[{ key: 'peso', name: 'Peso (kg)' }]} fmt={(v) => num(v, 1) + ' kg'} /> : <Empty title={weights.length ? 'Registre mais um peso para ver o gráfico' : 'Nenhum peso registrado'} action={<button className="btn btn-primary btn-sm" onClick={ed.create}>Registrar peso</button>} />}</div>
      </Section>
      {plan?.goalLabel && <p className="small muted mt">Objetivo atual: {plan.goalLabel}.</p>}
      {weights.length > 0 && <Section title="Histórico"><div className="group">{[...weights].reverse().map((w) => <Item key={w.id} icon={<Scale size={16} />} title={`${num(w.kg, 1)} kg`} sub={[fmtFull(w.date), w.bodyFat ? `${num(w.bodyFat, 1)}% gordura` : '', w.waist ? `cintura ${num(w.waist, 1)} cm` : ''].filter(Boolean).join(' · ')} onClick={() => ed.edit(w)} chevron />)}</div></Section>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="weights" title={ed.rec ? 'Editar peso' : 'Registrar peso'} fields={fields} initial={ed.rec} defaults={{ date: today() }} what="este registro" />
    </>
  );
}

function Calculator({ onSaved }: { onSaved: () => void }) {
  const profile = useDoc<Profile>('profile');
  const weights = useAll('weights', (a, b) => a.date.localeCompare(b.date));
  const plan = useDoc('nutritionPlan');
  const [v, setV] = useState<Partial<NutritionInput>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (loaded || profile === undefined || !weights || plan === undefined) return;
    setV({ sex: profile?.sex, age: profile?.birthDate ? ageOn(profile.birthDate) : undefined, heightCm: profile?.heightCm, weightKg: weights[weights.length - 1]?.kg, activity: plan?.activity, goal: plan?.goal });
    setLoaded(true);
  }, [profile, weights, plan]);
  const missing = validateInput(v);
  const r = missing.length ? null : calcTargets(v as NutritionInput);
  const set = (k: keyof NutritionInput, x: any) => setV((p) => ({ ...p, [k]: x }));
  return (
    <div className="cols section">
      <div className="card form">
        <p className="small ink-2">Os campos vêm do seu Perfil e do último peso registrado. Confira antes de calcular.</p>
        <div className="field"><span>Sexo</span><Seg block value={v.sex || ('' as any)} onChange={(x) => set('sex', x)} options={[{ id: 'M', label: 'Masculino' }, { id: 'F', label: 'Feminino' }]} /></div>
        <div className="form-row-3">
          <Field label="Idade"><input className="input" type="number" value={v.age ?? ''} onChange={(e) => set('age', Number(e.target.value) || undefined)} /></Field>
          <Field label="Peso (kg)"><input className="input" type="number" step="0.1" value={v.weightKg ?? ''} onChange={(e) => set('weightKg', Number(e.target.value) || undefined)} /></Field>
          <Field label="Altura (cm)"><input className="input" type="number" value={v.heightCm ?? ''} onChange={(e) => set('heightCm', Number(e.target.value) || undefined)} /></Field>
        </div>
        <Field label="Nível de atividade"><select className="select" value={v.activity || ''} onChange={(e) => set('activity', e.target.value)}><option value="">Escolha</option>{ACTIVITY.map((a) => <option key={a.id} value={a.id}>{a.label} — {a.hint}</option>)}</select></Field>
        <div className="field"><span>Objetivo</span><Chips value={v.goal || ''} onChange={(x: any) => set('goal', x)} options={GOALS.map((g) => ({ id: g.id, label: g.label }))} /></div>
        {missing.length > 0 && <div className="notice">Para calcular, preencha: {missing.join(', ')}.</div>}
      </div>
      <div className="stack">
        {r ? (
          <div className="card stack">
            <div className="grid-2">
              <Stat k="Meta diária" n={`${num(r.kcal)} kcal`} lg />
              <Stat k="Gasto total estimado" n={`${num(r.tdee)} kcal`} d={`basal ${num(r.basal)} kcal`} />
            </div>
            <div className="grid-3">
              <Stat k="Proteínas" n={`${r.protein} g`} />
              <Stat k="Carboidratos" n={`${r.carbs} g`} />
              <Stat k="Gorduras" n={`${r.fat} g`} />
              <Stat k="Fibras" n={`${r.fiber} g`} />
              <Stat k="Água" n={`${num(r.waterMl)} ml`} />
              <Stat k="IMC" n={num(r.bmi, 1)} d={bmiLabel(r.bmi)} />
            </div>
            <div className="card-flat stack-sm small">{r.explain.map((e, i) => <div key={i}>{e}</div>)}</div>
            <p className="xs muted">Estimativa por fórmulas validadas (Mifflin-St Jeor; proteína conforme a ISSN; fibras conforme o IOM). Para um plano individual, procure um nutricionista.</p>
            <button className="btn btn-primary btn-block" onClick={async () => { await setDoc('nutritionPlan', { ...r, explain: undefined, ...v, goalLabel: GOALS.find((g) => g.id === v.goal)?.label, calculatedAt: today() }); toast('Metas salvas'); onSaved(); }}>Usar como minhas metas</button>
          </div>
        ) : <div className="card"><Empty title="Preencha seus dados" text="A calculadora só mostra resultados com todas as informações necessárias." /></div>}
        {plan && <p className="small muted">Metas atuais: {num(plan.kcal)} kcal · P {plan.protein} g · C {plan.carbs} g · G {plan.fat} g{plan.calculatedAt ? ` (calculadas em ${fmtFull(plan.calculatedAt)})` : ''}.</p>}
      </div>
    </div>
  );
}

function Menus() {
  const menus = useAll('menus') || [];
  const [edit, setEdit] = useState<Rec | null | 'new'>(null);
  const [picker, setPicker] = useState(false);
  const [draft, setDraft] = useState<Rec | null>(null);
  useEffect(() => { if (edit) setDraft(edit === 'new' ? { name: '', meal: 'almoco', items: [] } as any : { ...edit }); }, [edit]);
  const apply = async (m: Rec) => {
    await putMany('meals', m.items.map((i: any) => ({ date: today(), meal: m.meal, foodKey: i.key, foodName: i.name, source: i.source, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber })));
    toast(`${m.name} registrado hoje`);
  };
  const toShopping = async (m: Rec) => { await putMany('shopping', m.items.map((i: any) => ({ name: i.name.split(',')[0], qty: `${i.grams} g`, checked: false, from: m.name }))); toast('Itens adicionados à lista de compras'); };
  return (
    <>
      <Section title="Cardápios" action={<button className="link" onClick={() => setEdit('new')}>Novo</button>}>
        {menus.length ? (
          <div className="stack">{menus.map((m) => {
            const t = totals(m.items || []);
            return (
              <div key={m.id} className="card stack-sm">
                <button className="row-between" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => setEdit(m)}><span><span className="strong">{m.name}</span><span className="small muted" style={{ display: 'block' }}>{MEALS.find((x) => x.id === m.meal)?.label} · {(m.items || []).length} itens</span></span><span className="tnum small">{num(t.kcal)} kcal · P {num(t.protein)} g</span></button>
                <div className="grid-2"><button className="btn btn-sm" onClick={() => apply(m)}><Utensils size={15} />Registrar hoje</button><button className="btn btn-sm" onClick={() => toShopping(m)}><ShoppingCart size={15} />Para compras</button></div>
              </div>
            );
          })}</div>
        ) : <div className="card"><Empty title="Nenhum cardápio" text="Monte refeições que você repete e registre com um toque." action={<button className="btn btn-primary btn-sm" onClick={() => setEdit('new')}>Criar cardápio</button>} /></div>}
      </Section>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Novo cardápio' : 'Editar cardápio'} action={<button className="btn btn-primary btn-sm" onClick={async () => { if (!draft?.name) return toast('Dê um nome'); await put('menus', draft); toast('Cardápio salvo'); setEdit(null); }}>Salvar</button>}>
        {draft && (
          <div className="form">
            <Field label="Nome"><input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Almoço de treino" /></Field>
            <Field label="Refeição"><select className="select" value={draft.meal} onChange={(e) => setDraft({ ...draft, meal: e.target.value })}>{MEALS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
            <div className="field"><span>Itens</span>
              {(draft.items || []).map((i: any, idx: number) => <div key={idx} className="row-between small"><span className="ellipsis grow">{i.name} · {i.grams} g</span><span className="row"><span className="tnum">{num(i.kcal)} kcal</span><button className="icon-btn" aria-label="Remover" onClick={() => setDraft({ ...draft, items: draft.items.filter((_: any, j: number) => j !== idx) })}><Trash2 size={15} /></button></span></div>)}
              <button className="btn" onClick={() => setPicker(true)}><Plus size={16} />Adicionar alimento</button>
            </div>
            {edit !== 'new' && edit && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmRemove('menus', edit as Rec, 'este cardápio')) setEdit(null); }}>Excluir cardápio</button>}
          </div>
        )}
      </Sheet>
      <FoodPicker open={picker} onClose={() => setPicker(false)} onPick={(f, grams) => setDraft((d) => d && { ...d, items: [...(d.items || []), { key: f.key, name: f.name, source: f.source, grams, ...portion(f, grams) }] })} />
    </>
  );
}

function Shopping() {
  const items = useAll('shopping', (a, b) => Number(!!a.checked) - Number(!!b.checked) || a.createdAt - b.createdAt) || [];
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const add = async () => { if (!name.trim()) return; await put('shopping', { name: name.trim(), qty: qty.trim(), checked: false }); setName(''); setQty(''); };
  const checked = items.filter((i) => i.checked);
  return (
    <>
      <div className="row section"><input className="input grow" placeholder="Item" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><input className="input" style={{ width: 96 }} placeholder="Qtd." value={qty} onChange={(e) => setQty(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button className="btn btn-primary" onClick={add}>Adicionar</button></div>
      {items.length ? (
        <div className="group section" style={{ marginTop: 14 }}>
          {items.map((i) => (
            <div key={i.id} className={`item ${i.checked ? 'done' : ''}`}>
              <Check square checked={!!i.checked} label={i.name} onChange={(v) => patch('shopping', i.id, { checked: v })} />
              <span className="grow"><span className="t" style={{ display: 'block' }}>{i.name}</span>{(i.qty || i.from) && <span className="s">{[i.qty, i.from ? `de ${i.from}` : ''].filter(Boolean).join(' · ')}</span>}</span>
              <button className="icon-btn" aria-label="Excluir item" onClick={() => confirmRemove('shopping', i, 'este item')}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      ) : <div className="card section"><Empty title="Lista vazia" text="Adicione itens ou envie os ingredientes de um cardápio." /></div>}
      {checked.length > 0 && <button className="btn btn-block mt" onClick={async () => { for (const i of checked) await patch('shopping', i.id, { deleted: 1, deletedAt: Date.now() }); toast(`${checked.length} itens removidos`); }}>Limpar {checked.length} comprados</button>}
    </>
  );
}

function CustomFoods() {
  const foods = useAll('foods', (a, b) => a.name.localeCompare(b.name)) || [];
  const ed = useEditor();
  const fields: FieldDef[] = [
    { key: 'name', label: 'Nome', type: 'text', required: true },
    { key: 'kcal', label: 'Calorias por 100 g', type: 'number', required: true },
    { key: 'protein', label: 'Proteínas por 100 g (g)', type: 'number' },
    { key: 'carbs', label: 'Carboidratos por 100 g (g)', type: 'number' },
    { key: 'fat', label: 'Gorduras por 100 g (g)', type: 'number' },
    { key: 'fiber', label: 'Fibras por 100 g (g)', type: 'number' },
    { key: 'portionName', label: 'Porção usual (opcional)', type: 'text', placeholder: 'Ex.: 1 scoop, 1 fatia' },
    { key: 'portionGrams', label: 'Gramas da porção', type: 'number' },
    { key: 'source', label: 'Fonte dos valores', type: 'text', placeholder: 'Ex.: rótulo do produto' },
  ];
  return (
    <>
      <p className="small muted section">Alimentos que não estão na TACO (como whey, marcas específicas ou receitas). Use os valores do rótulo convertidos para 100 g.</p>
      <Section title="Meus alimentos" action={<button className="link" onClick={ed.create}>Cadastrar</button>}>
        {foods.length ? <div className="group">{foods.map((f) => <Item key={f.id} title={f.name} sub={`P ${num(f.protein, 1)} · C ${num(f.carbs, 1)} · G ${num(f.fat, 1)} por 100 g${f.source ? ' · ' + f.source : ''}`} value={`${num(f.kcal)} kcal`} onClick={() => ed.edit(f)} chevron />)}</div> : <div className="card"><Empty title="Nenhum alimento próprio" action={<button className="btn btn-primary btn-sm" onClick={ed.create}>Cadastrar alimento</button>} /></div>}
      </Section>
      <RecordSheet open={ed.open} onClose={ed.close} collection="foods" title={ed.rec ? 'Editar alimento' : 'Novo alimento'} fields={fields} initial={ed.rec} what="este alimento" />
    </>
  );
}
