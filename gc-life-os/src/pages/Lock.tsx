import { useState } from 'react';
import { Delete } from 'lucide-react';
import { local, sha256 } from '../lib/local';

export const needsLock = () => !!local.get('pinHash') && sessionStorage.getItem('gc.unlocked') !== '1';

export async function setPin(pin: string | null) {
  if (!pin) return local.set('pinHash', null);
  const salt = local.get('pinSalt') || Math.random().toString(36).slice(2);
  local.set('pinSalt', salt);
  local.set('pinHash', await sha256(salt + pin));
  sessionStorage.setItem('gc.unlocked', '1');
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPinV] = useState('');
  const [err, setErr] = useState('');
  const len = Number(local.get('pinLen') || 4);
  const press = async (d: string) => {
    const next = (pin + d).slice(0, len);
    setPinV(next);
    setErr('');
    if (next.length === len) {
      const h = await sha256((local.get('pinSalt') || '') + next);
      if (h === local.get('pinHash')) {
        sessionStorage.setItem('gc.unlocked', '1');
        onUnlock();
      } else {
        setErr('PIN incorreto');
        setTimeout(() => setPinV(''), 350);
      }
    }
  };
  return (
    <div className="lock">
      <img src="./icon.svg" width={56} height={56} alt="" />
      <div className="center">
        <h1 style={{ fontSize: 22 }}>GC LIFE OS</h1>
        <p className="muted small">Digite seu PIN para abrir</p>
      </div>
      <div className="pin-dots" aria-label={`${pin.length} de ${len} dígitos`}>{Array.from({ length: len }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <div className="small neg" style={{ minHeight: 20 }} role="alert">{err}</div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
        <span />
        <button onClick={() => press('0')}>0</button>
        <button aria-label="Apagar" style={{ background: 'transparent' }} onClick={() => setPinV(pin.slice(0, -1))}><Delete size={24} /></button>
      </div>
      <p className="xs muted center" style={{ maxWidth: 280 }}>Esqueceu o PIN? Os dados ficam protegidos neste aparelho. Se estiver usando a nuvem, reinstale o app e entre com sua conta.</p>
    </div>
  );
}
