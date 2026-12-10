import { all, getDoc, useQuery, type Rec } from '../db/db';
import type { Account, Asset, Bill, BillPayment, Budget, CalEvent, CreditCard, Goal, Habit, HabitLog, Profile, RoutineBlock, Settings, SleepLog, Task, Tx, Project, ProjectEntry, JournalEntry } from '../types';

export interface LifeData {
  profile?: Profile;
  settings?: Settings;
  tasks: Task[];
  events: CalEvent[];
  routine: RoutineBlock[];
  goals: Goal[];
  habits: Habit[];
  habitLogs: HabitLog[];
  accounts: Account[];
  cards: CreditCard[];
  txs: Tx[];
  bills: Bill[];
  payments: BillPayment[];
  budgets: Budget[];
  assets: Asset[];
  studySessions: Rec[];
  subjects: Rec[];
  studyTracks: Rec[];
  simulados: Rec[];
  flashcards: Rec[];
  workoutSessions: Rec[];
  workoutPlans: Rec[];
  cardio: Rec[];
  sleep: SleepLog[];
  weights: Rec[];
  meals: Rec[];
  water: Rec[];
  nutritionPlan?: Rec;
  journal: JournalEntry[];
  projects: Project[];
  projectEntries: ProjectEntry[];
  spiritual: Rec[];
  bibleReads: Rec[];
  couple: Rec[];
}

export async function loadLife(): Promise<LifeData> {
  const [profile, settings, nutritionPlan, tasks, events, routine, goals, habits, habitLogs, accounts, cards, txs, bills, payments, budgets, assets, studySessions, subjects, studyTracks, simulados, flashcards, workoutSessions, workoutPlans, cardio, sleep, weights, meals, water, journal, projects, projectEntries, spiritual, bibleReads, couple] = await Promise.all([
    getDoc<Profile>('profile'), getDoc<Settings>('settings'), getDoc('nutritionPlan'),
    all<Task>('tasks'), all<CalEvent>('events'), all<RoutineBlock>('routine'), all<Goal>('goals'), all<Habit>('habits'), all<HabitLog>('habitLogs'),
    all<Account>('accounts'), all<CreditCard>('cards'), all<Tx>('transactions'), all<Bill>('bills'), all<BillPayment>('billPayments'), all<Budget>('budgets'), all<Asset>('assets'),
    all('studySessions'), all('subjects'), all('studyTracks'), all('simulados'), all('flashcards'), all('workoutSessions'), all('workoutPlans'), all('cardio'), all<SleepLog>('sleep'),
    all('weights'), all('meals'), all('water'), all<JournalEntry>('journal'), all<Project>('projects'), all<ProjectEntry>('projectEntries'), all('spiritual'), all('bibleReads'), all('couple'),
  ]);
  return { profile, settings, nutritionPlan, tasks, events, routine, goals, habits, habitLogs, accounts, cards, txs, bills, payments, budgets, assets, studySessions, subjects, studyTracks, simulados, flashcards, workoutSessions, workoutPlans, cardio, sleep, weights, meals, water, journal, projects, projectEntries, spiritual, bibleReads, couple };
}

/** Todos os dados necessários para painéis e relatórios, atualizados ao vivo. */
export const useLife = () => useQuery(loadLife, []);
