import { all, getDoc } from '../db/db';
import type { Bill, BillPayment, CalEvent, Habit, HabitLog, Profile, Settings, Task } from '../types';
import { addD, monthKey, nextAnnual, nextMonthly, normMMDD, occursOn, toMin, today } from './dates';
import { local } from './local';
import { billAppliesTo, billStatus } from '../calc/finance';
import { doneOn, isScheduled, logIndex } from '../calc/habits';
import { money } from './format';

/**
 * Lembretes. Com o app aberto (ou instalado na tela de início), verifica a cada 30 s o que
 * está para acontecer e mostra uma notificação do sistema (se permitida) e um aviso no app.
 * Notificações com o app totalmente fechado exigem um servidor de push (ver README).
 */
export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export async function requestNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export interface Reminder { key: string; title: string; body: string; at: number; url?: string }

export async function dueReminders(now = new Date()): Promise<Reminder[]> {
  const t = today();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const at = (date: string, time: string) => new Date(`${date}T${time}:00`).getTime();
  const out: Reminder[] = [];
  const [tasks, events, habits, logs, bills, payments, settings, profile] = await Promise.all([
    all<Task>('tasks'), all<CalEvent>('events'), all<Habit>('habits'), all<HabitLog>('habitLogs'),
    all<Bill>('bills'), all<BillPayment>('billPayments'), getDoc<Settings>('settings'), getDoc<Profile>('profile'),
  ]);
  for (const k of tasks) {
    if (k.done || k.reminderMin == null || !k.due) continue;
    const when = at(k.due, k.dueTime || '09:00') - k.reminderMin * 60_000;
    out.push({ key: `task:${k.id}:${k.due}`, title: k.title, body: k.dueTime ? `Tarefa às ${k.dueTime}` : 'Tarefa para hoje', at: when, url: '#/agenda' });
  }
  for (const e of events) {
    if (e.reminderMin == null || !e.start) continue;
    for (const d of [t, addD(t, 1)]) {
      if (!occursOn(e.date, e.recurrence, d)) continue;
      out.push({ key: `event:${e.id}:${d}`, title: e.title, body: `${d === t ? 'Hoje' : 'Amanhã'} às ${e.start}${e.location ? ' · ' + e.location : ''}`, at: at(d, e.start) - e.reminderMin * 60_000, url: '#/agenda' });
    }
  }
  const idx = logIndex(logs);
  for (const h of habits) {
    if (!h.reminder || !isScheduled(h, t) || doneOn(idx, h, t)) continue;
    out.push({ key: `habit:${h.id}:${t}`, title: h.name, body: 'Hora do seu hábito', at: at(t, h.reminder), url: '#/habitos' });
  }
  const alertDays = settings?.billAlertDays ?? 3;
  for (const b of bills) {
    const m = monthKey(t);
    if (!billAppliesTo(b, m)) continue;
    const st = billStatus(b, m, payments, alertDays);
    if (st.status === 'vence-logo' || st.status === 'atrasada')
      out.push({ key: `bill:${b.id}:${m}:${t}`, title: st.status === 'atrasada' ? `Conta atrasada: ${b.name}` : `Conta vencendo: ${b.name}`, body: `${money(b.amount)} · vence ${st.due.slice(8)}/${st.due.slice(5, 7)}`, at: at(t, '09:00'), url: '#/financeiro' });
  }
  if (profile) {
    const p = profile.partnerName || 'sua noiva';
    if (profile.datingDay && nextMonthly(profile.datingDay, t) === t) out.push({ key: `namoro:${t}`, title: 'Aniversário de namoro', body: `Hoje é dia de celebrar com ${p}.`, at: at(t, '08:00'), url: '#/relacionamento' });
    if (profile.engagementDay && nextMonthly(profile.engagementDay, t) === t) out.push({ key: `noivado:${t}`, title: 'Aniversário de noivado', body: `Hoje completa mais um mês de noivado com ${p}.`, at: at(t, '08:00'), url: '#/relacionamento' });
    const pb = normMMDD(profile.partnerBirthday);
    if (pb) {
      const nb = nextAnnual(pb, t);
      if (nb === t) out.push({ key: `aniv:${t}`, title: `Aniversário de ${p}`, body: 'Hoje é o grande dia.', at: at(t, '07:30'), url: '#/relacionamento' });
      if (nb === addD(t, 7)) out.push({ key: `aniv7:${t}`, title: `Aniversário de ${p} em 7 dias`, body: 'Bom momento para planejar o presente.', at: at(t, '09:00'), url: '#/relacionamento' });
    }
  }
  return out.filter((r) => r.at <= now.getTime() && r.at > now.getTime() - 12 * 3600_000 && nowMin >= 0);
}

const firedKey = 'notify.fired';
export async function checkReminders(onInApp?: (r: Reminder) => void) {
  const settings = await getDoc<Settings>('settings');
  if (settings && settings.notify === false) return;
  const fired = local.json<Record<string, number>>(firedKey, {});
  const due = await dueReminders();
  for (const r of due) {
    if (fired[r.key]) continue;
    fired[r.key] = Date.now();
    onInApp?.(r);
    if (notificationsSupported() && Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(r.title, { body: r.body, icon: './icon-192.png', tag: r.key, data: { url: r.url } });
        else new Notification(r.title, { body: r.body, icon: './icon-192.png', tag: r.key });
      } catch {
        /* alguns navegadores bloqueiam fora de um gesto do usuário */
      }
    }
  }
  const cutoff = Date.now() - 4 * 864e5;
  for (const k of Object.keys(fired)) if (fired[k] < cutoff) delete fired[k];
  local.setJson(firedKey, fired);
}

export function startReminders() {
  let stop = false;
  const tick = () => {
    if (stop) return;
    checkReminders((r) => import('../ui/ui').then((m) => m.toast(`${r.title} — ${r.body}`))).catch(() => undefined);
  };
  const first = setTimeout(tick, 4000);
  const timer = setInterval(tick, 30_000);
  return () => { stop = true; clearTimeout(first); clearInterval(timer); };
}
export { toMin };
