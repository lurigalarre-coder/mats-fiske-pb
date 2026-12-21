import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { SPECIES, speciesName, methodName, WEATHER, MOON_PHASES, moonPhaseBucket } from '../../shared/species.js';
import { fmtDate, fmtDateTime, formatWeight, formatLength, since } from '../lib/format.js';
import { sharePBCard } from '../lib/share.js';
import { useMyCatches } from './PB.jsx';
import { CatchTile, CatchRow } from '../components/CatchCard.jsx';
import CatchMedia from '../components/Media.jsx';
import MapView from '../components/MapView.jsx';
import { PageHead, Seg, Empty, DemoBadge, Avatar, ReportButton, Confirm, Modal } from '../components/ui.jsx';
import { progression } from '../../shared/pb.js';

export default function Catches() {
  const all = useMyCatches();
  const L = getLang();
  const [view, setView] = useState('grid');
  const [species, setSpecies] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('date');
  const pbIds = useMemo(() => {
    const ids = new Set(); const by = {};
    for (const c of all) (by[c.species] ||= []).push(c);
    for (const l of Object.values(by)) { const p = progression(l); const w = p.weight.at(-1); const ln = p.length.at(-1); w && ids.add(w.catch.id); ln && ids.add(ln.catch.id); }
    return ids;
  }, [all]);
  let list = all.filter((c) => (!species || c.species === species) && (!q || `${c.water_name} ${c.lure_brand} ${c.lure_model} ${c.notes} ${speciesName(c.species, L)}`.toLowerCase().includes(q.toLowerCase())));
  if (sort === 'weight') list = [...list].sort((a, b) => (b.weight_g || 0) - (a.weight_g || 0));
  if (sort === 'length') list = [...list].sort((a, b) => (b.length_cm || 0) - (a.length_cm || 0));
  const present = [...new Set(all.map((c) => c.species))];
  const [limit, setLimit] = useState(48);
  return (
    <div>
      <PageHead title={tr('Mina fångster', 'My catches')} sub={tr(`${all.length} registrerade fångster`, `${all.length} registered catches`)}>
        <Link to="/catch/new" className="btn primary">＋ {tr('Ny fångst', 'New catch')}</Link>
      </PageHead>
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <input className="input" style={{ maxWidth: 280 }} placeholder={tr('Sök vatten, bete, anteckning…', 'Search water, lure, note…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label={tr('Sortera', 'Sort')}><option value="date">{tr('Senaste', 'Latest')}</option><option value="weight">{tr('Tyngsta', 'Heaviest')}</option><option value="length">{tr('Längsta', 'Longest')}</option></select>
        <Seg value={view} onChange={setView} options={[['grid', '▦'], ['list', '☰']]} />
      </div>
      <div className="chips" style={{ marginBottom: 16 }}>
        <button className={`chip ${!species ? 'on' : ''}`} onClick={() => setSpecies('')}>{tr('Alla', 'All')}</button>
        {SPECIES.filter((s) => present.includes(s.id)).map((s) => <button key={s.id} className={`chip ${species === s.id ? 'on' : ''}`} onClick={() => setSpecies(s.id)}>{speciesName(s.id, L)}</button>)}
      </div>
      {!list.length && <Empty title={tr('Inga fångster hittades', 'No catches found')} />}
      {view === 'grid' ? <div className="tiles">{list.slice(0, limit).map((c) => <CatchTile key={c.id} c={c} pb={pbIds.has(c.id)} />)}</div>
        : <div className="card"><div className="list">{list.slice(0, limit).map((c) => <CatchRow key={c.id} c={c} />)}</div></div>}
      {list.length > limit && <div style={{ textAlign: 'center', marginTop: 18 }}><button className="btn" onClick={() => setLimit(limit + 48)}>{tr('Visa fler', 'Show more')}</button></div>}
    </div>
  );
}

export function CatchDetail() {
  const { id } = useParams();
  const { user, toast, reloadMine, mine } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const { data, loading, error, reload, setData } = useLoad(() => api(`/catches/${id}`), [id]);
  const [comment, setComment] = useState('');
  const [del, setDel] = useState(false);
  const [enter, setEnter] = useState(false);
  const [idx, setIdx] = useState(0);
  if (loading && !data) return <div className="skeleton" style={{ height: 400 }} />;
  if (error) return <Empty icon="🔒" title={tr('Fångsten hittades inte eller är privat', 'Catch not found or private')} />;
  const c = data.catch;
  const own = c.user_id === user?.id;
  const w = WEATHER.find((x) => x.id === c.weather);
  const moon = MOON_PHASES.find((m) => m.id === moonPhaseBucket(c.caught_at));
  const like = async () => { try { const r = await api(`/catches/${c.id}/like`, { method: 'POST' }); setData((d) => ({ catch: { ...d.catch, liked: r.liked, likes: r.likes } })); } catch (e) { toast(errText(e), 'error'); } };
  const send = async (e) => { e.preventDefault(); if (!comment.trim()) return; try { const r = await api(`/catches/${c.id}/comments`, { method: 'POST', body: { body: comment } }); setData((d) => ({ catch: { ...d.catch, comment_list: [...d.catch.comment_list, r.comment] } })); setComment(''); } catch (err) { toast(errText(err), 'error'); } };
  const remove = async () => { await api(`/catches/${c.id}`, { method: 'DELETE' }); await reloadMine(); toast(tr('Fångsten raderad', 'Catch deleted')); nav('/catches'); };
  const delComment = async (cid) => { await api(`/comments/${cid}`, { method: 'DELETE' }); reload(); };
  const gear = (gid) => data.catch.gear?.find((g) => g.id === gid);
  return (
    <div>
      <PageHead back="/catches" title={speciesName(c.species, L)} sub={<>{fmtDateTime(c.caught_at)} · {since(c.caught_at)} {c.is_demo && <DemoBadge />}</>}>
        <button className="btn" onClick={() => sharePBCard(c, c.owner, c.pb_context?.isWeightPB || c.pb_context?.isLengthPB ? { isPB: true } : { isPB: false }).catch(() => toast(tr('Kunde inte dela', 'Could not share'), 'error'))}>⤴ {tr('Dela', 'Share')}</button>
        {own && <Link className="btn" to={`/catch/${c.id}/edit`}>✎ {tr('Redigera', 'Edit')}</Link>}
        {own && <button className="btn" onClick={() => setEnter(true)}>🚩 {tr('Anmäl till tävling', 'Enter competition')}</button>}
        {own ? <button className="btn danger" onClick={() => setDel(true)}>🗑</button> : <ReportButton type="catch" id={c.id} small={false} />}
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        <div className="col" style={{ gap: 14 }}>
          <div className="hero" style={{ minHeight: 360 }}>
            <div className="scene"><CatchMedia c={c} animate controls index={idx} /></div>
            <div className="content" style={{ minHeight: 360, pointerEvents: c.media?.[idx]?.type === 'video' ? 'none' : undefined }}>
              <div className="row wrap" style={{ gap: 6 }}>
                {c.pb_context?.isWeightPB && <span className="badge pb">🏆 PB {tr('vikt', 'weight')}</span>}
                {c.pb_context?.isLengthPB && <span className="badge pb">🏆 PB {tr('längd', 'length')}</span>}
                {c.pb_context?.rankByWeight > 0 && !c.pb_context?.isWeightPB && <span className="badge">#{c.pb_context.rankByWeight} {tr('topp 10', 'top 10')}</span>}
                {c.released ? <span className="badge ice">C&R</span> : null}
              </div>
              <div>
                <div className="big">{c.weight_g ? formatWeight(c.weight_g) : formatLength(c.length_cm)}</div>
                <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>{c.weight_g && c.length_cm ? <span className="glass">📏 {formatLength(c.length_cm)}</span> : null}{c.girth_cm ? <span className="glass">⭕ {formatLength(c.girth_cm)}</span> : null}</div>
              </div>
            </div>
          </div>
          {c.media?.length > 1 && <div className="media-strip">{c.media.map((m, i) => <div key={m.url} className="m" style={{ outline: i === idx ? '2px solid var(--accent)' : 'none', cursor: 'pointer' }} onClick={() => setIdx(i)}>{m.type === 'video' ? <video src={m.url} muted /> : <img src={m.url} alt="" />}</div>)}</div>}
          {c.notes && <div className="card"><p style={{ whiteSpace: 'pre-wrap' }}>{c.notes}</p></div>}
          <div className="card">
            <div className="row between">
              <Link to={`/u/${c.owner?.id}`} className="row"><Avatar user={c.owner} /><div><b>{c.owner?.display_name}</b><div className="small muted">@{c.owner?.username}</div></div></Link>
              <div className="row" style={{ gap: 4 }}><button className={`btn sm ${c.liked ? '' : 'ghost'}`} onClick={like} style={{ color: c.liked ? 'var(--ember)' : undefined }}>{c.liked ? '♥' : '♡'} {c.likes}</button><span className="small muted">💬 {c.comment_list.length}</span></div>
            </div>
            <div className="divider" />
            <div className="col" style={{ gap: 12 }}>
              {c.comment_list.map((cm) => (
                <div key={cm.id} className="row top" style={{ gap: 10 }}>
                  <Avatar user={cm} size="sm" />
                  <div className="grow"><div className="small"><b>{cm.username}</b> <span className="dim">{since(cm.created_at)}</span></div><div>{cm.body}</div></div>
                  {(cm.user_id === user.id || own || user.role === 'admin') ? <button className="btn sm ghost" onClick={() => delComment(cm.id)} aria-label={tr('Ta bort', 'Delete')}>✕</button> : <ReportButton type="comment" id={cm.id} />}
                </div>
              ))}
              <form className="row" onSubmit={send}><input className="input" placeholder={tr('Skriv en kommentar…', 'Write a comment…')} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} /><button className="btn primary" disabled={!comment.trim()}>{tr('Skicka', 'Send')}</button></form>
            </div>
          </div>
        </div>
        <div className="col" style={{ gap: 14 }}>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>📍 {tr('Plats', 'Location')}</h3>
            {c.lat != null ? <MapView className="map sm" groups={[{ name: tr('Fångst', 'Catch'), markers: [c.location_approx ? { lat: c.lat, lng: c.lng, radius: 8000 } : { lat: c.lat, lng: c.lng, emoji: '🐟' }] }]} fit /> : null}
            <p className="small muted" style={{ marginTop: 10 }}>{c.location_hidden ? `🔒 ${tr('Platsen är dold av fiskaren', 'Location hidden by the angler')}` : c.location_approx ? `〰️ ${tr('Ungefärligt område', 'Approximate area')}` : c.water_name || tr('Ingen plats angiven', 'No location given')}
              {own && <> · <span className="badge">{c.location_privacy === 'hidden' ? `🔒 ${tr('Dold för andra', 'Hidden for others')}` : c.location_privacy === 'approx' ? `〰️ ${tr('Ungefärlig för andra', 'Approximate for others')}` : `📍 ${tr('Exakt för andra', 'Exact for others')}`}</span></>}</p>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>🎣 {tr('Metod & utrustning', 'Method & gear')}</h3>
            <dl className="kv">
              <dt>{tr('Metod', 'Method')}</dt><dd>{methodName(c.method, L) || '–'}</dd>
              <dt>{tr('Bete', 'Lure')}</dt><dd>{[c.lure_brand, c.lure_model].filter(Boolean).join(' ') || '–'}</dd>
              <dt>{tr('Färg / storlek', 'Colour / size')}</dt><dd>{[c.lure_color, c.lure_size].filter(Boolean).join(' · ') || '–'}</dd>
              {own && <><dt>{tr('Spö', 'Rod')}</dt><dd>{gear(c.rod_id) ? `${gear(c.rod_id).brand} ${gear(c.rod_id).model}` : c.rod_text || '–'}</dd>
                <dt>{tr('Rulle', 'Reel')}</dt><dd>{gear(c.reel_id) ? `${gear(c.reel_id).brand} ${gear(c.reel_id).model}` : c.reel_text || '–'}</dd>
                <dt>{tr('Lina', 'Line')}</dt><dd>{gear(c.line_id) ? `${gear(c.line_id).brand} ${gear(c.line_id).model}` : c.line_text || '–'}</dd></>}
              <dt>{tr('Djup', 'Depth')}</dt><dd>{c.depth_m != null ? `${c.depth_m} m` : '–'}</dd>
            </dl>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>🌤️ {tr('Förhållanden', 'Conditions')}</h3>
            <dl className="kv">
              <dt>{tr('Väder', 'Weather')}</dt><dd>{w ? `${w.icon} ${w[L]}` : '–'}</dd>
              <dt>{tr('Lufttemp', 'Air temp')}</dt><dd>{c.air_temp != null ? `${c.air_temp} °C` : '–'}</dd>
              <dt>{tr('Vattentemp', 'Water temp')}</dt><dd>{c.water_temp != null ? `${c.water_temp} °C` : '–'}</dd>
              <dt>{tr('Vind', 'Wind')}</dt><dd>{c.wind_speed != null ? `${c.wind_speed} m/s ${c.wind_dir || ''}` : '–'}</dd>
              <dt>{tr('Lufttryck', 'Pressure')}</dt><dd>{c.pressure ? `${c.pressure} hPa` : '–'}</dd>
              <dt>{tr('Månfas', 'Moon phase')}</dt><dd>{moon.icon} {moon[L]}</dd>
            </dl>
            {c.weather_source && <p className="tiny dim" style={{ marginTop: 8 }}>{tr('Källa', 'Source')}: {c.weather_source === 'manual' ? tr('manuell', 'manual') : c.weather_source === 'demo' ? tr('demodata', 'demo data') : 'Open-Meteo'}</p>}
          </div>
        </div>
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={remove} title={tr('Radera fångst?', 'Delete catch?')} text={tr('Fångsten tas bort permanent och PB-historiken räknas om.', 'The catch is removed permanently and PB history is recalculated.')} label={tr('Radera', 'Delete')} />
      {enter && <EnterCompetition c={c} onClose={() => setEnter(false)} />}
    </div>
  );
}

function EnterCompetition({ c, onClose }) {
  const { toast } = useApp();
  const { data } = useLoad(() => api('/competitions?mine=1&when=all'), []);
  const comps = (data?.competitions || []).filter((x) => x.joined && x.source !== 'external');
  const go = async (compId) => {
    try { const r = await api(`/competitions/${compId}/entries`, { method: 'POST', body: { catch_id: c.id } }); toast(r.status === 'pending' ? tr('Anmäld – väntar på godkännande', 'Entered – awaiting approval') : tr('Fångsten är anmäld! 🚩', 'Catch entered! 🚩'), 'success'); onClose(); }
    catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <Modal onClose={onClose} title={tr('Anmäl till tävling', 'Enter competition')}>
      {!comps.length && <p className="muted">{tr('Du deltar inte i någon tävling. Gå med i en tävling först.', 'You are not in any competition. Join one first.')}</p>}
      <div className="list">{comps.map((x) => <div key={x.id} className="list-item" onClick={() => go(x.id)}><div className="grow"><b>{x.title}</b><div className="small muted">{fmtDate(x.start_at)} – {fmtDate(x.end_at)}</div></div><span className="btn sm">{tr('Anmäl', 'Enter')}</span></div>)}</div>
    </Modal>
  );
}
