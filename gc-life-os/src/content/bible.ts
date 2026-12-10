import { addD, daysBetween, today } from '../lib/dates';

/** Livros da Bíblia (cânon protestante, 66 livros, 1.189 capítulos) com código USFM para links. */
export const BOOKS: { name: string; usfm: string; ch: number; nt: boolean }[] = ([
  ['Gênesis', 'GEN', 50], ['Êxodo', 'EXO', 40], ['Levítico', 'LEV', 27], ['Números', 'NUM', 36], ['Deuteronômio', 'DEU', 34],
  ['Josué', 'JOS', 24], ['Juízes', 'JDG', 21], ['Rute', 'RUT', 4], ['1 Samuel', '1SA', 31], ['2 Samuel', '2SA', 24],
  ['1 Reis', '1KI', 22], ['2 Reis', '2KI', 25], ['1 Crônicas', '1CH', 29], ['2 Crônicas', '2CH', 36], ['Esdras', 'EZR', 10],
  ['Neemias', 'NEH', 13], ['Ester', 'EST', 10], ['Jó', 'JOB', 42], ['Salmos', 'PSA', 150], ['Provérbios', 'PRO', 31],
  ['Eclesiastes', 'ECC', 12], ['Cânticos', 'SNG', 8], ['Isaías', 'ISA', 66], ['Jeremias', 'JER', 52], ['Lamentações', 'LAM', 5],
  ['Ezequiel', 'EZK', 48], ['Daniel', 'DAN', 12], ['Oseias', 'HOS', 14], ['Joel', 'JOL', 3], ['Amós', 'AMO', 9],
  ['Obadias', 'OBA', 1], ['Jonas', 'JON', 4], ['Miqueias', 'MIC', 7], ['Naum', 'NAM', 3], ['Habacuque', 'HAB', 3],
  ['Sofonias', 'ZEP', 3], ['Ageu', 'HAG', 2], ['Zacarias', 'ZEC', 14], ['Malaquias', 'MAL', 4],
  ['Mateus', 'MAT', 28, 1], ['Marcos', 'MRK', 16, 1], ['Lucas', 'LUK', 24, 1], ['João', 'JHN', 21, 1], ['Atos', 'ACT', 28, 1],
  ['Romanos', 'ROM', 16, 1], ['1 Coríntios', '1CO', 16, 1], ['2 Coríntios', '2CO', 13, 1], ['Gálatas', 'GAL', 6, 1], ['Efésios', 'EPH', 6, 1],
  ['Filipenses', 'PHP', 4, 1], ['Colossenses', 'COL', 4, 1], ['1 Tessalonicenses', '1TH', 5, 1], ['2 Tessalonicenses', '2TH', 3, 1], ['1 Timóteo', '1TI', 6, 1],
  ['2 Timóteo', '2TI', 4, 1], ['Tito', 'TIT', 3, 1], ['Filemom', 'PHM', 1, 1], ['Hebreus', 'HEB', 13, 1], ['Tiago', 'JAS', 5, 1],
  ['1 Pedro', '1PE', 5, 1], ['2 Pedro', '2PE', 3, 1], ['1 João', '1JN', 5, 1], ['2 João', '2JN', 1, 1], ['3 João', '3JN', 1, 1],
  ['Judas', 'JUD', 1, 1], ['Apocalipse', 'REV', 22, 1],
] as (string | number)[][]).map(([name, usfm, ch, nt]) => ({ name: name as string, usfm: usfm as string, ch: ch as number, nt: !!nt }));

export type ChapterRef = { b: number; c: number };
export const chapterId = (r: ChapterRef) => `${r.b}:${r.c}`;
export const chapterLabel = (r: ChapterRef) => `${BOOKS[r.b].name} ${r.c}`;
export const chapterUrl = (r: ChapterRef) => `https://www.bible.com/pt/bible/129/${BOOKS[r.b].usfm}.${r.c}.NVI`;

const chaptersOf = (filter: (i: number) => boolean) => {
  const out: ChapterRef[] = [];
  BOOKS.forEach((bk, b) => { if (filter(b)) for (let c = 1; c <= bk.ch; c++) out.push({ b, c }); });
  return out;
};
const idx = (name: string) => BOOKS.findIndex((b) => b.name === name);

export const PLANS: { id: string; name: string; days: number; desc: string; chapters: () => ChapterRef[] }[] = [
  { id: 'biblia-1-ano', name: 'Bíblia inteira em 1 ano', days: 365, desc: '1.189 capítulos, cerca de 3 a 4 por dia', chapters: () => chaptersOf(() => true) },
  { id: 'nt-90', name: 'Novo Testamento em 90 dias', days: 90, desc: '260 capítulos, cerca de 3 por dia', chapters: () => chaptersOf((b) => BOOKS[b].nt) },
  { id: 'evangelhos-30', name: 'Evangelhos em 30 dias', days: 30, desc: 'Mateus, Marcos, Lucas e João', chapters: () => chaptersOf((b) => b >= idx('Mateus') && b <= idx('João')) },
  { id: 'salmos-proverbios', name: 'Salmos e Provérbios em 6 meses', days: 181, desc: 'Um capítulo por dia', chapters: () => chaptersOf((b) => b === idx('Salmos') || b === idx('Provérbios')) },
  { id: 'at-1-ano', name: 'Antigo Testamento em 1 ano', days: 365, desc: '929 capítulos, cerca de 2 a 3 por dia', chapters: () => chaptersOf((b) => !BOOKS[b].nt) },
];

/** Divide os capítulos do plano igualmente entre os dias. */
export function planDay(planId: string, start: string, ref = today()) {
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) return null;
  const all = plan.chapters();
  const day = Math.min(plan.days - 1, Math.max(0, daysBetween(start, ref)));
  const slice = (i: number) => all.slice(Math.floor((i * all.length) / plan.days), Math.floor(((i + 1) * all.length) / plan.days));
  return { plan, day: day + 1, total: all.length, today: slice(day), expectedByNow: Math.floor(((day + 1) * all.length) / plan.days), all, endDate: addD(start, plan.days - 1), sliceFor: slice };
}

/** Versículos para a abertura do dia (tradução Almeida). */
export const VERSES: { ref: string; text: string }[] = [
  { ref: 'Filipenses 4:13', text: 'Posso todas as coisas naquele que me fortalece.' },
  { ref: 'Salmos 23:1', text: 'O Senhor é o meu pastor; nada me faltará.' },
  { ref: 'Josué 1:9', text: 'Não to mandei eu? Esforça-te, e tem bom ânimo; não temas, nem te espantes; porque o Senhor teu Deus é contigo, por onde quer que andares.' },
  { ref: 'Provérbios 3:5-6', text: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento. Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas.' },
  { ref: 'Salmos 37:5', text: 'Entrega o teu caminho ao Senhor; confia nele, e ele o fará.' },
  { ref: 'Mateus 6:33', text: 'Mas, buscai primeiro o reino de Deus, e a sua justiça, e todas estas coisas vos serão acrescentadas.' },
  { ref: 'Romanos 8:28', text: 'E sabemos que todas as coisas contribuem juntamente para o bem daqueles que amam a Deus, daqueles que são chamados segundo o seu propósito.' },
  { ref: 'Isaías 40:31', text: 'Mas os que esperam no Senhor renovarão as forças, subirão com asas como águias; correrão, e não se cansarão; caminharão, e não se fatigarão.' },
  { ref: 'Provérbios 16:3', text: 'Confia ao Senhor as tuas obras, e teus pensamentos serão estabelecidos.' },
  { ref: 'Salmos 119:105', text: 'Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.' },
  { ref: 'Colossenses 3:23', text: 'E tudo quanto fizerdes, fazei-o de todo o coração, como ao Senhor, e não aos homens.' },
  { ref: '1 Coríntios 13:4', text: 'O amor é sofredor, é benigno; o amor não é invejoso; o amor não trata com leviandade, não se ensoberbece.' },
  { ref: 'Gálatas 6:9', text: 'E não nos cansemos de fazer bem, porque a seu tempo ceifaremos, se não houvermos desfalecido.' },
  { ref: 'Salmos 46:1', text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente na angústia.' },
  { ref: 'Provérbios 21:5', text: 'Os pensamentos do diligente tendem só à abundância, porém os de todo apressado, tão somente à pobreza.' },
  { ref: 'Tiago 1:5', text: 'E, se algum de vós tem falta de sabedoria, peça-a a Deus, que a todos dá liberalmente, e o não lança em rosto, e ser-lhe-á dada.' },
  { ref: 'Lamentações 3:22-23', text: 'As misericórdias do Senhor são a causa de não sermos consumidos, porque as suas misericórdias não têm fim; novas são cada manhã; grande é a tua fidelidade.' },
  { ref: 'Hebreus 12:1', text: 'Deixemos todo o embaraço, e o pecado que tão de perto nos rodeia, e corramos com paciência a carreira que nos está proposta.' },
  { ref: 'Filipenses 4:6', text: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam em tudo conhecidas diante de Deus pela oração e súplica, com ação de graças.' },
  { ref: 'Salmos 90:12', text: 'Ensina-nos a contar os nossos dias, de tal maneira que alcancemos corações sábios.' },
  { ref: 'Provérbios 13:11', text: 'A fazenda que procede da vaidade diminuirá, mas quem a ajunta pelo trabalho terá aumento.' },
  { ref: 'Eclesiastes 3:1', text: 'Tudo tem o seu tempo determinado, e há tempo para todo o propósito debaixo do céu.' },
  { ref: '2 Timóteo 1:7', text: 'Porque Deus não nos deu o espírito de temor, mas de fortaleza, e de amor, e de moderação.' },
  { ref: 'Miqueias 6:8', text: 'Ele te declarou, ó homem, o que é bom; e que é o que o Senhor pede de ti, senão que pratiques a justiça, e ames a benignidade, e andes humildemente com o teu Deus?' },
];

/** Frases do dia (escritas para o GC LIFE OS). */
export const PHRASES = [
  'Disciplina é lembrar do que você quer de verdade quando a vontade passa.',
  'O dia de hoje não precisa ser perfeito. Precisa ser feito.',
  'Pequenas entregas diárias constroem o homem que você quer ser.',
  'Organize o dinheiro antes que ele organize a sua vida.',
  'Quem anota, acompanha. Quem acompanha, melhora.',
  'Constância vence intensidade. Volte amanhã.',
  'Treino ruim ainda é melhor que treino nenhum.',
  'Cada página estudada hoje é uma questão a menos na prova.',
  'Presença é o presente que mais pesa num relacionamento.',
  'Durma bem: metade da disciplina começa na noite anterior.',
  'Uma tarefa concluída vale mais do que dez planejadas.',
  'Não compare seu capítulo 3 com o capítulo 20 de ninguém.',
  'Seu patrimônio cresce nas escolhas pequenas do mês.',
  'Faça o difícil primeiro. O resto do dia agradece.',
  'Fé não elimina o esforço; ela dá sentido a ele.',
  'Revise sua semana. Quem não olha para trás repete os mesmos erros.',
  'O que é medido melhora. O que é medido e revisado melhora mais rápido.',
  'Uma conversa sincera resolve mais que mil suposições.',
  'Guarde primeiro, gaste depois.',
  'Hoje é dia de cumprir o combinado consigo mesmo.',
  'Errou um dia? Não erre dois seguidos.',
  'A farda começa no hábito de estudar quando ninguém está vendo.',
  'Organização é liberdade: sobra tempo para o que importa.',
  'Saúde é o investimento que paga dividendos todos os dias.',
  'Seja o noivo que você gostaria que ela descrevesse para os amigos.',
  'Foco no próximo passo, não na escada inteira.',
  'Gratidão muda o tamanho dos problemas.',
  'Quem planeja a semana, não é arrastado por ela.',
  'Você não precisa de motivação. Precisa de um horário marcado.',
  'Termine o dia sabendo o que fará amanhã.',
];
export const dayOfYear = (d = new Date()) => Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 864e5);
export const verseOfDay = () => VERSES[dayOfYear() % VERSES.length];
export const phraseOfDay = () => PHRASES[dayOfYear() % PHRASES.length];
