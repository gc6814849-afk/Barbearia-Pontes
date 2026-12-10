import { local } from './local';

export type Theme = 'system' | 'light' | 'dark';
export function applyTheme(t: Theme = (local.get('theme') as Theme) || 'system') {
  const root = document.documentElement;
  if (t === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#1A1B1E' : '#F4F4F2'));
}
export function setTheme(t: Theme) {
  local.set('theme', t);
  applyTheme(t);
}
