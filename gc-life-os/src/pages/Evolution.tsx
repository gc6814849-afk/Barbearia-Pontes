import { useNavigate } from 'react-router-dom';
import { Repeat, Target, FileBarChart, Trophy, Flame, NotebookPen } from 'lucide-react';
import { useLife } from '../lib/useLife';
import { IndexCard } from '../components/IndexCard';
import { evolutionIndex } from '../calc/evolution';
import { logIndex, perfectDaysStreak, rate, streak } from '../calc/habits';
import { addD, fmtShort, lastNDays, today } from '../lib/dates';
import { Item, Loading, PageHead, Section, Stat } from '../ui/ui';
import { LineSeries } from '../ui/charts';
import { goalProgress, GoalCard, isForgotten } from './Goals';
import { AREAS } from '../types';
import { pct } from '../lib/format';

export default function Evolution() {
  const d = useLife();
  const nav = useNavigate();
  if (!d) return <div className="page"><Loading /></div>;
  const t = today();
  const history = Array.from({ length: 8 }, (_, i) => {
    const end = addD(t, -7 * (7 - i));
    const r = evolutionIndex({ ...d, settings: d.settings }, end);
    return { semana: fmtShort(end), indice: r.score };
  });
  const idx = logIndex(d.habitLogs);
  const active = d.habits.filter((h) => !h.archived);
  const r30 = rate(active, idx, lastNDays(30));
  const best = active.map((h) => ({ h, s: streak(h, idx) })).sort((a, b) => b.s - a.s)[0];
  const goals = d.goals.filter((g) => g.status === 'ativo');
  const doneGoals = d.goals.filter((g) => g.status === 'concluido');

  return (
    <div className="page">
      <PageHead title="Evolução" main sub="Seu progresso medido pelo que você registrou." />
      <div className="cols">
        <div className="stack-lg">
          <IndexCard d={d} />
          <Section title="Índice nas últimas 8 semanas">
            <div className="card">
              {history.some((h) => h.indice != null) ? (
                <LineSeries data={history} x="semana" series={[{ key: 'indice', name: 'Índice' }]} domain={[0, 100]} height={180} />
              ) : <p className="small muted">O gráfico aparece quando houver registros com metas definidas.</p>}
            </div>
          </Section>
        </div>
        <div className="stack-lg">
          <Section title="Disciplina">
            <div className="grid-3">
              <div className="card card-tight"><Stat k="Hábitos em 30 dias" n={r30.ratio == null ? '—' : pct(r30.ratio)} /></div>
              <div className="card card-tight"><Stat k="Dias perfeitos" n={<span className="row" style={{ gap: 4 }}><Flame size={18} color="var(--accent)" />{perfectDaysStreak(active, idx)}</span>} /></div>
              <div className="card card-tight"><Stat k="Maior sequência" n={best?.s || 0} d={best?.s ? best.h.name : undefined} /></div>
            </div>
          </Section>
          <div className="group">
            <Item icon={<Repeat size={16} />} iconClass="ico-accent" title="Hábitos" sub={`${active.length} ativos`} onClick={() => nav('/habitos')} chevron />
            <Item icon={<Target size={16} />} iconClass="ico-accent" title="Objetivos" sub={`${goals.length} ativos · ${doneGoals.length} concluídos${d.goals.some(isForgotten) ? ' · alguns esquecidos' : ''}`} onClick={() => nav('/metas')} chevron />
            <Item icon={<FileBarChart size={16} />} iconClass="ico-accent" title="Relatórios" sub="Dia, semana, mês e retrospectiva anual" onClick={() => nav('/relatorios')} chevron />
            <Item icon={<Trophy size={16} />} iconClass="ico-accent" title="Minha evolução" sub="Linha do tempo de conquistas" onClick={() => nav('/diario?aba=evolucao')} chevron />
            <Item icon={<NotebookPen size={16} />} iconClass="ico-accent" title="Diário" onClick={() => nav('/diario')} chevron />
          </div>
        </div>
      </div>
      <Section title="Objetivos por área">
        {goals.length ? (
          <div className="cols cols-even">
            {AREAS.filter((a) => goals.some((g) => g.area === a.id)).map((a) => {
              const gs = goals.filter((g) => g.area === a.id);
              const avg = gs.reduce((s, g) => s + goalProgress(g), 0) / gs.length;
              return (
                <div key={a.id} className="stack-sm">
                  <div className="row-between small"><span className="strong">{a.label}</span><span className="muted">média {Math.round(avg * 100)}%</span></div>
                  {gs.slice(0, 3).map((g) => <GoalCard key={g.id} g={g} onEdit={() => nav('/metas')} />)}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card"><p className="small muted">Cadastre seus objetivos profissionais, de estudo, financeiros, pessoais, de relacionamento e espirituais em Objetivos.</p><button className="btn btn-sm mt" onClick={() => nav('/metas')}>Abrir objetivos</button></div>
        )}
      </Section>
    </div>
  );
}
