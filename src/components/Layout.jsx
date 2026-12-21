import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { useApp } from '../lib/store.jsx';
import { tr } from '../lib/i18n.js';
import Celebration from './Celebration.jsx';

export const Logo = ({ size = 38 }) => (
  <div className="logo" style={{ width: size, height: size }}>
    <svg viewBox="0 0 40 40" width={size * 0.66} height={size * 0.66}><path d="M6 20c6-9 17-11 26-3l4-5v16l-4-5c-9 8-20 6-26-3Z" fill="#c6ff3d" /><circle cx="27" cy="18" r="1.8" fill="#0d1404" /></svg>
  </div>
);
export const Brand = () => (
  <Link to="/" className="brand"><Logo /><div><b>Mats Fiske <span>PB</span></b><small>Every PB makes history</small></div></Link>
);

export default function Layout() {
  const { user, unread, online, pending } = useApp();
  const nav = useNavigate();
  const items = [
    ['/', '🏠', tr('Översikt', 'Dashboard')], ['/pb', '🏆', tr('PB-tracker', 'PB Tracker')], ['/catches', '🐟', tr('Fångster', 'Catches')],
    ['/stats', '📊', tr('Statistik', 'Statistics')], ['/map', '🗺️', tr('Karta', 'Map')], ['/competitions', '🚩', tr('Tävlingar', 'Competitions')],
    ['/community', '👥', tr('Community', 'Community')], ['/trips', '📓', tr('Fiskedagbok', 'Trip journal')], ['/achievements', '🏅', tr('Märken', 'Badges')],
    ['/gear', '🧰', tr('Utrustning', 'Gear garage')], ['/assistant', '🧠', tr('Fiskeassistent', 'AI assistant')], ['/wrapped', '🎁', tr('Årets fiske', 'Fishing Wrapped')],
  ];
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><Brand /></div>
        <NavLink to="/catch/new" className="btn primary" style={{ margin: '0 4px 14px' }}>＋ {tr('Registrera fångst', 'Register catch')}</NavLink>
        {items.map(([to, ico, label]) => <NavLink key={to} to={to} end={to === '/'} className="nav"><span className="ico">{ico}</span>{label}</NavLink>)}
        <div className="sep" />
        <NavLink to="/notifications" className="nav"><span className="ico">🔔</span>{tr('Notiser', 'Notifications')}{unread > 0 && <span className="badge lime" style={{ marginLeft: 'auto' }}>{unread}</span>}</NavLink>
        <NavLink to={`/u/${user?.id}`} className="nav"><span className="ico">👤</span>{tr('Min profil', 'My profile')}</NavLink>
        <NavLink to="/settings" className="nav"><span className="ico">⚙️</span>{tr('Inställningar', 'Settings')}</NavLink>
        {user?.role === 'admin' && <NavLink to="/admin" className="nav"><span className="ico">🛡️</span>{tr('Moderering', 'Moderation')}</NavLink>}
        <div style={{ flex: 1 }} />
        <p className="tiny dim" style={{ padding: '10px 8px' }}>Every catch tells a story.<br />Every PB makes history.</p>
      </aside>
      <main className="main">
        <div className="topbar">
          <Brand />
          <div className="row" style={{ gap: 6 }}>
            <button className="btn icon ghost" aria-label={tr('Notiser', 'Notifications')} onClick={() => nav('/notifications')} style={{ position: 'relative' }}>🔔{unread > 0 && <span style={{ position: 'absolute', top: 4, right: 4, width: 9, height: 9, borderRadius: 9, background: 'var(--lime)' }} />}</button>
            <button className="btn icon ghost" aria-label={tr('Meny', 'Menu')} onClick={() => nav('/menu')}>☰</button>
          </div>
        </div>
        {!online && <div className="banner offline" style={{ marginBottom: 14 }}>📴 {tr('Offline-läge – fångster sparas på enheten och synkas automatiskt.', 'Offline mode – catches are saved on the device and synced automatically.')}</div>}
        {online && pending.length > 0 && <div className="banner info" style={{ marginBottom: 14 }}>⏳ {tr(`${pending.length} fångst(er) väntar på synkning…`, `${pending.length} catch(es) waiting to sync…`)}</div>}
        <Outlet />
      </main>
      <nav className="bottomnav">
        <NavLink to="/" end><span className="ico">🏠</span>{tr('Hem', 'Home')}</NavLink>
        <NavLink to="/pb"><span className="ico">🏆</span>PB</NavLink>
        <NavLink to="/catch/new" className="fab" aria-label={tr('Registrera fångst', 'Register catch')}><span className="ico">＋</span></NavLink>
        <NavLink to="/competitions"><span className="ico">🚩</span>{tr('Tävling', 'Compete')}</NavLink>
        <NavLink to="/community"><span className="ico">👥</span>{tr('Socialt', 'Social')}</NavLink>
      </nav>
      <Celebration />
    </div>
  );
}

export function MenuPage() {
  const { user } = useApp();
  const items = [
    ['/catches', '🐟', tr('Mina fångster', 'My catches')], ['/stats', '📊', tr('Statistik', 'Statistics')], ['/map', '🗺️', tr('Fiskekarta', 'Fishing map')],
    ['/trips', '📓', tr('Fiskedagbok', 'Trip journal')], ['/achievements', '🏅', tr('Märken & nivåer', 'Badges & levels')], ['/gear', '🧰', tr('Utrustning', 'Gear garage')],
    ['/assistant', '🧠', tr('Fiskeassistent', 'AI assistant')], ['/wrapped', '🎁', tr('Årets fiske – Wrapped', 'Fishing Wrapped')], [`/u/${user?.id}`, '👤', tr('Min profil', 'My profile')],
    ['/notifications', '🔔', tr('Notiser', 'Notifications')], ['/settings', '⚙️', tr('Inställningar', 'Settings')], ...(user?.role === 'admin' ? [['/admin', '🛡️', tr('Moderering', 'Moderation')]] : []),
  ];
  return (
    <div>
      <h1 style={{ margin: '8px 0 18px' }}>{tr('Meny', 'Menu')}</h1>
      <div className="grid g2">
        {items.map(([to, ico, label], i) => <Link key={to} to={to} className={`card hover rise rise-${(i % 5) + 1}`} style={{ padding: 16 }}><div style={{ fontSize: 26 }}>{ico}</div><b>{label}</b></Link>)}
      </div>
    </div>
  );
}
