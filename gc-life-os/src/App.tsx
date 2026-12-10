import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { TABS, TOOLS } from './modules';
import { ConfirmHost, Loading, ToastHost } from './ui/ui';
import { useDoc } from './db/db';
import type { Profile } from './types';
import { initSync } from './db/sync';
import { startReminders } from './lib/notify';
import { LockScreen, needsLock } from './pages/Lock';
import { Onboarding } from './pages/Onboarding';
import { local } from './lib/local';

const Home = lazy(() => import('./pages/Home'));
const Agenda = lazy(() => import('./pages/Agenda'));
const Routine = lazy(() => import('./pages/Routine'));
const Evolution = lazy(() => import('./pages/Evolution'));
const Habits = lazy(() => import('./pages/Habits'));
const Goals = lazy(() => import('./pages/Goals'));
const Finance = lazy(() => import('./pages/Finance'));
const Wealth = lazy(() => import('./pages/Wealth'));
const Health = lazy(() => import('./pages/Health'));
const Workouts = lazy(() => import('./pages/Workouts'));
const Studies = lazy(() => import('./pages/Studies'));
const Sleep = lazy(() => import('./pages/Sleep'));
const Relationship = lazy(() => import('./pages/Relationship'));
const Spiritual = lazy(() => import('./pages/Spiritual'));
const Projects = lazy(() => import('./pages/Projects'));
const Journal = lazy(() => import('./pages/Journal'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Reports = lazy(() => import('./pages/Reports'));
const ProfilePage = lazy(() => import('./pages/Profile'));
const Tools = lazy(() => import('./pages/Tools'));
const SearchPage = lazy(() => import('./pages/Search'));
const Trash = lazy(() => import('./pages/Trash'));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Shell() {
  return (
    <div className="app">
      <ScrollTop />
      <aside className="sidebar" aria-label="Navegação">
        <div className="brand">
          <img src="./icon.svg" width={28} height={28} alt="" />
          <span>GC LIFE OS</span>
        </div>
        {TABS.map((t) => (
          <NavLink key={t.path} to={t.path} end={t.path === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <t.icon size={18} />{t.label}
          </NavLink>
        ))}
        <div className="sb-h">Ferramentas</div>
        {TOOLS.map((t) => (
          <NavLink key={t.path} to={t.path} className={({ isActive }) => (isActive ? 'active' : '')}>
            <t.icon size={18} />{t.label}
          </NavLink>
        ))}
      </aside>
      <main className="main">
        <Suspense fallback={<div className="page"><Loading /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/rotina" element={<Routine />} />
            <Route path="/evolucao" element={<Evolution />} />
            <Route path="/habitos" element={<Habits />} />
            <Route path="/metas" element={<Goals />} />
            <Route path="/financeiro" element={<Finance />} />
            <Route path="/patrimonio" element={<Wealth />} />
            <Route path="/saude" element={<Health />} />
            <Route path="/treinos" element={<Workouts />} />
            <Route path="/estudos" element={<Studies />} />
            <Route path="/sono" element={<Sleep />} />
            <Route path="/relacionamento" element={<Relationship />} />
            <Route path="/espiritual" element={<Spiritual />} />
            <Route path="/projetos" element={<Projects />} />
            <Route path="/projetos/:id" element={<Projects />} />
            <Route path="/diario" element={<Journal />} />
            <Route path="/assistente" element={<Assistant />} />
            <Route path="/relatorios" element={<Reports />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="/ferramentas" element={<Tools />} />
            <Route path="/busca" element={<SearchPage />} />
            <Route path="/lixeira" element={<Trash />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </main>
      <nav className="tabbar" aria-label="Navegação principal">
        {TABS.map((t) => (
          <NavLink key={t.path} to={t.path} end={t.path === '/'} className={({ isActive }) => 'tab' + (isActive ? ' active' : '')}>
            <t.icon size={23} strokeWidth={1.8} />
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function App() {
  const profile = useDoc<Profile>('profile');
  const [locked, setLocked] = useState(needsLock());
  const [skipOnboarding, setSkip] = useState(local.get('onboardingSkipped') === '1');

  useEffect(() => {
    initSync().catch(() => undefined);
    return startReminders();
  }, []);
  // Bloqueia novamente se o app ficar mais de 5 minutos em segundo plano
  useEffect(() => {
    let hiddenAt = 0;
    const f = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000 && local.get('pinHash')) {
        sessionStorage.removeItem('gc.unlocked');
        setLocked(true);
      }
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />;
  if (profile === undefined) return <div className="page"><Loading /></div>;
  if (!profile?.onboarded && !skipOnboarding) return <Onboarding onDone={() => setSkip(true)} />;
  return (
    <HashRouter>
      <Shell />
      <ToastHost />
      <ConfirmHost />
    </HashRouter>
  );
}
