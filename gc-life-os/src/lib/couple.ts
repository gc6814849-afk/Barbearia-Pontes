import type { Profile } from '../types';
import { daysBetween, nextAnnual, nextMonthly, normMMDD, today, ymd } from './dates';
import { plural } from './format';

/** Tempo decorrido por extenso: "2 anos, 3 meses e 4 dias". */
export const span = (from: string, to = today()) => {
  const { years, months, days } = ymd(from, to);
  return [years && plural(years, 'ano', 'anos'), months && plural(months, 'mês', 'meses'), (days || (!years && !months)) && plural(days, 'dia', 'dias')].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1');
};

/** Próximas datas do casal, calculadas só a partir do que está no Perfil. */
export function coupleDates(p?: Profile | null, ref = today()) {
  if (!p) return [];
  const out: { key: string; label: string; date: string; days: number }[] = [];
  const name = p.partnerName || 'parceira(o)';
  const pb = normMMDD(p.partnerBirthday);
  if (pb) out.push({ key: 'niver', label: `Aniversário de ${name}`, date: nextAnnual(pb, ref), days: 0 });
  if (p.datingDay) {
    const d = nextMonthly(p.datingDay, ref);
    out.push({ key: 'namoro', label: p.datingStart ? `${span(p.datingStart, d)} de namoro` : 'Mesversário de namoro', date: d, days: 0 });
  }
  if (p.engagementDay) {
    const d = nextMonthly(p.engagementDay, ref);
    out.push({ key: 'noivado', label: p.engagementDate ? `${span(p.engagementDate, d)} de noivado` : 'Mesversário de noivado', date: d, days: 0 });
  }
  if (p.datingStart && !p.datingDay) out.push({ key: 'namoro-ano', label: 'Aniversário de namoro', date: nextAnnual(p.datingStart.slice(5), ref), days: 0 });
  if (p.engagementDate && !p.engagementDay) out.push({ key: 'noivado-ano', label: 'Aniversário de noivado', date: nextAnnual(p.engagementDate.slice(5), ref), days: 0 });
  return out.map((x) => ({ ...x, days: daysBetween(ref, x.date) })).sort((a, b) => a.days - b.days);
}
