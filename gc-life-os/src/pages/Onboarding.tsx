import { useRef, useState } from 'react';
import { setDoc } from '../db/db';
import { importBackup } from '../db/backup';
import { local } from '../lib/local';

/** Primeiro acesso: pede só o essencial. Tudo pode ser alterado depois em Perfil. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState({ name: '', birthDate: '', sex: '', heightCm: '' });
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const set = (k: string, x: string) => setV((p) => ({ ...p, [k]: x }));

  const finish = async () => {
    await setDoc('profile', {
      name: v.name.trim() || undefined,
      birthDate: v.birthDate || undefined,
      sex: (v.sex as 'M' | 'F') || undefined,
      heightCm: v.heightCm ? Number(v.heightCm) : undefined,
      onboarded: true,
    });
    onDone();
  };
  const importFile = async (f: File) => {
    try {
      const r = await importBackup(JSON.parse(await f.text()), 'merge');
      setMsg(`Importado: ${r.added} registros novos, ${r.updated} atualizados.`);
      await setDoc('profile', { onboarded: true });
      setTimeout(onDone, 700);
    } catch (e: any) {
      setMsg(e.message || 'Não foi possível ler o arquivo.');
    }
  };

  return (
    <div className="page" style={{ maxWidth: 520, paddingTop: 'calc(40px + var(--safe-t))' }}>
      <img src="./icon.svg" width={64} height={64} alt="" />
      <h1 className="lt" style={{ marginTop: 20 }}>Bem-vindo ao GC LIFE OS</h1>
      <p className="ink-2" style={{ marginTop: 8 }}>Sua central para organizar o presente e construir o futuro. Comece com o básico — o resto você completa quando quiser.</p>

      <div className="form card" style={{ marginTop: 22 }}>
        <label className="field"><span>Como quer ser chamado?</span><input className="input" value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="Seu nome" /></label>
        <div className="form-row">
          <label className="field"><span>Nascimento</span><input className="input" type="date" value={v.birthDate} onChange={(e) => set('birthDate', e.target.value)} /></label>
          <label className="field"><span>Altura (cm)</span><input className="input" type="number" inputMode="numeric" value={v.heightCm} onChange={(e) => set('heightCm', e.target.value)} placeholder="174" /></label>
        </div>
        <label className="field"><span>Sexo (usado na calculadora de calorias)</span>
          <select className="select" value={v.sex} onChange={(e) => set('sex', e.target.value)}><option value="">Prefiro informar depois</option><option value="M">Masculino</option><option value="F">Feminino</option></select>
        </label>
        <button className="btn btn-primary btn-block" onClick={finish}>Começar</button>
      </div>

      <div className="card mt-lg stack-sm">
        <div className="strong">Já tem um arquivo do GC LIFE OS?</div>
        <p className="small muted">Importe um backup ou o arquivo de perfil inicial para preencher tudo de uma vez.</p>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        <button className="btn" onClick={() => file.current?.click()}>Importar arquivo</button>
        {msg && <div className="notice small">{msg}</div>}
      </div>
      <button className="btn btn-ghost btn-block mt" onClick={() => { local.set('onboardingSkipped', '1'); onDone(); }}>Pular por enquanto</button>
    </div>
  );
}
