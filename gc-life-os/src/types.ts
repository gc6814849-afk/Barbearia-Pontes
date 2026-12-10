import type { Rec } from './db/db';
import type { Recurrence } from './lib/dates';

export type Area = 'profissional' | 'educacao' | 'financeiro' | 'pessoal' | 'saude' | 'relacionamento' | 'espiritual';
export const AREAS: { id: Area; label: string }[] = [
  { id: 'profissional', label: 'Profissional' },
  { id: 'educacao', label: 'Educação' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'pessoal', label: 'Pessoal' },
  { id: 'saude', label: 'Saúde' },
  { id: 'relacionamento', label: 'Relacionamento' },
  { id: 'espiritual', label: 'Espiritual' },
];
export const areaLabel = (a?: string) => AREAS.find((x) => x.id === a)?.label || 'Geral';

export interface Profile extends Rec {
  name?: string;
  birthDate?: string;
  sex?: 'M' | 'F';
  heightCm?: number;
  city?: string;
  work?: string;
  roles?: string;
  partnerName?: string;
  partnerBirthday?: string; // MM-dd
  datingStart?: string; // data completa, opcional
  datingDay?: number; // dia do mês do aniversário de namoro
  engagementDate?: string;
  engagementDay?: number;
  about?: string;
  onboarded?: boolean;
}

export interface Settings extends Rec {
  theme?: 'system' | 'light' | 'dark';
  waterGoalMl?: number;
  studyGoalMinWeek?: number;
  studyGoalMinDay?: number;
  workoutsPerWeek?: number;
  sleepTargetH?: number;
  monthlySavingsGoal?: number;
  emergencyReserveGoal?: number;
  notify?: boolean;
  billAlertDays?: number;
  indexWeights?: Record<string, number>;
}

export interface Task extends Rec {
  title: string;
  notes?: string;
  category?: string;
  priority?: 1 | 2 | 3; // 1 alta
  due?: string;
  dueTime?: string;
  done?: boolean;
  doneAt?: number;
  recurrence?: Recurrence | null;
  reminderMin?: number | null;
  projectId?: string;
  goalId?: string;
}
export interface CalEvent extends Rec {
  title: string;
  date: string;
  start?: string;
  end?: string;
  allDay?: boolean;
  category?: string;
  location?: string;
  notes?: string;
  recurrence?: Recurrence | null;
  reminderMin?: number | null;
  doneDates?: string[];
}
export interface RoutineBlock extends Rec {
  title: string;
  weekdays: number[];
  start: string;
  end: string;
  category?: string;
  note?: string;
}
export const CATEGORIES = ['Trabalho', 'Pessoal', 'Estudos', 'Saúde', 'Finanças', 'Relacionamento', 'Igreja', 'Projetos', 'Casa'];

export interface Goal extends Rec {
  title: string;
  area: Area;
  horizon: 'curto' | 'medio' | 'longo';
  targetDate?: string;
  kind: 'checklist' | 'numeric';
  milestones?: { id: string; title: string; done: boolean }[];
  target?: number;
  current?: number;
  unit?: string;
  status: 'ativo' | 'concluido' | 'pausado';
  why?: string;
  completedAt?: string;
  progressLog?: { date: string; value: number }[];
}

export interface Habit extends Rec {
  name: string;
  area?: Area;
  days: number[]; // dias da semana em que vale (0-6); vazio = todos
  target?: number; // vezes por dia (ex.: copos de água)
  unit?: string;
  reminder?: string; // HH:mm
  archived?: boolean;
  order?: number;
  startDate?: string;
}
export interface HabitLog extends Rec {
  habitId: string;
  date: string;
  count: number;
}

export interface Account extends Rec {
  name: string;
  type: 'corrente' | 'poupanca' | 'especie' | 'investimento' | 'outro';
  initialBalance: number;
  initialDate?: string;
  archived?: boolean;
}
export interface CreditCard extends Rec {
  name: string;
  limit?: number;
  closingDay: number;
  dueDay: number;
  payFromAccountId?: string;
  archived?: boolean;
}
export type TxType = 'receita' | 'despesa' | 'transferencia' | 'pagamento_fatura';
export interface Tx extends Rec {
  type: TxType;
  amount: number;
  date: string;
  description: string;
  category?: string;
  accountId?: string;
  toAccountId?: string;
  cardId?: string;
  invoiceMonth?: string; // yyyy-MM (fatura à qual a compra pertence)
  paid?: boolean;
  recurring?: boolean;
  groupId?: string;
  installment?: { n: number; total: number };
  assetId?: string;
  billId?: string;
  notes?: string;
}
export interface Bill extends Rec {
  name: string;
  amount: number;
  dueDay: number;
  category: string;
  accountId?: string;
  startMonth: string; // yyyy-MM
  endMonth?: string; // última parcela
  totalInstallments?: number;
  assetId?: string;
  active: boolean;
  variable?: boolean;
  notes?: string;
}
export interface BillPayment extends Rec {
  billId: string;
  month: string;
  txId?: string;
  amount: number;
  paidOn: string;
}
export interface Budget extends Rec {
  month: string; // yyyy-MM ou 'padrao'
  category: string;
  limit: number;
}

export const INCOME_CATEGORIES = ['Salário', 'Adiantamento', 'Comissões', 'Horas extras', 'Trabalhos extras', 'Renda de projetos', 'Rendimentos', 'Outras receitas'];
export const EXPENSE_CATEGORIES = ['Moradia', 'Alimentação', 'Transporte', 'Combustível', 'Lazer', 'Saúde', 'Academia', 'Compras', 'Assinaturas', 'Contas', 'Parcelamentos', 'Empréstimos', 'Educação', 'Igreja e doações', 'Presentes', 'Despesas pessoais', 'Investimentos', 'Outras despesas'];

export interface Asset extends Rec {
  name: string;
  type: 'imovel' | 'veiculo' | 'investimento' | 'dinheiro' | 'outro';
  acquisitionValue?: number | null;
  acquisitionDate?: string;
  estimatedValue?: number | null;
  downPayment?: number | null;
  installmentValue?: number | null;
  installmentsTotal?: number | null;
  installmentsPaid?: number | null;
  outstandingBalance?: number | null;
  linkedAccountId?: string;
  valuation?: { date: string; value: number }[];
  documents?: { name: string; url: string }[];
  notes?: string;
  lastConfirmed?: string;
}

export interface Project extends Rec {
  name: string;
  description?: string;
  objective?: string;
  status: 'ideia' | 'ativo' | 'pausado' | 'concluido';
  deadline?: string;
  plannedInvestment?: number;
  stages?: { id: string; title: string; done: boolean }[];
  notes?: string;
  links?: { name: string; url: string }[];
}
export interface ProjectEntry extends Rec {
  projectId: string;
  type: 'receita' | 'despesa' | 'investimento';
  amount: number;
  date: string;
  description: string;
}

export interface SleepLog extends Rec {
  date: string; // dia em que acordou
  bed: string; // HH:mm
  wake: string; // HH:mm
  quality: number; // 1-5
  disposition?: number;
  mood?: number;
  energy?: number;
  notes?: string;
}

export interface JournalEntry extends Rec {
  date: string;
  category: 'acontecimento' | 'pensamento' | 'conquista' | 'dificuldade' | 'aprendizado' | 'objetivo' | 'gratidao';
  title?: string;
  body: string;
  mood?: number;
}
export const JOURNAL_CATS: { id: JournalEntry['category']; label: string }[] = [
  { id: 'acontecimento', label: 'Acontecimento' },
  { id: 'pensamento', label: 'Pensamento' },
  { id: 'conquista', label: 'Conquista' },
  { id: 'dificuldade', label: 'Dificuldade' },
  { id: 'aprendizado', label: 'Aprendizado' },
  { id: 'objetivo', label: 'Objetivo' },
  { id: 'gratidao', label: 'Gratidão' },
];
