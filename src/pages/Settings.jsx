import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api, syncOutbox, getToken } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { speciesName } from '../../shared/species.js';
import { ACHIEVEMENTS } from '../../shared/achievements.js';
import { fmtDateTime, since, formatWeight } from '../lib/format.js';
import { PageHead, Seg, Switch, Field, Modal, Empty, Avatar } from '../components/ui.jsx';

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });

const b64ToUint8 = (b) => { const p = '='.repeat((4 - (b.length % 4)) % 4); const raw = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };

export async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('unsupported');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await api('/push/key');
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) });
  await api('/push/subscribe', { method: 'POST', body: sub.toJSON() });
  return true;
}

export default function Settings() {
  const { user, setUser, settings, setSettings, logout, toast, pending, reloadMine } = useApp();
  const nav = useNavigate();
  const [pushState, setPushState] = useState('unknown');
  const [pw, setPw] = useState(null);
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState('');
  const p = user.privacy;
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { setPushState('unsupported'); return; }
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setPushState(s ? 'on' : Notification.permission === 'denied' ? 'denied' : 'off')).catch(() => setPushState('off'));
    if (location.hash === '#privacy') setTimeout(() => document.getElementById('privacy')?.scrollIntoView({ behavior: 'smooth' }), 200);
  }, []);
  const setPrivacy = async (k, v) => { try { const r = await api('/me', { method: 'PATCH', body: { privacy: { [k]: v } } }); setUser(r.user); } catch (e) { toast(errText(e), 'error'); } };
  const setLang = async (lang) => { setSettings({ lang }); try { const r = await api('/me', { method: 'PATCH', body: { lang } }); setUser(r.user); } catch { /* offline */ } };
  const togglePush = async (on) => {
    try {
      if (on) { await enablePush(); setPushState('on'); toast(tr('Pushnotiser aktiverade', 'Push notifications enabled'), 'success'); }
      else { const reg = await navigator.serviceWorker.ready; const s = await reg.pushManager.getSubscription(); if (s) { await api('/push/unsubscribe', { method: 'POST', body: { endpoint: s.endpoint } }); await s.unsubscribe(); } setPushState('off'); }
    } catch (e) { toast(e.message === 'denied' ? tr('Notiser blockerade i webbläsaren', 'Notifications blocked in the browser') : e.message === 'unsupported' ? tr('Stöds inte i denna webbläsare', 'Not supported in this browser') : errText(e), 'error'); }
  };
  const lvl = (k, label, hint) => (
    <div className="row between wrap" style={{ padding: '10px 0', borderBottom: '1px solid var(--line-2)' }}>
      <div><b>{label}</b>{hint && <div className="small muted">{hint}</div>}</div>
      <Seg value={p[k]} onChange={(v) => setPrivacy(k, v)} options={[['public', `🌍 ${tr('Alla', 'Public')}`], ['followers', `👥 ${tr('Följare', 'Followers')}`], ['private', `🔒 ${tr('Bara jag', 'Only me')}`]]} />
    </div>
  );
  const exportData = async () => {
    const res = await fetch('/api/me/export', { headers: { Authorization: `Bearer ${getToken()}` } });
    const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mats-fiske-pb-export.json'; a.click();
  };
  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead title={tr('Inställningar', 'Settings')} />
      <div className="card">
        <h3 style={{ marginBottom: 8 }}>🎨 {tr('Utseende & språk', 'Appearance & language')}</h3>
        <div className="row between wrap" style={{ padding: '10px 0' }}><b>{tr('Tema', 'Theme')}</b><Seg value={settings.theme} onChange={(theme) => setSettings({ theme })} options={[['dark', `🌙 ${tr('Mörkt', 'Dark')}`], ['light', `☀️ ${tr('Ljust', 'Light')}`], ['auto', tr('Auto', 'Auto')]]} /></div>
        <div className="row between wrap" style={{ padding: '10px 0' }}><b>{tr('Språk', 'Language')}</b><Seg value={settings.lang} onChange={setLang} options={[['sv', '🇸🇪 Svenska'], ['en', '🇬🇧 English']]} /></div>
        <Switch label={tr('Visa demodata', 'Show demo data')} hint={tr('Demonstrationsfångster, -tävlingar och -fiskare märkta DEMO.', 'Demonstration catches, competitions and anglers labelled DEMO.')} checked={settings.showDemo} onChange={(showDemo) => setSettings({ showDemo })} />
        <Switch label={tr('Reducerad rörelse', 'Reduced motion')} checked={settings.reducedMotion} onChange={(reducedMotion) => setSettings({ reducedMotion })} />
      </div>

      <div className="card section" id="privacy">
        <h3 style={{ marginBottom: 4 }}>🔒 {tr('Sekretess', 'Privacy')}</h3>
        <p className="small muted" style={{ marginBottom: 8 }}>{tr('Välj vad som syns publikt. Fiskeplatser är alltid privata som standard.', 'Choose what is visible publicly. Fishing locations are always private by default.')}</p>
        {lvl('profile', tr('Profil', 'Profile'), tr('Bio, region, favoriter', 'Bio, region, favourites'))}
        {lvl('pbs', tr('PB-samling & topplistor', 'PB collection & leaderboards'))}
        {lvl('achievements', tr('Märken & nivå', 'Badges & level'))}
        {lvl('competitions', tr('Tävlingshistorik', 'Competition history'))}
        {lvl('gear', tr('Utrustning', 'Equipment'))}
        {lvl('goals', tr('Mål', 'Goals'))}
        {lvl('defaultCatchVisibility', tr('Standard för nya fångster', 'Default for new catches'))}
        <div className="row between wrap" style={{ padding: '10px 0' }}>
          <div><b>{tr('Standard för platsdelning', 'Default location sharing')}</b><div className="small muted">{tr('Gäller nya fångster', 'Applies to new catches')}</div></div>
          <Seg value={p.defaultLocationPrivacy} onChange={(v) => setPrivacy('defaultLocationPrivacy', v)} options={[['hidden', `🔒 ${tr('Dold', 'Hidden')}`], ['approx', `〰️ ${tr('Ungefärlig', 'Approx.')}`], ['exact', `📍 ${tr('Exakt', 'Exact')}`]]} />
        </div>
      </div>

      <div className="card section">
        <h3 style={{ marginBottom: 4 }}>🔔 {tr('Notiser', 'Notifications')}</h3>
        <Switch label={tr('Pushnotiser', 'Push notifications')} hint={pushState === 'unsupported' ? tr('Stöds inte här – installera appen på hemskärmen (iOS 16.4+) eller använd en modern webbläsare.', 'Not supported here – install the app to the home screen (iOS 16.4+) or use a modern browser.') : tr('När vänner slår PB, kommentarer, tävlingsresultat m.m.', 'When friends break PBs, comments, competition results etc.')} checked={pushState === 'on'} onChange={togglePush} />
        {pushState === 'on' && <button className="btn sm" onClick={() => api('/push/test', { method: 'POST' }).then(() => toast(tr('Testnotis skickad', 'Test notification sent'), 'success'))}>{tr('Skicka testnotis', 'Send test notification')}</button>}
      </div>

      <div className="card section">
        <h3 style={{ marginBottom: 8 }}>📴 {tr('Offline & app', 'Offline & app')}</h3>
        <p className="small muted">{pending.length ? tr(`${pending.length} fångst(er) väntar på synkning.`, `${pending.length} catch(es) waiting to sync.`) : tr('Allt är synkat ✓', 'Everything is synced ✓')}</p>
        <div className="row wrap" style={{ marginTop: 10 }}>
          <button className="btn sm" onClick={async () => { const n = await syncOutbox(); toast(tr(`${n} synkade`, `${n} synced`)); reloadMine(); }}>⟳ {tr('Synka nu', 'Sync now')}</button>
          <button className="btn sm" onClick={async () => { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; } else toast(tr('Använd webbläsarens meny → “Lägg till på hemskärmen”', 'Use the browser menu → “Add to Home Screen”')); }}>📲 {tr('Installera appen', 'Install the app')}</button>
        </div>
      </div>

      <div className="card section">
        <h3 style={{ marginBottom: 8 }}>👤 {tr('Konto', 'Account')}</h3>
        <p className="small muted">{user.email} · @{user.username}</p>
        <div className="row wrap" style={{ marginTop: 12 }}>
          <Link className="btn sm" to={`/u/${user.id}`}>{tr('Redigera profil', 'Edit profile')}</Link>
          <button className="btn sm" onClick={() => setPw({ current: '', next: '' })}>{tr('Byt lösenord', 'Change password')}</button>
          <button className="btn sm" onClick={exportData}>⬇ {tr('Exportera mina data', 'Export my data')}</button>
          <button className="btn sm" onClick={async () => { await api('/auth/logout-all', { method: 'POST' }); logout(); nav('/'); }}>{tr('Logga ut överallt', 'Log out everywhere')}</button>
          <button className="btn sm" onClick={() => { logout(); nav('/'); }}>{tr('Logga ut', 'Log out')}</button>
          <button className="btn sm danger" onClick={() => setDelOpen(true)}>{tr('Radera konto', 'Delete account')}</button>
        </div>
      </div>
      <p className="tiny dim" style={{ margin: '20px 4px' }}>Mats Fiske PB · Every catch tells a story. Every PB makes history. · {tr('Väder', 'Weather')}: Open-Meteo · {tr('Kartor', 'Maps')}: © OpenStreetMap, CARTO, Esri</p>

      <Modal open={!!pw} onClose={() => setPw(null)} title={tr('Byt lösenord', 'Change password')} footer={<button className="btn primary" onClick={async () => { try { const r = await api('/me/password', { method: 'POST', body: pw }); localStorage.setItem('mfpb.token', r.token); location.reload(); } catch (e) { toast(errText(e), 'error'); } }}>{tr('Spara', 'Save')}</button>}>
        {pw && <div className="col" style={{ gap: 12 }}><Field label={tr('Nuvarande', 'Current')}><input type="password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></Field><Field label={tr('Nytt (minst 8 tecken)', 'New (min 8 chars)')}><input type="password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></Field></div>}
      </Modal>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title={tr('Radera konto', 'Delete account')} footer={<button className="btn danger" onClick={async () => { try { await api('/me', { method: 'DELETE', body: { password: delPw } }); logout(); nav('/'); } catch (e) { toast(errText(e), 'error'); } }}>{tr('Radera permanent', 'Delete permanently')}</button>}>
        <p className="muted" style={{ marginBottom: 12 }}>{tr('Alla fångster, foton, turer och tävlingsdata raderas permanent.', 'All catches, photos, trips and competition data are deleted permanently.')}</p>
        <Field label={tr('Bekräfta med lösenord', 'Confirm with password')}><input type="password" className="input" value={delPw} onChange={(e) => setDelPw(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}

const NTEXT = (n, L) => {
  const p = n.payload;
  switch (n.type) {
    case 'friend_pb': return ['🏆', tr(`${p.user} slog nytt PB: ${speciesName(p.species, L)} ${formatWeight(p.weight_g)}!`, `${p.user} broke a PB: ${speciesName(p.species, L)} ${formatWeight(p.weight_g)}!`), p.catch_id ? `/catch/${p.catch_id}` : `/u/${p.user_id}`];
    case 'own_pb': return ['🔥', tr(`Nytt personbästa: ${speciesName(p.species, L)} ${formatWeight(p.weight_g)}`, `New personal best: ${speciesName(p.species, L)} ${formatWeight(p.weight_g)}`), `/catch/${p.catch_id}`];
    case 'like': return ['♥', tr(`${p.user} gillade din fångst`, `${p.user} liked your catch`), `/catch/${p.catch_id}`];
    case 'comment': return ['💬', tr(`${p.user} kommenterade: “${p.body}”`, `${p.user} commented: “${p.body}”`), `/catch/${p.catch_id}`];
    case 'follow': return ['👋', tr(`${p.user} började följa dig`, `${p.user} started following you`), `/u/${p.user_id}`];
    case 'achievement': { const a = ACHIEVEMENTS.find((x) => x.code === p.code); return [a?.icon || '🏅', tr(`Nytt märke: ${a?.sv[0]}`, `New badge: ${a?.en[0]}`), '/achievements']; }
    case 'comp_join': return ['🚩', tr(`${p.user} gick med i ${p.title}`, `${p.user} joined ${p.title}`), `/competitions/${p.comp_id}`];
    case 'entry_pending': return ['✋', tr(`${p.user} anmälde en fångst i ${p.title} – granska`, `${p.user} submitted a catch in ${p.title} – review`), `/competitions/${p.comp_id}`];
    case 'entry_reviewed': return [p.status === 'approved' ? '✅' : '❌', tr(`Din fångst i ${p.title} blev ${p.status === 'approved' ? 'godkänd' : 'underkänd'}`, `Your catch in ${p.title} was ${p.status}`), `/competitions/${p.comp_id}`];
    case 'comp_result': return [p.rank === 1 ? '👑' : '🏁', tr(`Resultat i ${p.title}: du kom #${p.rank}`, `Results in ${p.title}: you placed #${p.rank}`), `/competitions/${p.comp_id}`];
    case 'report': return ['⚑', tr('Ny anmälan att granska', 'New report to review'), '/admin'];
    case 'test': return ['🎣', tr('Testnotis – allt fungerar!', 'Test notification – all good!'), '/settings'];
    default: return ['🔔', n.type, '/'];
  }
};
export { NTEXT };

export function Notifications() {
  const { setUnread } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const { data } = useLoad(() => api('/notifications', { cacheKey: 'notifications' }), []);
  useEffect(() => { if (data && data.unread) api('/notifications/read', { method: 'POST' }).then(() => setUnread(0)).catch(() => {}); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ maxWidth: 720 }}>
      <PageHead title={tr('Notiser', 'Notifications')} />
      <div className="card">
        {(data?.notifications || []).map((n) => { const [ico, text, href] = NTEXT(n, L); return (
          <div key={n.id} className={`notif ${n.read ? '' : 'unread'}`} onClick={() => nav(href)}><div style={{ fontSize: 24, width: 34, textAlign: 'center' }}>{ico}</div><div className="grow"><div>{text}</div><div className="tiny dim">{since(n.created_at)}</div></div></div>
        ); })}
        {data && !data.notifications.length && <Empty icon="🔔" title={tr('Inga notiser ännu', 'No notifications yet')} />}
      </div>
    </div>
  );
}

export function Admin() {
  const { toast, user } = useApp();
  const reports = useLoad(() => api('/admin/reports'), []);
  const sources = useLoad(() => api('/admin/sources'), []);
  const [src, setSrc] = useState({ name: '', url: '', kind: 'ics' });
  if (user.role !== 'admin') return <Empty icon="🛡️" title={tr('Endast moderatorer', 'Moderators only')} />;
  const resolve = async (id, action) => { await api(`/admin/reports/${id}/resolve`, { method: 'POST', body: { action } }); reports.reload(); toast(tr('Åtgärdat', 'Resolved'), 'success'); };
  const addSource = async () => { try { const r = await api('/admin/sources', { method: 'POST', body: src }); toast(r.result.ok ? tr(`Importerade ${r.result.imported} tävlingar`, `Imported ${r.result.imported} competitions`) : `${tr('Fel', 'Error')}: ${r.result.error}`, r.result.ok ? 'success' : 'error'); setSrc({ name: '', url: '', kind: 'ics' }); sources.reload(); } catch (e) { toast(errText(e), 'error'); } };
  const targetLink = (r) => ({ catch: `/catch/${r.target_id}`, user: `/u/${r.target_id}`, competition: `/competitions/${r.target_id}` }[r.target_type]);
  return (
    <div>
      <PageHead title={tr('Moderering', 'Moderation')} sub={tr('Hantera anmält innehåll och externa tävlingskällor.', 'Handle reported content and external competition sources.')} />
      <div className="card">
        <h3 style={{ marginBottom: 10 }}>⚑ {tr('Anmälningar', 'Reports')}</h3>
        <table className="tbl"><thead><tr><th>{tr('Typ', 'Type')}</th><th>{tr('Innehåll', 'Content')}</th><th>{tr('Anledning', 'Reason')}</th><th>{tr('Status', 'Status')}</th><th></th></tr></thead>
          <tbody>{(reports.data?.reports || []).map((r) => (
            <tr key={r.id}><td><span className="badge">{r.target_type}</span></td>
              <td className="small">{targetLink(r) ? <Link className="link" to={targetLink(r)}>#{r.target_id}</Link> : `#${r.target_id}`} {r.target ? (r.target.body || r.target.title || r.target.username || r.target.notes || r.target.species || '') : tr('(borttaget)', '(removed)')}{r.target?.hidden ? ' · 🙈' : ''}{r.target?.banned ? ' · ⛔' : ''}</td>
              <td className="small">{r.reason}<div className="tiny dim">@{r.reporter} · {fmtDateTime(r.created_at)}</div></td>
              <td>{r.status === 'open' ? <span className="badge warn">{tr('Öppen', 'Open')}</span> : <span className="badge">{r.resolution}</span>}</td>
              <td>{r.status === 'open' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => resolve(r.id, 'dismiss')}>{tr('Avfärda', 'Dismiss')}</button>{r.target_type !== 'user' && <button className="btn sm" onClick={() => resolve(r.id, 'hide')}>{tr('Dölj', 'Hide')}</button>}<button className="btn sm danger" onClick={() => resolve(r.id, 'ban')}>{tr('Stäng av', 'Ban')}</button></div>}</td></tr>
          ))}</tbody></table>
        {!reports.data?.reports?.length && <p className="small muted">{tr('Inga anmälningar.', 'No reports.')}</p>}
      </div>
      <div className="card section">
        <h3 style={{ marginBottom: 6 }}>🔌 {tr('Externa tävlingskällor', 'External competition sources')}</h3>
        <p className="small muted" style={{ marginBottom: 12 }}>{tr('Anslut iCal-kalendrar (.ics) eller JSON-flöden från förbund och klubbar. Synkas var 6:e timme.', 'Connect iCal calendars (.ics) or JSON feeds from federations and clubs. Synced every 6 hours.')}</p>
        <div className="list">{(sources.data?.sources || []).map((s) => <div key={s.id} className="list-item" style={{ cursor: 'default' }}><div className="grow"><b>{s.name}</b><div className="tiny dim ellipsis">{s.url}</div><div className="tiny dim">{s.last_sync ? `${since(s.last_sync)} · ${s.last_status}` : ''}</div></div><button className="btn sm" onClick={async () => { const r = await api(`/admin/sources/${s.id}/sync`, { method: 'POST' }); toast(r.result.ok ? `✓ ${r.result.imported}` : r.result.error, r.result.ok ? 'success' : 'error'); sources.reload(); }}>⟳</button><button className="btn sm danger" onClick={async () => { await api(`/admin/sources/${s.id}`, { method: 'DELETE' }); sources.reload(); }}>🗑</button></div>)}</div>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <Field label={tr('Namn', 'Name')}><input className="input" value={src.name} onChange={(e) => setSrc({ ...src, name: e.target.value })} /></Field>
          <Field label={tr('Format', 'Format')}><select className="input" value={src.kind} onChange={(e) => setSrc({ ...src, kind: e.target.value })}><option value="ics">iCal (.ics)</option><option value="json">JSON</option></select></Field>
          <Field label="URL (https)" className="full"><input className="input" type="url" value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} placeholder="https://…/kalender.ics" /></Field>
        </div>
        <button className="btn primary" style={{ marginTop: 12 }} disabled={!src.name || !src.url} onClick={addSource}>{tr('Lägg till & synka', 'Add & sync')}</button>
      </div>
    </div>
  );
}
