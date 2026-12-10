/**
 * Calculadora de necessidades energéticas.
 * - Gasto basal: equação de Mifflin-St Jeor (Am J Clin Nutr, 1990).
 * - Gasto total: basal × fator de atividade.
 * - Proteína: faixa de 1,6–2,2 g/kg para quem treina (posicionamento da ISSN, 2017).
 * - Fibras: 14 g a cada 1.000 kcal (Institute of Medicine, DRI).
 * - Água: referência prática de 35 ml/kg.
 * É uma estimativa; ajustes finos dependem de acompanhamento profissional.
 */
export const ACTIVITY = [
  { id: 'sedentario', label: 'Sedentário', hint: 'Pouco ou nenhum exercício', f: 1.2 },
  { id: 'leve', label: 'Levemente ativo', hint: 'Exercício 1–3 dias/semana', f: 1.375 },
  { id: 'moderado', label: 'Moderadamente ativo', hint: 'Exercício 3–5 dias/semana', f: 1.55 },
  { id: 'intenso', label: 'Muito ativo', hint: 'Exercício 6–7 dias/semana', f: 1.725 },
  { id: 'atleta', label: 'Extremamente ativo', hint: 'Treino 2x/dia ou trabalho braçal pesado', f: 1.9 },
] as const;
export const GOALS = [
  { id: 'ganhar', label: 'Ganhar massa muscular', kcalAdj: 0.1, proteinPerKg: 2.0 },
  { id: 'perder', label: 'Perder gordura', kcalAdj: -0.2, proteinPerKg: 2.2 },
  { id: 'manter', label: 'Manter peso', kcalAdj: 0, proteinPerKg: 1.6 },
  { id: 'condicionamento', label: 'Melhorar condicionamento', kcalAdj: 0, proteinPerKg: 1.6 },
] as const;
export type ActivityId = (typeof ACTIVITY)[number]['id'];
export type GoalId = (typeof GOALS)[number]['id'];

export interface NutritionInput {
  sex: 'M' | 'F';
  age: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityId;
  goal: GoalId;
}

export function bmr({ sex, age, weightKg, heightCm }: Pick<NutritionInput, 'sex' | 'age' | 'weightKg' | 'heightCm'>) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'M' ? 5 : -161);
}

export function validateInput(i: Partial<NutritionInput>): string[] {
  const missing: string[] = [];
  if (!i.sex) missing.push('sexo');
  if (!i.age || i.age < 14 || i.age > 100) missing.push('idade');
  if (!i.weightKg || i.weightKg < 30 || i.weightKg > 300) missing.push('peso');
  if (!i.heightCm || i.heightCm < 120 || i.heightCm > 230) missing.push('altura');
  if (!i.activity) missing.push('nível de atividade');
  if (!i.goal) missing.push('objetivo');
  return missing;
}

export function calcTargets(i: NutritionInput) {
  const act = ACTIVITY.find((a) => a.id === i.activity)!;
  const goal = GOALS.find((g) => g.id === i.goal)!;
  const basal = bmr(i);
  const tdee = basal * act.f;
  const kcal = Math.round(tdee * (1 + goal.kcalAdj));
  const protein = Math.round(goal.proteinPerKg * i.weightKg);
  // gordura: 0,9 g/kg, com piso de 20% das calorias
  const fat = Math.round(Math.max(0.9 * i.weightKg, (kcal * 0.2) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);
  const waterMl = Math.round((i.weightKg * 35) / 50) * 50;
  const bmi = i.weightKg / (i.heightCm / 100) ** 2;
  return {
    basal: Math.round(basal),
    tdee: Math.round(tdee),
    kcal,
    protein,
    fat,
    carbs,
    fiber,
    waterMl,
    bmi: Math.round(bmi * 10) / 10,
    explain: [
      `Basal (Mifflin-St Jeor): 10×${i.weightKg} + 6,25×${i.heightCm} − 5×${i.age} ${i.sex === 'M' ? '+ 5' : '− 161'} = ${Math.round(basal)} kcal`,
      `Gasto total: ${Math.round(basal)} × ${act.f} (${act.label.toLowerCase()}) = ${Math.round(tdee)} kcal`,
      `Objetivo "${goal.label}": ${goal.kcalAdj === 0 ? 'sem ajuste' : (goal.kcalAdj > 0 ? '+' : '−') + Math.abs(goal.kcalAdj * 100) + '%'} → ${kcal} kcal`,
      `Proteína: ${goal.proteinPerKg} g/kg × ${i.weightKg} kg = ${protein} g`,
      `Gordura: maior entre 0,9 g/kg e 20% das calorias = ${fat} g`,
      `Carboidratos: o restante das calorias = ${carbs} g`,
      `Fibras: 14 g por 1.000 kcal = ${fiber} g · Água: 35 ml/kg = ${waterMl} ml`,
    ],
  };
}

export function bmiLabel(bmi: number) {
  if (bmi < 18.5) return 'Abaixo do peso';
  if (bmi < 25) return 'Peso adequado';
  if (bmi < 30) return 'Sobrepeso';
  return 'Obesidade';
}

export interface FoodPer100 {
  kcal: number | null;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
  fiber: number | null;
}
export function portion(f: FoodPer100, grams: number) {
  const k = grams / 100;
  const r = (v: number | null, d = 1) => (v == null ? null : Math.round(v * k * 10 ** d) / 10 ** d);
  return { kcal: r(f.kcal, 0), protein: r(f.protein), fat: r(f.fat), carbs: r(f.carbs), fiber: r(f.fiber) };
}
