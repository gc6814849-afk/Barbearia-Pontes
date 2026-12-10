import { norm } from './format';

export interface FoodItem {
  key: string; // 'taco:12' | 'custom:<id>' | 'off:<code>'
  name: string;
  source: 'TACO' | 'Meus alimentos' | 'Open Food Facts';
  category?: string;
  kcal: number | null;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
  fiber: number | null;
  portionName?: string;
  portionGrams?: number;
}

let taco: FoodItem[] | null = null;
let tacoSource = '';
export async function loadTaco(): Promise<FoodItem[]> {
  if (taco) return taco;
  const res = await fetch('./data/taco.json');
  const j = await res.json();
  tacoSource = j.fonte;
  taco = (j.alimentos as any[]).map(([id, name, category, kcal, protein, fat, carbs, fiber]) => ({ key: 'taco:' + id, name, category, source: 'TACO' as const, kcal, protein, fat, carbs, fiber }));
  return taco;
}
export const tacoCitation = () => tacoSource || 'TACO 4ª ed., NEPA/UNICAMP, 2011.';

export function searchFoods(list: FoodItem[], q: string, limit = 40) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list
    .map((f) => {
      const n = norm(f.name);
      if (!words.every((w) => n.includes(w))) return null;
      const score = (n.startsWith(words[0]) ? 0 : 10) + n.length / 100;
      return { f, score };
    })
    .filter(Boolean)
    .sort((a, b) => a!.score - b!.score)
    .slice(0, limit)
    .map((x) => x!.f);
}

/** Produtos industrializados: base colaborativa Open Food Facts (valores declarados nos rótulos). */
export async function searchOpenFoodFacts(q: string): Promise<FoodItem[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments,serving_size,serving_quantity`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Open Food Facts indisponível agora.');
  const j = await res.json();
  const n = (v: unknown) => (v == null || v === '' || !isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10);
  return ((j.products || []) as any[])
    .filter((p) => p.product_name && p.nutriments && p.nutriments['energy-kcal_100g'] != null)
    .map((p) => ({
      key: 'off:' + p.code,
      name: `${p.product_name}${p.brands ? ' — ' + String(p.brands).split(',')[0] : ''}`,
      source: 'Open Food Facts' as const,
      kcal: n(p.nutriments['energy-kcal_100g']),
      protein: n(p.nutriments.proteins_100g),
      fat: n(p.nutriments.fat_100g),
      carbs: n(p.nutriments.carbohydrates_100g),
      fiber: n(p.nutriments.fiber_100g),
      portionGrams: p.serving_quantity ? Number(p.serving_quantity) : undefined,
      portionName: p.serving_size || undefined,
    }));
}

export const MEALS = [
  { id: 'cafe', label: 'Café da manhã' },
  { id: 'almoco', label: 'Almoço' },
  { id: 'lanche', label: 'Lanche' },
  { id: 'jantar', label: 'Jantar' },
  { id: 'ceia', label: 'Ceia' },
] as const;
export type MealId = (typeof MEALS)[number]['id'];
