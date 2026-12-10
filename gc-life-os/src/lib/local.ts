/** Preferências que ficam somente neste aparelho (chaves de API, PIN, configuração da nuvem). */
const PREFIX = 'gc.';
export const local = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(PREFIX + k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null | undefined) {
    try {
      if (v == null || v === '') localStorage.removeItem(PREFIX + k);
      else localStorage.setItem(PREFIX + k, v);
    } catch {
      /* armazenamento indisponível (modo privado) */
    }
  },
  json<T>(k: string, fallback: T): T {
    const v = local.get(k);
    if (!v) return fallback;
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  },
  setJson(k: string, v: unknown) {
    local.set(k, JSON.stringify(v));
  },
};

export async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
