import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Cloud, Lock, Download, Upload, Moon, Bell, Target, Trash2, User, Heart, Sparkles, LogOut, RefreshCw } from 'lucide-react';
import { setDoc, useDoc } from '../db/db';
import type { Profile, Settings } from '../types';
import { ageOn, fmtFull } from '../lib/dates';
import { local } from '../lib/local';
import { setTheme, type Theme } from '../lib/theme';
import { downloadBackup, importBackup } from '../db/backup';
import { cloudConfigured, sendMagicLink, signIn, signOut, signUp, subscribeSync, syncNow, type SyncState } from '../db/sync';
import { notificationsSupported, requestNotifications } from '../lib/notify';
import { setPin } from './Lock';
import { confirmDialog, Field, Item, PageHead, Section, Seg, Sheet, Switch, toast, FormFields, type FieldDef } from '../ui/ui';

const profileFields: FieldDef[] = [
  { key: 'name', label: 'Nome', type: 'text' },
  { key: 'birthDate', label: 'Data de nascimento', type: 'date' },
  { key: 'sex', label: 'Sexo', type: 'select', options: [{ id: 'M', label: 'Masculino' }, { id: 'F', label: 'Feminino' }] },
  { key: 'heightCm', label: 'Altura (cm)', type: 'number' },
  { key: 'city', label: 'Cidade', type: 'text' },
  { key: 'work', label: 'Trabalho', type: 'text' },
  { key: 'roles', label: 'O que faço no trabalho', type: 'textarea' },
  { key: 'about', label: 'Sobre mim / o que estou buscando', type: 'textarea' },
];
const coupleFields: FieldDef[] = [
  { key: 'partnerName', label: 'Nome dela', type: 'text' },
  { key: 'partnerBirthday', label: 'Aniversário dela (MM-DD)', type: 'text', placeholder: '02-03', hint: 'Formato mês-dia. Ex.: 3 de fevereiro = 02-03' },
  { key: 'datingStart', label: 'Início do namoro (data completa, se souber)', type: 'date', hint: 'Necessária para o contador de tempo juntos.' },
  { key: 'datingDay', label: 'Dia do aniversário de namoro', type: 'number' },
  { key: 'engagementDate', label: 'Data do noivado', type: 'date' },
  { key: 'engagementDay', label: 'Dia do aniversário de noivado', type: 'number' },
];
const goalFields: FieldDef[] = [
  { key: 'studyGoalMinWeek', label: 'Meta de estudo (minutos por semana)', type: 'number', hint: 'Ex.: 600 = 10 horas' },
  { key: 'workoutsPerWeek', label: 'Treinos por semana', type: 'number' },
  { key: 'sleepTargetH', label: 'Meta de sono (horas por noite)', type: 'number' },
  { key: 'waterGoalMl', label: 'Meta de água (ml por dia)', type: 'number', hint: 'Deixe vazio para usar a calculadora de nutrição.' },
  { key: 'billAlertDays', label: 'Avisar contas com quantos dias de antecedência', type: 'number' },
];

export default function ProfilePage() {
  const nav = useNavigate();
  const profile = useDoc<Profile>('profile');
  const settings = useDoc<Settings>('settings');
  const [params] = useSearchParams();
  const [sheet, setSheet] = useState<'' | 'perfil' | 'casal' | 'metas' | 'pesos' | 'nuvem' | 'pin' | 'ia'>(params.get('ia') ? 'ia' : '');
  const [theme, setThemeS] = useState<Theme>((local.get('theme') as Theme) || 'system');
  const [sync, setSync] = useState<SyncState>({ status: 'off' });
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => subscribeSync(setSync), []);
  const lastBackup = Number(localStorage.getItem('gc.lastBackup') || 0);

  return (
    <div className="page">
      <PageHead title="Perfil" main sub={profile?.name ? `${profile.name}${profile.birthDate ? ` · ${ageOn(profile.birthDate)} anos` : ''}${profile.city ? ` · ${profile.city}` : ''}` : 'Seus dados e preferências'} />
      <div className="cols">
        <div className="stack-lg">
          <Section title="Você">
            <div className="group">
              <Item icon={<User size={16} />} title="Dados pessoais" sub={[profile?.heightCm ? `${profile.heightCm} cm` : '', profile?.work].filter(Boolean).join(' · ') || 'Nome, nascimento, altura, trabalho'} onClick={() => setSheet('perfil')} chevron />
              <Item icon={<Heart size={16} />} title="Relacionamento" sub={profile?.partnerName ? `Noivo(a) de ${profile.partnerName}` : 'Datas importantes do casal'} onClick={() => setSheet('casal')} chevron />
              <Item icon={<Target size={16} />} title="Metas do índice" sub="Estudo, treinos, sono, água, alertas" onClick={() => setSheet('metas')} chevron />
            </div>
          </Section>
          <Section title="Aparência e avisos">
            <div className="group">
              <div className="item static has-icon"><span className="ico"><Moon size={16} /></span><span className="grow t">Tema</span><Seg value={theme} onChange={(t) => { setThemeS(t); setTheme(t); }} options={[{ id: 'system', label: 'Auto' }, { id: 'light', label: 'Claro' }, { id: 'dark', label: 'Escuro' }]} /></div>
              <div className="item static has-icon"><span className="ico"><Bell size={16} /></span><span className="grow"><span className="t" style={{ display: 'block' }}>Lembretes</span><span className="s">{!notificationsSupported() ? 'Este navegador não permite notificações. No iPhone, instale o app na tela de início.' : Notification.permission === 'granted' ? 'Notificações permitidas' : Notification.permission === 'denied' ? 'Bloqueadas nos ajustes do aparelho' : 'Toque para permitir notificações'}</span></span>
                <Switch checked={settings?.notify !== false} label="Lembretes" onChange={async (v) => { await setDoc('settings', { notify: v }); if (v && notificationsSupported() && Notification.permission === 'default') { const r = await requestNotifications(); toast(r === 'granted' ? 'Notificações ativadas' : 'Avisos só dentro do app'); } }} />
              </div>
            </div>
          </Section>
        </div>
        <div className="stack-lg">
          <Section title="Dados e privacidade">
            <div className="group">
              <Item icon={<Cloud size={16} />} iconClass={sync.status === 'error' ? 'ico-neg' : sync.email ? 'ico-pos' : ''} title="Conta e sincronização" sub={sync.email ? `${sync.email} · ${sync.status === 'syncing' ? 'sincronizando…' : sync.status === 'error' ? 'erro: ' + sync.error : sync.lastSync ? 'sincronizado' : 'conectado'}` : cloudConfigured() ? 'Entre para sincronizar entre aparelhos' : 'Só neste aparelho — configure a nuvem'} onClick={() => setSheet('nuvem')} chevron />
              <Item icon={<Lock size={16} />} title="Bloqueio com PIN" sub={local.get('pinHash') ? 'Ativado' : 'Desativado'} onClick={() => setSheet('pin')} chevron />
              <Item icon={<Download size={16} />} title="Fazer backup (JSON)" sub={lastBackup ? `Último: ${fmtFull(new Date(lastBackup))}` : 'Exporta todos os seus dados'} onClick={async () => { await downloadBackup(); toast('Backup baixado'); }} />
              <Item icon={<Upload size={16} />} title="Importar backup" sub="Mescla com os dados atuais" onClick={() => file.current?.click()} />
              <Item icon={<Sparkles size={16} />} title="GC Assistente (IA)" sub={local.get('anthropicKey') ? 'Chave configurada neste aparelho' : 'Modo local ativo · adicionar chave da IA'} onClick={() => setSheet('ia')} chevron />
              <Item icon={<Trash2 size={16} />} title="Lixeira" onClick={() => nav('/lixeira')} chevron />
            </div>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const json = JSON.parse(await f.text());
                if (!(await confirmDialog({ title: 'Importar backup?', message: 'Registros do arquivo mais recentes que os daqui vão substituir os atuais. Nada é apagado.', ok: 'Importar' }))) return;
                const r = await importBackup(json, 'merge');
                toast(`${r.added} novos, ${r.updated} atualizados`);
              } catch (err: any) { toast(err.message || 'Arquivo inválido'); }
            }} />
          </Section>
          <p className="xs muted">GC LIFE OS · seus dados ficam no aparelho e, se você entrar na sua conta, numa tabela privada do seu Supabase protegida por regras de acesso por usuário.</p>
        </div>
      </div>

      <DocSheet open={sheet === 'perfil'} onClose={() => setSheet('')} title="Dados pessoais" doc="profile" fields={profileFields} values={profile || {}} />
      <DocSheet open={sheet === 'casal'} onClose={() => setSheet('')} title="Relacionamento" doc="profile" fields={coupleFields} values={profile || {}} />
      <DocSheet open={sheet === 'metas'} onClose={() => setSheet('')} title="Metas do índice" doc="settings" fields={goalFields} values={settings || {}} />
      <CloudSheet open={sheet === 'nuvem'} onClose={() => setSheet('')} sync={sync} />
      <PinSheet open={sheet === 'pin'} onClose={() => setSheet('')} />
      <AiSheet open={sheet === 'ia'} onClose={() => setSheet('')} />
    </div>
  );
}

function DocSheet({ open, onClose, title, doc, fields, values }: { open: boolean; onClose: () => void; title: string; doc: 'profile' | 'settings'; fields: FieldDef[]; values: Record<string, any> }) {
  const [v, setV] = useState<Record<string, any>>({});
  useEffect(() => { if (open) setV({ ...values }); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={title} action={<button className="btn btn-primary btn-sm" onClick={async () => { await setDoc(doc, v); toast('Salvo'); onClose(); }}>Salvar</button>}>
      <div className="form"><FormFields fields={fields} values={v} set={(k, x) => setV((p) => ({ ...p, [k]: x }))} /></div>
    </Sheet>
  );
}

function CloudSheet({ open, onClose, sync }: { open: boolean; onClose: () => void; sync: SyncState }) {
  const [url, setUrl] = useState(local.get('supabaseUrl') || '');
  const [key, setKey] = useState(local.get('supabaseKey') || '');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setMsg(''); try { await f(); } catch (e: any) { setMsg(e.message || String(e)); } finally { setBusy(false); } };
  return (
    <Sheet open={open} onClose={onClose} title="Conta e sincronização">
      <div className="form">
        {sync.email ? (
          <>
            <div className="notice"><Cloud size={16} />Conectado como {sync.email}. Seus dados sincronizam automaticamente a cada alteração e a cada minuto.</div>
            {sync.error && <div className="notice neg">{sync.error}</div>}
            <div className="kv"><span>Situação</span><span>{sync.status === 'syncing' ? 'Sincronizando' : sync.status === 'error' ? 'Com erro' : 'Em dia'}</span><span>Última sincronização</span><span>{sync.lastSync ? new Date(sync.lastSync).toLocaleTimeString('pt-BR') : '—'}</span><span>Alterações pendentes</span><span>{sync.pending ?? 0}</span></div>
            <button className="btn btn-block" disabled={busy} onClick={() => run(syncNow)}><RefreshCw size={16} />Sincronizar agora</button>
            <button className="btn btn-danger btn-block" onClick={() => run(async () => { if (await confirmDialog({ title: 'Sair da conta?', message: 'Os dados continuam neste aparelho. A sincronização para até você entrar de novo.', ok: 'Sair' })) await signOut(); })}><LogOut size={16} />Sair da conta</button>
          </>
        ) : (
          <>
            <p className="small ink-2">Para usar no iPhone e no computador com os mesmos dados, conecte ao seu projeto Supabase. Sem isso, tudo funciona só neste aparelho (faça backups).</p>
            <Field label="URL do projeto Supabase"><input className="input" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://xxxx.supabase.co" /></Field>
            <Field label="Chave pública (anon / publishable)" hint="É uma chave pública; os dados são protegidos pelas regras de acesso da tabela."><input className="input" value={key} onChange={(e) => setKey(e.target.value.trim())} placeholder="sb_publishable_… ou eyJ…" /></Field>
            <button className="btn btn-block" onClick={() => { local.set('supabaseUrl', url); local.set('supabaseKey', key); toast('Configuração salva neste aparelho'); }}>Salvar configuração</button>
            {cloudConfigured() && (
              <>
                <Field label="E-mail"><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label="Senha"><input className="input" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
                <button className="btn btn-primary btn-block" disabled={busy} onClick={() => run(async () => { await signIn(email, pass); toast('Conectado'); })}>Entrar</button>
                <div className="grid-2">
                  <button className="btn" disabled={busy} onClick={() => run(async () => { const s = await signUp(email, pass); setMsg(s ? 'Conta criada e conectada.' : 'Conta criada. Confirme pelo link enviado ao e-mail e depois entre.'); })}>Criar conta</button>
                  <button className="btn" disabled={busy} onClick={() => run(async () => { await sendMagicLink(email); setMsg('Enviamos um link de acesso para o seu e-mail.'); })}>Link por e-mail</button>
                </div>
              </>
            )}
          </>
        )}
        {msg && <div className="notice">{msg}</div>}
      </div>
    </Sheet>
  );
}

function PinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pin, setP] = useState('');
  const has = !!local.get('pinHash');
  return (
    <Sheet open={open} onClose={onClose} title="Bloqueio com PIN">
      <div className="form">
        <p className="small ink-2">Pede um PIN ao abrir o app e depois de 5 minutos em segundo plano. Protege contra quem pegar seu aparelho desbloqueado.</p>
        <Field label={has ? 'Novo PIN (4 a 6 dígitos)' : 'PIN (4 a 6 dígitos)'}><input className="input tnum" inputMode="numeric" type="password" maxLength={6} value={pin} onChange={(e) => setP(e.target.value.replace(/\D/g, ''))} /></Field>
        <button className="btn btn-primary btn-block" disabled={pin.length < 4} onClick={async () => { local.set('pinLen', String(pin.length)); await setPin(pin); setP(''); toast('PIN definido'); onClose(); }}>{has ? 'Trocar PIN' : 'Ativar PIN'}</button>
        {has && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmDialog({ title: 'Desativar o PIN?', ok: 'Desativar', danger: true })) { await setPin(null); toast('PIN desativado'); onClose(); } }}>Desativar PIN</button>}
      </div>
    </Sheet>
  );
}

function AiSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [key, setKey] = useState('');
  const has = !!local.get('anthropicKey');
  return (
    <Sheet open={open} onClose={onClose} title="GC Assistente">
      <div className="form">
        <p className="small ink-2">Sem chave, o assistente responde às perguntas mais comuns com cálculos locais (gastos, estudos, tarefas, semana). Com uma chave da API da Anthropic (Claude), ele conversa livremente usando apenas os seus registros. A chave fica só neste aparelho.</p>
        <Field label={has ? 'Trocar chave' : 'Chave da API da Anthropic'} hint="Crie em platform.claude.com › API keys. É diferente da assinatura do app Claude."><input className="input" type="password" value={key} onChange={(e) => setKey(e.target.value.trim())} placeholder="sk-ant-…" /></Field>
        <button className="btn btn-primary btn-block" disabled={!key} onClick={() => { local.set('anthropicKey', key); setKey(''); toast('Chave salva neste aparelho'); onClose(); }}>Salvar chave</button>
        {has && <button className="btn btn-danger btn-block" onClick={() => { local.set('anthropicKey', null); toast('Chave removida'); onClose(); }}>Remover chave</button>}
        <p className="xs muted">O uso da API é cobrado pela Anthropic na sua conta. Em cada pergunta, só os resumos que a IA consultar são enviados (nunca o Diário). A IA apenas lê: não cria, altera, paga nem apaga nada.</p>
      </div>
    </Sheet>
  );
}
