import type { Collection, Rec } from '../db/db';

/** Onde cada coleção abre no app e como se chama. */
export const COLLECTION_INFO: Partial<Record<Collection, { label: string; path: string }>> = {
  tasks: { label: 'Tarefa', path: '/agenda' }, events: { label: 'Compromisso', path: '/agenda' }, routine: { label: 'Rotina', path: '/rotina' },
  goals: { label: 'Objetivo', path: '/metas' }, habits: { label: 'Hábito', path: '/habitos' }, transactions: { label: 'Lançamento', path: '/financeiro' },
  accounts: { label: 'Conta', path: '/financeiro' }, cards: { label: 'Cartão', path: '/financeiro' }, bills: { label: 'Conta fixa', path: '/financeiro' },
  assets: { label: 'Bem', path: '/patrimonio' }, foods: { label: 'Alimento', path: '/saude' }, meals: { label: 'Refeição', path: '/saude' }, menus: { label: 'Cardápio', path: '/saude' },
  shopping: { label: 'Lista de compras', path: '/saude' }, workoutPlans: { label: 'Ficha de treino', path: '/treinos' }, workoutSessions: { label: 'Treino', path: '/treinos' },
  cardio: { label: 'Cardio', path: '/treinos' }, subjects: { label: 'Matéria', path: '/estudos' }, studyTracks: { label: 'Trilha de estudo', path: '/estudos' }, studyNotes: { label: 'Anotação de estudo', path: '/estudos' },
  questions: { label: 'Questão', path: '/estudos' }, flashcards: { label: 'Flashcard', path: '/estudos' }, simulados: { label: 'Simulado', path: '/estudos' }, studyItems: { label: 'Atividade/prova', path: '/estudos' },
  couple: { label: 'Relacionamento', path: '/relacionamento' }, spiritual: { label: 'Vida espiritual', path: '/espiritual' }, projects: { label: 'Projeto', path: '/projetos' },
  projectEntries: { label: 'Caixa de projeto', path: '/projetos' }, sleep: { label: 'Sono', path: '/sono' }, journal: { label: 'Diário', path: '/diario' },
};
export const TEXT_KEYS = ['title', 'name', 'description', 'notes', 'body', 'note', 'text', 'front', 'back', 'statement', 'objective', 'location', 'category', 'why', 'reference', 'answerNote'];
export const recordTitle = (r: Rec) => r.title || r.name || r.description || r.front || r.statement || r.text || r.body?.slice(0, 60) || 'Registro';

