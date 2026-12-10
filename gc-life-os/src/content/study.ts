/** Modelos de trilhas de estudo. São apenas pontos de partida: tudo é editável. */
export const TRACK_TEMPLATES: { key: string; name: string; kind: 'escola' | 'concurso'; subjects: string[]; note: string }[] = [
  {
    key: 'cesec',
    name: 'CESEC — Ensino Médio',
    kind: 'escola',
    subjects: ['Língua Portuguesa', 'Matemática', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Sociologia', 'Filosofia', 'Inglês', 'Arte', 'Educação Física'],
    note: 'Confirme com a secretaria do CESEC quais módulos faltam para concluir.',
  },
  {
    key: 'pmmg',
    name: 'PMMG — Soldado',
    kind: 'concurso',
    subjects: ['Língua Portuguesa', 'Matemática', 'Direitos Humanos', 'Direito Constitucional', 'Direito Administrativo', 'Direito Penal e Processual Penal', 'Legislação Institucional', 'Informática', 'Conhecimentos Gerais'],
    note: 'As matérias variam por edital. Ajuste quando o próximo edital sair.',
  },
  {
    key: 'prf',
    name: 'PRF — Policial Rodoviário Federal',
    kind: 'concurso',
    subjects: ['Língua Portuguesa', 'Raciocínio Lógico-Matemático', 'Informática', 'Física', 'Ética e Cidadania', 'Geopolítica', 'Língua Estrangeira', 'Legislação de Trânsito', 'Direito Administrativo', 'Direito Constitucional', 'Direito Penal', 'Direito Processual Penal', 'Legislação Especial', 'Direitos Humanos'],
    note: 'Baseado na estrutura dos editais anteriores. Revise ao sair o edital vigente.',
  },
];
export const SESSION_TYPES = [
  { id: 'teoria', label: 'Teoria' },
  { id: 'questoes', label: 'Questões' },
  { id: 'revisao', label: 'Revisão' },
  { id: 'simulado', label: 'Simulado' },
  { id: 'aula', label: 'Videoaula' },
  { id: 'atividade', label: 'Atividade' },
] as const;
/** Intervalos de revisão espaçada de conteúdo (dias após o estudo). */
export const REVIEW_STEPS = [1, 7, 30, 90];
