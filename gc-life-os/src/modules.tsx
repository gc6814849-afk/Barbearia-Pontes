import { Home, CalendarDays, TrendingUp, Wallet, User, Salad, Dumbbell, GraduationCap, Heart, BookOpen, Rocket, Repeat, Moon, NotebookPen, Sparkles, Landmark, Target, FileBarChart, Trash2, Clock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const TABS: { path: string; label: string; icon: LucideIcon }[] = [
  { path: '/', label: 'Início', icon: Home },
  { path: '/agenda', label: 'Agenda', icon: CalendarDays },
  { path: '/evolucao', label: 'Evolução', icon: TrendingUp },
  { path: '/financeiro', label: 'Financeiro', icon: Wallet },
  { path: '/perfil', label: 'Perfil', icon: User },
];

/** Central de ferramentas: os demais módulos. Para adicionar um módulo novo, registre aqui e crie a rota. */
export const TOOLS: { path: string; label: string; desc: string; icon: LucideIcon; group: string }[] = [
  { path: '/assistente', label: 'GC Assistente', desc: 'Pergunte sobre seus próprios registros', icon: Sparkles, group: 'Vida' },
  { path: '/habitos', label: 'Hábitos', desc: 'Check-in diário, sequências e metas', icon: Repeat, group: 'Vida' },
  { path: '/metas', label: 'Objetivos', desc: 'Curto, médio e longo prazo por área', icon: Target, group: 'Vida' },
  { path: '/saude', label: 'Saúde e dieta', desc: 'Peso, refeições, água, calculadora', icon: Salad, group: 'Corpo' },
  { path: '/treinos', label: 'Treinos', desc: 'Fichas A–E, cargas, recordes, corridas', icon: Dumbbell, group: 'Corpo' },
  { path: '/sono', label: 'Sono e bem-estar', desc: 'Horários, qualidade, humor e energia', icon: Moon, group: 'Corpo' },
  { path: '/estudos', label: 'Estudos', desc: 'CESEC, PMMG, PRF, Pomodoro, flashcards', icon: GraduationCap, group: 'Mente' },
  { path: '/diario', label: 'Diário', desc: 'Pensamentos, conquistas e aprendizados', icon: NotebookPen, group: 'Mente' },
  { path: '/espiritual', label: 'Crescendo com Cristo', desc: 'Leitura bíblica, oração e reflexões', icon: BookOpen, group: 'Mente' },
  { path: '/relacionamento', label: 'Relacionamento', desc: 'Datas, encontros, presentes e momentos', icon: Heart, group: 'Pessoas' },
  { path: '/projetos', label: 'Projetos e renda extra', desc: 'Etapas, tarefas e caixa separado', icon: Rocket, group: 'Trabalho' },
  { path: '/patrimonio', label: 'Patrimônio', desc: 'Bens, dívidas e patrimônio líquido', icon: Landmark, group: 'Dinheiro' },
  { path: '/relatorios', label: 'Relatórios', desc: 'Dia, semana, mês e retrospectiva do ano', icon: FileBarChart, group: 'Vida' },
  { path: '/rotina', label: 'Rotina semanal', desc: 'Blocos fixos editáveis da semana', icon: Clock, group: 'Vida' },
  { path: '/lixeira', label: 'Lixeira', desc: 'Restaurar itens excluídos', icon: Trash2, group: 'Sistema' },
];
