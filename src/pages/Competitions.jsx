import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { SPECIES, speciesName } from '../../shared/species.js';
import { fmtDate, fmtDateTime, formatWeight, formatLength, fmtNum, toLocalInput, since } from '../lib/format.js';
import { currentPosition } from '../lib/weather.js';
import MapView from '../components/MapView.jsx';
import CatchMedia from '../components/Media.jsx';
import { PageHead, Seg, Field, Switch, Modal, DemoBadge, Avatar, Empty, Confirm, ReportButton } from '../components/ui.jsx';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SCORING = () => ({ biggest: tr('Största fisk (vikt)', 'Biggest fish (weight)'), biggest_length: tr('Längsta fisk', 'Longest fish'), total_weight: tr('Total vikt', 'Total weight'), total_length: tr('Total längd', 'Total length'), best3: tr('Bästa 3 (vikt)', 'Best 3 (weight)'), best5: tr('Bästa 5 (vikt)', 'Best 5 (weight)') });
const VENUE = () => ({ boat: `🚤 ${tr('Båt', 'Boat')}`, kayak: `🛶 ${tr('Kajak', 'Kayak')}`, shore: `🏞️ ${tr('Land', 'Shore')}`, mixed: `🔀 ${tr('Valfritt', 'Mixed')}`, ice: `🧊 ${tr('Is', 'Ice')}` });
const scoreFmt = (v, unit) => (unit === 'cm' ? formatLength(v) : formatWeight(v));
const RADII = [25, 50, 100, 250, 500];

export default function Competitions() {
  const { settings, toast } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const [qs, setQs] = useSearchParams();
  const [view, setView] = useState(qs.get('view') || 'list');
  const [pos, setPos] = useState(null);
  const [f, setF] = useState({ radius: 'all', custom: 150, species: '', from: '', to: '', fee_max: '', format: '', venue: '', cr: false, mode: '', q: '', when: 'upcoming', mine: false });
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => { currentPosition().then(setPos).catch(() => setPos({ lat: 59.61, lng: 16.55, fallback: true })); }, []);
  const radius = f.radius === 'all' ? null : f.radius === 'custom' ? Number(f.custom) : Number(f.radius);
  const query = new URLSearchParams(Object.entries({ species: f.species, from: f.from, to: f.to, fee_max: f.fee_max, format: f.format, venue: f.venue, cr: f.cr ? '1' : '', mode: f.mode, q: f.q, when: f.when, mine: f.mine ? '1' : '', demo: settings.showDemo ? '' : '0', radius: radius || '', lat: pos?.lat ?? '', lng: pos?.lng ?? '' }).filter(([, v]) => v !== '' && v != null)).toString();
  const { data, loading } = useLoad(() => api(`/competitions?${query}`, { cacheKey: `comps:${query}` }), [query]);
  const list = data?.competitions || [];
  const invite = async () => {
    const code = prompt(tr('Ange inbjudningskod', 'Enter invitation code'));
    if (!code) return;
    try { const r = await api(`/competitions/invite/${encodeURIComponent(code.trim())}`); nav(`/competitions/${r.id}?code=${encodeURIComponent(code.trim())}`); } catch (e) { toast(errText(e), 'error'); }
  };
  const groups = useMemo(() => [{ name: tr('Tävlingar', 'Competitions'), markers: list.filter((c) => c.lat != null).map((c) => ({ lat: c.lat, lng: c.lng, emoji: c.mode === 'digital' ? '📱' : '🚩', color: c.joined ? '#c6ff3d' : '#e86a92', html: `<b>${esc(c.title)}</b>${c.is_demo ? ' <span style="color:#ffb547;font-size:11px">DEMO</span>' : ''}<br/>${esc(fmtDate(c.start_at))} · ${esc(c.location_name)}${c.distance_km != null ? ` · ${c.distance_km} km` : ''}<br/><a data-href="/competitions/${c.id}" href="#" style="color:#7fbf1f;font-weight:700">${tr('Öppna', 'Open')} →</a>` })) }], [list]);
  const active = ['species', 'from', 'to', 'fee_max', 'format', 'venue', 'mode', 'q'].filter((k) => f[k]).length + (f.cr ? 1 : 0);
  return (
    <div>
      <PageHead title={tr('Tävlingar', 'Competitions')} sub={tr('Hitta fisketävlingar nära dig, eller skapa en egen helgkamp med vännerna på under en minut.', 'Find fishing competitions near you, or create a weekend contest with friends in under a minute.')}>
        <button className="btn" onClick={invite}>🔑 {tr('Inbjudningskod', 'Invite code')}</button>
        <Link to="/competitions/new" className="btn primary">＋ {tr('Skapa tävling', 'Create competition')}</Link>
      </PageHead>
      <div className="row wrap between" style={{ marginBottom: 12 }}>
        <Seg value={f.when} onChange={(when) => setF({ ...f, when })} options={[['upcoming', tr('Kommande & pågående', 'Upcoming & live')], ['past', tr('Avslutade', 'Finished')]]} />
        <div className="row"><Seg value={view} onChange={(v) => { setView(v); setQs({ view: v }); }} options={[['list', `☰ ${tr('Lista', 'List')}`], ['map', `🗺️ ${tr('Karta', 'Map')}`]]} /></div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="small muted" style={{ marginBottom: 8 }}>📍 {tr('Avstånd från', 'Distance from')} {pos?.fallback ? tr('Västerås (standard – tillåt plats för din position)', 'Västerås (default – allow location for your position)') : tr('din position', 'your position')}</div>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {RADII.map((r) => <button key={r} className={`chip ${f.radius === String(r) ? 'on' : ''}`} onClick={() => setF({ ...f, radius: String(r) })}>{r} km</button>)}
          <button className={`chip ${f.radius === 'all' ? 'on' : ''}`} onClick={() => setF({ ...f, radius: 'all' })}>🇸🇪 {tr('Hela landet', 'Entire country')}</button>
          <button className={`chip ${f.radius === 'custom' ? 'on' : ''}`} onClick={() => setF({ ...f, radius: 'custom' })}>✎ {tr('Egen radie', 'Custom radius')}</button>
        </div>
        {f.radius === 'custom' && <div className="row" style={{ marginTop: 12 }}><input type="range" min="5" max="1500" step="5" value={f.custom} onChange={(e) => setF({ ...f, custom: e.target.value })} style={{ flex: 1, accentColor: 'var(--accent)' }} aria-label={tr('Radie', 'Radius')} /><b className="num" style={{ fontSize: 20, width: 80, textAlign: 'right' }}>{f.custom} km</b></div>}
        <div className="row wrap" style={{ marginTop: 12 }}>
          <input className="input" style={{ maxWidth: 260 }} placeholder={tr('Sök namn, ort, arrangör…', 'Search name, place, organiser…')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <button className="btn sm" onClick={() => setShowFilters(!showFilters)}>⚙️ {tr('Filter', 'Filters')}{active ? ` (${active})` : ''}</button>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={f.mine} onChange={(e) => setF({ ...f, mine: e.target.checked })} /> {tr('Mina tävlingar', 'My competitions')}</label>
        </div>
        {showFilters && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', marginTop: 14 }}>
            <Field label={tr('Art', 'Species')}><select className="input" value={f.species} onChange={(e) => setF({ ...f, species: e.target.value })}><option value="">{tr('Alla', 'All')}</option>{SPECIES.map((s) => <option key={s.id} value={s.id}>{speciesName(s.id, L)}</option>)}</select></Field>
            <Field label={tr('Från datum', 'From date')}><input type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
            <Field label={tr('Till datum', 'To date')}><input type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            <Field label={tr('Max avgift (kr)', 'Max fee (SEK)')}><input type="number" min="0" className="input" value={f.fee_max} onChange={(e) => setF({ ...f, fee_max: e.target.value })} placeholder="∞" /></Field>
            <Field label={tr('Format', 'Format')}><select className="input" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })}><option value="">{tr('Alla', 'All')}</option><option value="individual">{tr('Individuell', 'Individual')}</option><option value="team">{tr('Lag', 'Team')}</option></select></Field>
            <Field label={tr('Fiskesätt', 'Venue')}><select className="input" value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })}><option value="">{tr('Alla', 'All')}</option>{Object.entries(VENUE()).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label={tr('Typ', 'Type')}><select className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="">{tr('Alla', 'All')}</option><option value="physical">{tr('Fysisk', 'Physical')}</option><option value="digital">{tr('Digital', 'Digital')}</option></select></Field>
            <Field label="Catch & release"><label className="row" style={{ minHeight: 46 }}><input type="checkbox" checked={f.cr} onChange={(e) => setF({ ...f, cr: e.target.checked })} /> {tr('Endast C&R', 'C&R only')}</label></Field>
            <div className="row" style={{ alignItems: 'flex-end' }}><button className="btn sm ghost" onClick={() => setF({ ...f, species: '', from: '', to: '', fee_max: '', format: '', venue: '', cr: false, mode: '', q: '' })}>✕ {tr('Rensa', 'Clear')}</button></div>
          </div>
        )}
      </div>
      {view === 'map' ? <MapView groups={groups} circle={radius && pos ? { ...pos, radius } : null} center={[62, 16]} zoom={5} /> : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
          {loading && !data && [1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 200 }} />)}
          {list.map((c, i) => <CompCard key={c.id} c={c} i={i} />)}
        </div>
      )}
      {!loading && !list.length && <Empty icon="🚩" title={tr('Inga tävlingar matchar', 'No competitions match')} action={<Link to="/competitions/new" className="btn primary">{tr('Skapa en egen', 'Create your own')}</Link>}>{tr('Prova en större radie eller färre filter.', 'Try a larger radius or fewer filters.')}</Empty>}
      <p className="tiny dim" style={{ marginTop: 18 }}>{tr('Tävlingar publiceras av arrangörer i appen eller importeras från anslutna externa kalendrar (iCal). Demodata är märkt DEMO.', 'Competitions are published by organisers in the app or imported from connected external calendars (iCal). Demo data is labelled DEMO.')}</p>
    </div>
  );
}

function CompCard({ c, i }) {
  const nav = useNavigate();
  const L = getLang();
  const live = new Date(c.start_at) <= new Date() && new Date(c.end_at) >= new Date();
  return (
    <div className={`card hover rise rise-${(i % 5) + 1}`} onClick={() => nav(`/competitions/${c.id}`)} style={{ padding: 0 }}>
      <div style={{ height: 96, position: 'relative', background: `linear-gradient(135deg, var(--forest-2), #0a140e)`, overflow: 'hidden' }}>
        <CatchMedia c={{ id: c.id + 40, species: c.species[0] || 'gadda' }} />
        <div style={{ position: 'absolute', top: 10, left: 10, right: 10 }} className="row between">
          <div className="row" style={{ gap: 6 }}>{live && <span className="badge" style={{ background: '#ff4a4a', color: '#fff' }}>● LIVE</span>}{c.joined && <span className="badge lime">✓ {tr('Anmäld', 'Joined')}</span>}{c.visibility === 'private' && <span className="badge">🔒</span>}</div>
          <div className="row" style={{ gap: 6 }}>{c.source === 'external' && <span className="badge ice">{tr('Extern', 'External')}</span>}<DemoBadge show={c.is_demo} /></div>
        </div>
      </div>
      <div style={{ padding: 16 }}>
        <div className="row between top"><h3 style={{ fontSize: 17 }}>{c.title}</h3>{c.distance_km != null && c.mode !== 'digital' && <span className="badge">{c.distance_km} km</span>}</div>
        <div className="small muted" style={{ margin: '4px 0 10px' }}>📅 {fmtDate(c.start_at)}{fmtDate(c.end_at) !== fmtDate(c.start_at) ? ` – ${fmtDate(c.end_at)}` : ''} · 📍 {c.location_name || '—'}</div>
        <div className="row wrap" style={{ gap: 6 }}>
          {c.species.slice(0, 3).map((s) => <span key={s} className="badge">{speciesName(s, L)}</span>)}
          <span className="badge">{VENUE()[c.venue] || c.venue}</span>
          <span className="badge">{c.format === 'team' ? `👥 ${tr('Lag', 'Team')}` : `👤 ${tr('Individuell', 'Individual')}`}</span>
          {c.mode === 'digital' && <span className="badge ice">📱 {tr('Digital', 'Digital')}</span>}
          {c.catch_release && <span className="badge ice">C&R</span>}
          <span className="badge lime">{c.entry_fee ? `${fmtNum(c.entry_fee)} kr` : tr('Gratis', 'Free')}</span>
        </div>
      </div>
    </div>
  );
}

export function CompetitionDetail() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const code = qs.get('code');
  const { user, toast, mine } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const { data, error, reload } = useLoad(() => api(`/competitions/${id}${code ? `?code=${encodeURIComponent(code)}` : ''}`), [id, code]);
  const [tab, setTab] = useState('leaderboard');
  const [joinOpen, setJoinOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [teamName, setTeamName] = useState('');
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 30000); return () => clearInterval(t); }, [reload]);
  if (error) return <Empty icon="🔒" title={errText(error)} action={<Link className="btn" to="/competitions">{tr('Till tävlingar', 'To competitions')}</Link>} />;
  if (!data) return <div className="skeleton" style={{ height: 400 }} />;
  const c = data.competition;
  const now = new Date();
  const live = new Date(c.start_at) <= now && new Date(c.end_at) >= now;
  const ended = new Date(c.end_at) < now;
  const isOrg = c.is_owner || user.role === 'admin';
  const inviteUrl = `${location.origin}/competitions/${c.id}?code=${c.invite_code}`;
  const join = async (body = {}) => { try { await api(`/competitions/${c.id}/join`, { method: 'POST', body: { ...body, code } }); toast(tr('Du är anmäld! Lycka till 🎣', 'You are in! Good luck 🎣'), 'success'); setJoinOpen(false); reload(); } catch (e) { toast(errText(e), 'error'); } };
  const leave = async () => { await api(`/competitions/${c.id}/leave`, { method: 'POST' }); reload(); };
  const review = async (eid, status) => { await api(`/entries/${eid}/review`, { method: 'POST', body: { status } }); reload(); };
  const finalize = async () => { await api(`/competitions/${c.id}/finalize`, { method: 'POST' }); toast(tr('Resultat publicerade – deltagarna har notifierats', 'Results published – participants notified'), 'success'); reload(); };
  const share = async () => { const url = c.visibility === 'private' ? inviteUrl : `${location.origin}/competitions/${c.id}`; try { if (navigator.share) await navigator.share({ title: c.title, url }); else { await navigator.clipboard.writeText(url); toast(tr('Länk kopierad', 'Link copied'), 'success'); } } catch { /* cancelled */ } };
  const eligible = mine.catches.filter((x) => x.caught_at >= c.start_at && x.caught_at <= c.end_at && (!c.species.length || c.species.includes(x.species)) && (!c.min_length_cm || (x.length_cm || 0) >= c.min_length_cm) && !data.entries.some((e) => e.catch_id === x.id));
  const enter = async (cid) => { try { const r = await api(`/competitions/${c.id}/entries`, { method: 'POST', body: { catch_id: cid } }); toast(r.status === 'pending' ? tr('Väntar på godkännande', 'Awaiting approval') : tr('Fångsten är anmäld!', 'Catch entered!'), 'success'); setEntryOpen(false); reload(); } catch (e) { toast(errText(e), 'error'); } };
  const lb = data.leaderboard;
  const podium = lb.individual.filter((r) => r.score > 0).slice(0, 3);
  return (
    <div>
      <PageHead back="/competitions" title={c.title} sub={<>{fmtDateTime(c.start_at)} – {fmtDateTime(c.end_at)} · {c.location_name} {c.is_demo && <DemoBadge />}</>}>
        <button className="btn" onClick={share}>⤴ {tr('Dela', 'Share')}</button>
        {c.source === 'external' ? (c.registration_url && <a className="btn primary" href={c.registration_url} target="_blank" rel="noopener noreferrer">{tr('Anmälan hos arrangör', 'Register with organiser')} ↗</a>)
          : c.joined ? <>{!ended && <button className="btn primary" onClick={() => setEntryOpen(true)}>＋ {tr('Anmäl fångst', 'Submit catch')}</button>}{!ended && <button className="btn ghost" onClick={leave}>{tr('Lämna', 'Leave')}</button>}</>
          : !ended && <button className="btn primary" onClick={() => (c.format === 'team' ? setJoinOpen(true) : join())}>{tr('Gå med', 'Join')}{c.entry_fee ? ` · ${fmtNum(c.entry_fee)} kr` : ''}</button>}
        {isOrg && <Link className="btn" to={`/competitions/${c.id}/edit`}>✎</Link>}
        {!c.is_owner && <ReportButton type="competition" id={c.id} />}
      </PageHead>

      <div className="row wrap" style={{ gap: 6, marginBottom: 16 }}>
        {live && <span className="badge" style={{ background: '#ff4a4a', color: '#fff' }}>● LIVE</span>}
        {ended && <span className="badge">{c.finalized ? `🏁 ${tr('Slutresultat', 'Final results')}` : tr('Avslutad', 'Ended')}</span>}
        <span className="badge lime">{SCORING()[c.scoring]}</span>
        <span className="badge">{VENUE()[c.venue]}</span><span className="badge">{c.format === 'team' ? `👥 ${tr('Lag', 'Team')}` : `👤 ${tr('Individuell', 'Individual')}`}</span>
        <span className="badge">{c.mode === 'digital' ? `📱 ${tr('Digital', 'Digital')}` : `📍 ${tr('Fysisk', 'Physical')}`}</span>
        {c.catch_release && <span className="badge ice">Catch & release</span>}
        {c.min_length_cm > 0 && <span className="badge">📏 min {c.min_length_cm} cm</span>}
        {c.photo_required && <span className="badge">📷 {tr('Foto krävs', 'Photo required')}</span>}
        {c.manual_approval && <span className="badge">✋ {tr('Manuell granskning', 'Manual approval')}</span>}
        {c.species.map((s) => <span key={s} className="badge">{speciesName(s, L)}</span>)}
        <span className="badge">👥 {c.participants}{c.max_participants ? ` / ${c.max_participants}` : ''}</span>
      </div>

      {podium.length > 0 && (
        <div className="podium" style={{ marginBottom: 18 }}>
          {[1, 0, 2].map((i) => podium[i] && (
            <div key={i} className="card rise" style={{ textAlign: 'center', padding: '12px 6px', paddingTop: i === 0 ? 22 : 12, minWidth: 0, background: i === 0 ? 'linear-gradient(180deg, rgba(245,207,91,.18), var(--surface))' : undefined }}>
              <div style={{ fontSize: i === 0 ? 40 : 30 }}>{['🥇', '🥈', '🥉'][i]}</div>
              <div style={{ display: "flex", justifyContent: "center" }}><Avatar user={podium[i]} /></div><b className="ellipsis" style={{ display: 'block', marginTop: 6 }}>{podium[i].username}</b>
              <div className="num accent" style={{ fontSize: i === 0 ? 26 : 19 }}>{scoreFmt(podium[i].score, podium[i].unit)}</div>
            </div>
          ))}
        </div>
      )}

      <Seg value={tab} onChange={setTab} options={[['leaderboard', `🏆 ${tr('Topplista', 'Leaderboard')}`], ['info', `📋 ${tr('Info & regler', 'Info & rules')}`], ['entries', `🐟 ${tr('Fångster', 'Catches')} (${data.entries.length})`], ['participants', `👥 ${tr('Deltagare', 'Participants')}`], ...(isOrg ? [['admin', `🛠️ ${tr('Arrangör', 'Organiser')}`]] : [])]} />
      <div className="card" style={{ marginTop: 14 }}>
        {tab === 'leaderboard' && (
          <div>
            <div className="row between" style={{ marginBottom: 8 }}><h3>{live ? `● ${tr('Live-topplista', 'Live leaderboard')}` : tr('Topplista', 'Leaderboard')}</h3><span className="tiny dim">{tr('Uppdateras automatiskt', 'Updates automatically')}</span></div>
            {lb.individual.map((r) => (
              <div key={r.user_id} className={`leader ${r.rank <= 3 && r.score > 0 ? `p${r.rank}` : ''} ${r.user_id === user.id ? 'me' : ''}`}>
                <div className="pos">{r.rank}</div><Avatar user={r} size="sm" />
                <div className="grow"><Link to={`/u/${r.user_id}`}><b>{r.display_name || r.username}</b></Link><div className="small muted">{r.entries} {tr('fångster', 'catches')}{r.team_name ? ` · ${r.team_name}` : ''}{r.best ? ` · ${tr('störst', 'best')} ${speciesName(r.best.species, L)} ${formatWeight(r.best.weight_g)}` : ''}</div></div>
                <div className="num" style={{ fontSize: 22 }}>{r.score ? scoreFmt(r.score, r.unit) : '–'}</div>
              </div>
            ))}
            {!lb.individual.length && <p className="muted small">{tr('Inga deltagare ännu.', 'No participants yet.')}</p>}
            {lb.teams.length > 0 && <><h3 style={{ margin: '18px 0 8px' }}>👥 {tr('Lagtopplista', 'Team leaderboard')}</h3>{lb.teams.map((t, i) => <div key={t.team_id} className={`leader ${i < 3 && t.score > 0 ? `p${i + 1}` : ''}`}><div className="pos">{i + 1}</div><div className="grow"><b>{t.name}</b><div className="small muted">{t.members.join(', ')}</div></div><div className="num" style={{ fontSize: 22 }}>{scoreFmt(t.score, t.unit)}</div></div>)}</>}
          </div>
        )}
        {tab === 'info' && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
            <div className="col">
              {c.description && <p style={{ whiteSpace: 'pre-wrap' }}>{c.description}</p>}
              <h3>📜 {tr('Regler', 'Rules')}</h3><p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{c.rules || tr('Inga särskilda regler angivna.', 'No specific rules given.')}</p>
              <h3>🏆 {tr('Priser', 'Prizes')}</h3><p className="muted" style={{ whiteSpace: 'pre-wrap' }}>{c.prizes || '–'}</p>
            </div>
            <div className="col">
              <h3>📝 {tr('Anmälan', 'Registration')}</h3>
              <dl className="kv">
                <dt>{tr('Avgift', 'Fee')}</dt><dd>{c.entry_fee ? `${fmtNum(c.entry_fee)} kr` : tr('Gratis', 'Free')}</dd>
                <dt>{tr('Platser', 'Spots')}</dt><dd>{c.max_participants ? `${c.participants} / ${c.max_participants}` : tr('Obegränsat', 'Unlimited')}</dd>
                <dt>{tr('Poängräkning', 'Scoring')}</dt><dd>{SCORING()[c.scoring]}</dd>
              </dl>
              {c.registration_url && <a className="btn sm" href={c.registration_url} target="_blank" rel="noopener noreferrer">{tr('Extern anmälan', 'External registration')} ↗</a>}
              <h3>🧑‍✈️ {tr('Arrangör', 'Organiser')}</h3>
              <p>{c.organiser_name || data.owner?.display_name}</p>{c.organiser_contact && <p className="small muted">{c.organiser_contact}</p>}
              {data.owner && <Link to={`/u/${data.owner.id}`} className="row small"><Avatar user={data.owner} size="sm" /> @{data.owner.username}</Link>}
              {c.source === 'external' && c.source_url && <p className="tiny dim">{tr('Källa', 'Source')}: {c.source_url}</p>}
              {c.lat != null && <MapView className="map sm" groups={[{ name: 'Plats', markers: [{ lat: c.lat, lng: c.lng, emoji: '🚩', color: '#e86a92' }] }]} />}
            </div>
          </div>
        )}
        {tab === 'entries' && (
          <div className="list">
            {data.entries.map((e) => (
              <div key={e.id} className="list-item" onClick={() => nav(`/catch/${e.catch_id}`)}>
                <div className="thumb"><CatchMedia c={{ id: e.catch_id, species: e.species, media: e.media }} /></div>
                <div className="grow"><b>{speciesName(e.species, L)} · {formatWeight(e.weight_g)} · {formatLength(e.length_cm)}</b><div className="small muted">@{e.username} · {fmtDateTime(e.caught_at)}</div></div>
                <span className={`badge ${e.status === 'approved' ? 'lime' : e.status === 'rejected' ? 'warn' : ''}`}>{e.status === 'approved' ? '✓' : e.status === 'rejected' ? '✕' : '⏳'} {e.status === 'approved' ? tr('Godkänd', 'Approved') : e.status === 'rejected' ? tr('Underkänd', 'Rejected') : tr('Väntar', 'Pending')}</span>
              </div>
            ))}
            {!data.entries.length && <p className="muted small">{tr('Inga fångster anmälda ännu.', 'No catches submitted yet.')}</p>}
          </div>
        )}
        {tab === 'participants' && (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {data.participants.map((p) => <Link key={p.user_id} to={`/u/${p.user_id}`} className="row"><Avatar user={p} /><div><b>{p.display_name || p.username}</b><div className="small muted">{data.teams.find((t) => t.id === p.team_id)?.name || `@${p.username}`}</div></div></Link>)}
          </div>
        )}
        {tab === 'admin' && isOrg && (
          <div className="col" style={{ gap: 16 }}>
            {c.visibility === 'private' && <div><h3>🔗 {tr('Inbjudningslänk', 'Invitation link')}</h3><div className="row" style={{ marginTop: 8 }}><input className="input" readOnly value={inviteUrl} onFocus={(e) => e.target.select()} /><button className="btn" onClick={() => { navigator.clipboard?.writeText(inviteUrl); toast(tr('Kopierad', 'Copied'), 'success'); }}>{tr('Kopiera', 'Copy')}</button></div><p className="tiny dim">{tr('Kod', 'Code')}: <b>{c.invite_code}</b></p></div>}
            <div><h3>✋ {tr('Granska fångster', 'Review catches')}</h3>
              {data.entries.filter((e) => e.status === 'pending').map((e) => (
                <div key={e.id} className="list-item" style={{ cursor: 'default' }}>
                  <div className="thumb"><CatchMedia c={{ id: e.catch_id, species: e.species, media: e.media }} /></div>
                  <div className="grow"><b>@{e.username}: {speciesName(e.species, L)} {formatWeight(e.weight_g)} / {formatLength(e.length_cm)}</b><div className="small muted">{fmtDateTime(e.caught_at)} · {e.media?.length ? `📷 ${e.media.length}` : tr('Inget foto', 'No photo')}</div></div>
                  <Link className="btn sm" to={`/catch/${e.catch_id}`}>👁</Link><button className="btn sm primary" onClick={() => review(e.id, 'approved')}>✓</button><button className="btn sm danger" onClick={() => review(e.id, 'rejected')}>✕</button>
                </div>
              ))}
              {!data.entries.some((e) => e.status === 'pending') && <p className="small muted">{tr('Inga fångster väntar.', 'Nothing waiting.')}</p>}
            </div>
            {c.format === 'team' && <div><h3>👥 {tr('Lag', 'Teams')}</h3>
              {data.participants.map((p) => <div key={p.user_id} className="row between" style={{ padding: '6px 0' }}><span>@{p.username}</span><select className="input" style={{ width: 200 }} value={p.team_id || ''} onChange={async (e) => { await api(`/competitions/${c.id}/assign`, { method: 'POST', body: { user_id: p.user_id, team_id: e.target.value || null } }); reload(); }}><option value="">—</option>{data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>)}
              <form className="row" style={{ marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); if (!teamName) return; await api(`/competitions/${c.id}/teams`, { method: 'POST', body: { name: teamName } }); setTeamName(''); reload(); }}><input className="input" placeholder={tr('Nytt lagnamn', 'New team name')} value={teamName} onChange={(e) => setTeamName(e.target.value)} /><button className="btn">＋</button></form>
            </div>}
            <div className="row wrap"><button className="btn primary" onClick={finalize}>🏁 {tr('Avsluta & publicera resultat', 'Finish & publish results')}</button><button className="btn danger" onClick={() => setDel(true)}>{tr('Radera tävling', 'Delete competition')}</button></div>
          </div>
        )}
      </div>

      <Modal open={joinOpen} onClose={() => setJoinOpen(false)} title={tr('Välj lag', 'Choose team')}>
        <div className="list">{data.teams.map((t) => <div key={t.id} className="list-item" onClick={() => join({ team_id: t.id })}><b className="grow">{t.name}</b><span className="small muted">{data.participants.filter((p) => p.team_id === t.id).length} st</span></div>)}</div>
        <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); join({ team_name: teamName }); }}><input className="input" placeholder={tr('…eller skapa nytt lag', '…or create a new team')} value={teamName} onChange={(e) => setTeamName(e.target.value)} /><button className="btn primary" disabled={!teamName}>{tr('Skapa', 'Create')}</button></form>
      </Modal>
      <Modal open={entryOpen} onClose={() => setEntryOpen(false)} title={tr('Anmäl fångst', 'Submit catch')}>
        <p className="small muted" style={{ marginBottom: 10 }}>{tr('Fångster inom tävlingsperioden som uppfyller reglerna:', 'Catches within the competition window that meet the rules:')}</p>
        <div className="list">{eligible.map((x) => <div key={x.id} className="list-item" onClick={() => enter(x.id)}><div className="thumb"><CatchMedia c={x} /></div><div className="grow"><b>{speciesName(x.species, L)} {formatWeight(x.weight_g)}</b><div className="small muted">{fmtDateTime(x.caught_at)} {c.photo_required && !x.media?.length ? `· ⚠️ ${tr('foto saknas', 'photo missing')}` : ''}</div></div><span className="btn sm">{tr('Anmäl', 'Submit')}</span></div>)}</div>
        {!eligible.length && <p className="muted">{tr('Inga giltiga fångster ännu.', 'No eligible catches yet.')}</p>}
        <Link className="btn primary block" style={{ marginTop: 14 }} to="/catch/new">＋ {tr('Registrera ny fångst', 'Register new catch')}</Link>
      </Modal>
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={async () => { await api(`/competitions/${c.id}`, { method: 'DELETE' }); nav('/competitions'); }} title={tr('Radera tävling?', 'Delete competition?')} text={tr('Alla anmälningar tas bort.', 'All entries will be removed.')} />
    </div>
  );
}

const ymdLocal = (d) => toLocalInput(d);
function nextWeekend() {
  // Upcoming (or current) weekend: Saturday 06:00 → Sunday 20:00
  const d = new Date(); const day = d.getDay();
  const sat = new Date(d); sat.setHours(6, 0, 0, 0);
  if (day === 0) sat.setDate(d.getDate() - 1); else sat.setDate(d.getDate() + (6 - day));
  const sun = new Date(sat); sun.setDate(sat.getDate() + 1); sun.setHours(20, 0, 0, 0);
  if (sun < d) { sat.setDate(sat.getDate() + 7); sun.setDate(sun.getDate() + 7); }
  return [sat < d ? d : sat, sun];
}

export function CompetitionForm() {
  const { id } = useParams();
  const { user, toast } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const [sat, sun] = nextWeekend();
  const [step, setStep] = useState(id ? 2 : 0);
  const [f, setF] = useState({ title: tr('Helgkampen', 'Weekend contest'), description: '', rules: '', prizes: '', start_at: ymdLocal(sat), end_at: ymdLocal(sun), location_name: '', region: user?.home_region || '', lat: null, lng: null,
    species: ['gadda', 'abborre'], min_length_cm: '', entry_fee: '', format: 'individual', venue: 'mixed', catch_release: true, mode: 'digital', scoring: 'biggest', visibility: 'private', photo_required: true, manual_approval: false, max_participants: '', organiser_name: '', organiser_contact: '', registration_url: '', teams: [] });
  useEffect(() => { if (id) api(`/competitions/${id}`).then(({ competition: c }) => setF({ ...c, start_at: ymdLocal(c.start_at), end_at: ymdLocal(c.end_at), min_length_cm: c.min_length_cm || '', entry_fee: c.entry_fee || '', max_participants: c.max_participants || '' })); }, [id]);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const presets = [
    { k: 'weekend', ico: '⚡', t: tr('Helgkamp med vänner', 'Weekend with friends'), d: tr('Privat, digital, största fisk', 'Private, digital, biggest fish'), v: { visibility: 'private', mode: 'digital', scoring: 'biggest', format: 'individual' } },
    { k: 'perch', ico: '🎯', t: tr('Abborrkampen', 'Perch battle'), d: tr('Bästa 5 abborrar, C&R', 'Best 5 perch, C&R'), v: { title: tr('Abborrkampen', 'Perch battle'), species: ['abborre'], scoring: 'best5', catch_release: true } },
    { k: 'pike', ico: '🐊', t: tr('Gäddjakten', 'Pike hunt'), d: tr('Längsta gäddan vinner', 'Longest pike wins'), v: { title: tr('Gäddjakten', 'Pike hunt'), species: ['gadda'], scoring: 'biggest_length', catch_release: true } },
    { k: 'club', ico: '🏟️', t: tr('Publik klubbtävling', 'Public club event'), d: tr('Fysisk, anmälningsavgift, manuell granskning', 'Physical, fee, manual approval'), v: { visibility: 'public', mode: 'physical', manual_approval: true, entry_fee: 200 } },
  ];
  const submit = async () => {
    try {
      const body = { ...f, start_at: new Date(f.start_at).toISOString(), end_at: new Date(f.end_at).toISOString() };
      const r = id ? await api(`/competitions/${id}`, { method: 'PUT', body }) : await api('/competitions', { method: 'POST', body });
      toast(id ? tr('Tävlingen uppdaterad', 'Competition updated') : tr('Tävlingen är skapad! Dela inbjudan med vännerna 🚩', 'Competition created! Share the invite with friends 🚩'), 'success');
      nav(`/competitions/${r.competition.id}${!id ? '?created=1' : ''}`, { replace: true });
      if (!id) setTimeout(() => document.querySelector('[role=tab]:last-child')?.click(), 600);
    } catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <div>
      <PageHead back="/competitions" title={id ? tr('Redigera tävling', 'Edit competition') : tr('Skapa tävling', 'Create competition')} sub={!id && tr('Välj en mall, justera och skapa – klart på under en minut.', 'Pick a template, adjust and create – done in under a minute.')} />
      {!id && <div className="steps" style={{ marginBottom: 18 }}>{[0, 1, 2].map((i) => <i key={i} className={step >= i ? 'on' : ''} />)}</div>}
      {step === 0 && (
        <div className="grid g2 stack-sm">
          {presets.map((p) => <button key={p.k} className="card hover" style={{ textAlign: 'left' }} onClick={() => { setF((x) => ({ ...x, ...p.v })); setStep(1); }}><div style={{ fontSize: 30 }}>{p.ico}</div><h3>{p.t}</h3><p className="small muted">{p.d}</p></button>)}
        </div>
      )}
      {step >= 1 && (
        <div className="col" style={{ gap: 14 }}>
          <div className="card form-grid">
            <Field label={tr('Namn', 'Name')} className="full"><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
            <Field label={tr('Start', 'Start')}><input type="datetime-local" className="input" value={f.start_at} onChange={(e) => set('start_at', e.target.value)} /></Field>
            <Field label={tr('Slut', 'End')}><input type="datetime-local" className="input" value={f.end_at} onChange={(e) => set('end_at', e.target.value)} /></Field>
            <Field label={tr('Godkända arter', 'Approved species')} className="full"><div className="chips" style={{ flexWrap: 'wrap' }}>{SPECIES.slice(0, 16).map((s) => <button type="button" key={s.id} className={`chip ${f.species.includes(s.id) ? 'on' : ''}`} onClick={() => set('species', f.species.includes(s.id) ? f.species.filter((x) => x !== s.id) : [...f.species, s.id])}>{speciesName(s.id, L)}</button>)}</div><span className="tiny dim">{tr('Inga valda = alla arter', 'None selected = all species')}</span></Field>
            <Field label={tr('Poängräkning', 'Scoring')} className="full"><div className="chips" style={{ flexWrap: 'wrap' }}>{Object.entries(SCORING()).map(([k, v]) => <button type="button" key={k} className={`chip ${f.scoring === k ? 'on' : ''}`} onClick={() => set('scoring', k)}>{v}</button>)}</div></Field>
            <Field label={tr('Synlighet', 'Visibility')} className="full"><Seg value={f.visibility} onChange={(v) => set('visibility', v)} options={[['private', `🔒 ${tr('Privat – via inbjudan', 'Private – invite only')}`], ['public', `🌍 ${tr('Publik', 'Public')}`]]} /></Field>
          </div>
          {step === 1 && !id && <div className="row wrap"><button className="btn primary" onClick={submit}>⚡ {tr('Skapa nu', 'Create now')}</button><button className="btn" onClick={() => setStep(2)}>{tr('Fler inställningar', 'More settings')} →</button></div>}
          {step === 2 && (
            <>
              <div className="card form-grid">
                <Field label={tr('Format', 'Format')}><Seg value={f.format} onChange={(v) => set('format', v)} options={[['individual', tr('Individuell', 'Individual')], ['team', tr('Lag', 'Team')]]} /></Field>
                <Field label={tr('Typ', 'Type')}><Seg value={f.mode} onChange={(v) => set('mode', v)} options={[['digital', '📱 Digital'], ['physical', `📍 ${tr('Fysisk', 'Physical')}`]]} /></Field>
                <Field label={tr('Fiskesätt', 'Venue')}><select className="input" value={f.venue} onChange={(e) => set('venue', e.target.value)}>{Object.entries(VENUE()).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label={tr('Minsta längd (cm)', 'Minimum length (cm)')}><input className="input" type="number" min="0" value={f.min_length_cm} onChange={(e) => set('min_length_cm', e.target.value)} /></Field>
                <Field label={tr('Anmälningsavgift (kr)', 'Entry fee (SEK)')}><input className="input" type="number" min="0" value={f.entry_fee} onChange={(e) => set('entry_fee', e.target.value)} /></Field>
                <Field label={tr('Max deltagare', 'Max participants')}><input className="input" type="number" min="0" value={f.max_participants} onChange={(e) => set('max_participants', e.target.value)} /></Field>
                <Field label={tr('Plats', 'Location')}><input className="input" value={f.location_name} onChange={(e) => set('location_name', e.target.value)} placeholder="Mälaren, Västerås" /></Field>
                <Field label={tr('Region', 'Region')}><input className="input" value={f.region} onChange={(e) => set('region', e.target.value)} /></Field>
                {f.format === 'team' && <Field label={tr('Lag (kommaseparerade)', 'Teams (comma separated)')} className="full"><input className="input" value={(f.teams || []).join(', ')} onChange={(e) => set('teams', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} placeholder="Gäddgänget, Abborrligan" /></Field>}
                <div className="full"><MapView className="map sm" pick={f.lat != null ? { lat: f.lat, lng: f.lng } : null} onPick={(p) => setF((x) => ({ ...x, ...p }))} fit={false} zoom={5} center={[60, 15]} /><span className="tiny dim">{tr('Tryck på kartan för att sätta tävlingsplatsen (behövs för avståndssökning).', 'Tap the map to set the venue (needed for distance search).')}</span></div>
              </div>
              <div className="card form-grid">
                <Field label={tr('Beskrivning', 'Description')} className="full"><textarea className="input" value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
                <Field label={tr('Egna regler', 'Custom rules')} className="full"><textarea className="input" value={f.rules} onChange={(e) => set('rules', e.target.value)} placeholder={tr('T.ex. mät på mätmatta, max 2 spön…', 'E.g. measure on a board, max 2 rods…')} /></Field>
                <Field label={tr('Priser', 'Prizes')} className="full"><textarea className="input" value={f.prizes} onChange={(e) => set('prizes', e.target.value)} /></Field>
                <Field label={tr('Arrangör', 'Organiser')}><input className="input" value={f.organiser_name} onChange={(e) => set('organiser_name', e.target.value)} placeholder={user?.display_name} /></Field>
                <Field label={tr('Kontakt', 'Contact')}><input className="input" value={f.organiser_contact} onChange={(e) => set('organiser_contact', e.target.value)} /></Field>
                <Field label={tr('Extern anmälningslänk', 'External registration link')} className="full"><input className="input" type="url" value={f.registration_url || ''} onChange={(e) => set('registration_url', e.target.value)} placeholder="https://" /></Field>
              </div>
              <div className="card">
                <Switch label="Catch & release" checked={f.catch_release} onChange={(v) => set('catch_release', v)} />
                <Switch label={tr('Fotoverifiering krävs', 'Photo verification required')} checked={f.photo_required} onChange={(v) => set('photo_required', v)} />
                <Switch label={tr('Manuellt godkännande av fångster', 'Manual catch approval')} hint={tr('Du granskar varje fångst innan den räknas', 'You review every catch before it counts')} checked={f.manual_approval} onChange={(v) => set('manual_approval', v)} />
              </div>
              <button className="btn primary block" onClick={submit} style={{ padding: 16 }}>{id ? tr('Spara', 'Save') : `🚩 ${tr('Skapa tävling', 'Create competition')}`}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
