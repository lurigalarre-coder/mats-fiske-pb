import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AppProvider, useApp } from './lib/store.jsx';
import Layout, { MenuPage, Logo } from './components/Layout.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import PBTracker, { SpeciesPB } from './pages/PB.jsx';
import CatchForm from './pages/CatchForm.jsx';
import Catches, { CatchDetail } from './pages/Catches.jsx';
import Stats from './pages/Stats.jsx';
import MapPage from './pages/MapPage.jsx';
import Competitions, { CompetitionDetail, CompetitionForm } from './pages/Competitions.jsx';
import Profile, { Compare } from './pages/Profile.jsx';
import Community, { GroupDetail, GroupJoin } from './pages/Community.jsx';
import Achievements from './pages/Achievements.jsx';
import Gear from './pages/Gear.jsx';
import Assistant from './pages/Assistant.jsx';
import Trips, { TripDetail } from './pages/Trips.jsx';
import Wrapped from './pages/Wrapped.jsx';
import Settings, { Notifications, Admin } from './pages/Settings.jsx';
import { tr } from './lib/i18n.js';

function Toasts() {
  const { toasts } = useApp();
  return <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Gate() {
  const { user, booting, settings } = useApp();
  if (booting) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><div className="col" style={{ alignItems: 'center' }}><Logo size={64} /><span className="slogan">Every PB makes history</span></div></div>;
  if (!user) return <Auth />;
  return (
    <Routes key={settings.lang}>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="pb" element={<PBTracker />} />
        <Route path="pb/:species" element={<SpeciesPB />} />
        <Route path="catches" element={<Catches />} />
        <Route path="catch/new" element={<CatchForm />} />
        <Route path="catch/:id" element={<CatchDetail />} />
        <Route path="catch/:id/edit" element={<CatchForm />} />
        <Route path="stats" element={<Stats />} />
        <Route path="map" element={<MapPage />} />
        <Route path="competitions" element={<Competitions />} />
        <Route path="competitions/new" element={<CompetitionForm />} />
        <Route path="competitions/:id" element={<CompetitionDetail />} />
        <Route path="competitions/:id/edit" element={<CompetitionForm />} />
        <Route path="community" element={<Community />} />
        <Route path="groups/join/:code" element={<GroupJoin />} />
        <Route path="groups/:id" element={<GroupDetail />} />
        <Route path="u/:id" element={<Profile />} />
        <Route path="compare/:id" element={<Compare />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="gear" element={<Gear />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="trips" element={<Trips />} />
        <Route path="trips/:id" element={<TripDetail />} />
        <Route path="wrapped" element={<Wrapped />} />
        <Route path="settings" element={<Settings />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="admin" element={<Admin />} />
        <Route path="menu" element={<MenuPage />} />
        <Route path="*" element={<div className="empty"><div className="ico">🎣</div><h2>404</h2><p>{tr('Sidan finns inte – fisken kom loss.', 'Page not found – the fish got away.')}</p></div>} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ScrollTop />
        <Gate />
        <Toasts />
      </AppProvider>
    </BrowserRouter>
  );
}
