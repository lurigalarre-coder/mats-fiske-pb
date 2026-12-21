import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api, uploadFiles, compressImage } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { speciesName, WEATHER } from '../../shared/species.js';
import { fmtDate, fmtTime, fmtDateTime, formatWeight, durationH, fmtDuration, toLocalInput } from '../lib/format.js';
import { currentPosition, forecast } from '../lib/weather.js';
import { shareStatCard } from '../lib/share.js';
import Scene from '../components/Scene.jsx';
import FishArt from '../components/FishArt.jsx';
import MapView from '../components/MapView.jsx';
import { CatchRow } from '../components/CatchCard.jsx';
import { PageHead, Modal, Field, Empty, DemoBadge, Confirm } from '../components/ui.jsx';

export default function Trips() {
  const { mine, reloadMine, toast, settings } = useApp();
  const nav = useNavigate();
  const [startOpen, setStartOpen] = useState(false);
  const active = mine.sessions.find((s) => !s.ended_at);
  const list = mine.sessions.filter((s) => settings.showDemo || !s.is_demo);
  const [limit, setLimit] = useState(30);
  return (
    <div>
      <PageHead title={tr('Fiskedagbok', 'Fishing trip journal')} sub={tr('Starta en fisketur så kopplas fångster, tid, väder och sällskap automatiskt.', 'Start a trip and catches, time, weather and companions are linked automatically.')}>
        {!active && <button className="btn primary" onClick={() => setStartOpen(true)}>▶ {tr('Starta fisketur', 'Start trip')}</button>}
      </PageHead>
      {active && <ActiveTrip s={active} />}
      <div className="section">
        <div className="list card">
          {list.filter((s) => s.ended_at).slice(0, limit).map((s) => (
            <div key={s.id} className="list-item" onClick={() => nav(`/trips/${s.id}`)}>
              <div className="thumb" style={{ display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', textAlign: 'center' }}><div><div className="num accent" style={{ fontSize: 22, lineHeight: 1 }}>{new Date(s.started_at).getDate()}</div><div className="tiny upper">{fmtDate(s.started_at, { month: 'short' })}</div></div></div>
              <div className="grow"><div className="row" style={{ gap: 6 }}><b>{s.water_name || tr('Fisketur', 'Fishing trip')}</b><DemoBadge show={s.is_demo} /></div><div className="small muted">{fmtDuration(durationH(s.started_at, s.ended_at))}{s.companions ? ` · 👥 ${s.companions}` : ''}</div></div>
              <span className={`badge ${s.catch_count ? 'lime' : ''}`}>🐟 {s.catch_count}</span>
            </div>
          ))}
          {!list.length && <Empty icon="📓" title={tr('Inga fisketurer ännu', 'No trips yet')} />}
        </div>
        {list.length > limit && <div style={{ textAlign: 'center', marginTop: 14 }}><button className="btn" onClick={() => setLimit(limit + 30)}>{tr('Visa fler', 'Show more')}</button></div>}
      </div>
      {startOpen && <StartTrip onClose={() => setStartOpen(false)} onStarted={() => { setStartOpen(false); reloadMine(); toast(tr('Fisketuren har startat – tight lines! 🎣', 'Trip started – tight lines! 🎣'), 'success'); }} />}
    </div>
  );
}

function StartTrip({ onClose, onStarted }) {
  const { mine, toast } = useApp();
  const [f, setF] = useState({ water_name: '', companions: '', gear_ids: [], lat: null, lng: null });
  const waters = [...new Set(mine.catches.map((c) => c.water_name).filter(Boolean))];
  useEffect(() => { currentPosition().then((p) => setF((x) => ({ ...x, lat: p.lat, lng: p.lng }))).catch(() => {}); }, []);
  const start = async () => {
    try {
      let weather = {};
      if (f.lat != null) { try { const w = await forecast(f.lat, f.lng); weather = { air_temp: w.temp, pressure: w.pressure, wind_speed: w.wind, wind_dir: w.windDir, weather: w.weather }; } catch { /* offline */ } }
      await api('/sessions', { method: 'POST', body: { ...f, started_at: new Date().toISOString(), weather } });
      onStarted();
    } catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <Modal onClose={onClose} title={tr('Starta fisketur', 'Start fishing trip')} footer={<button className="btn primary" onClick={start}>▶ {tr('Starta', 'Start')}</button>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label={tr('Vatten', 'Water')}><input className="input" list="tw" value={f.water_name} onChange={(e) => setF({ ...f, water_name: e.target.value })} /><datalist id="tw">{waters.map((w) => <option key={w} value={w} />)}</datalist></Field>
        <Field label={tr('Fiskekompisar', 'Companions')}><input className="input" value={f.companions} onChange={(e) => setF({ ...f, companions: e.target.value })} placeholder="Lina, Johan" /></Field>
        <Field label={tr('Utrustning', 'Equipment')}><div className="chips" style={{ flexWrap: 'wrap' }}>{mine.gear.filter((g) => !g.retired && g.type !== 'lure').map((g) => <button type="button" key={g.id} className={`chip ${f.gear_ids.includes(g.id) ? 'on' : ''}`} onClick={() => setF({ ...f, gear_ids: f.gear_ids.includes(g.id) ? f.gear_ids.filter((x) => x !== g.id) : [...f.gear_ids, g.id] })}>{g.brand} {g.model}</button>)}</div></Field>
        <p className="tiny dim">{f.lat != null ? `📍 ${f.lat.toFixed(3)}, ${f.lng.toFixed(3)}` : tr('Söker position…', 'Locating…')} · {tr('Väder hämtas automatiskt.', 'Weather is fetched automatically.')}</p>
      </div>
    </Modal>
  );
}

function ActiveTrip({ s }) {
  const { mine, reloadMine, toast, refreshMe, setCelebration } = useApp();
  const nav = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [notes, setNotes] = useState(s.notes || '');
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const catches = mine.catches.filter((c) => c.session_id === s.id);
  const secs = Math.floor((now - new Date(s.started_at)) / 1000);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0'), mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0'), ss = String(secs % 60).padStart(2, '0');
  const finish = async () => {
    try { const r = await api(`/sessions/${s.id}`, { method: 'PUT', body: { ended_at: new Date().toISOString(), notes } }); await reloadMine(); refreshMe(); if (r.achievements?.length) setCelebration({ kind: 'achievements', achievements: r.achievements }); nav(`/trips/${s.id}?summary=1`); }
    catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <div className="hero" style={{ minHeight: 260 }}>
      <div className="scene"><Scene seed={s.id} /></div>
      <div className="content" style={{ minHeight: 260 }}>
        <div className="row between"><span className="badge" style={{ background: '#ff4a4a', color: '#fff' }}>● {tr('Pågående fisketur', 'Trip in progress')}</span><span className="glass small">{s.water_name || '—'}</span></div>
        <div>
          <div className="big" style={{ fontSize: 'clamp(48px, 12vw, 80px)' }}>{hh}:{mm}<small>{ss}</small></div>
          <div className="row wrap" style={{ gap: 8, margin: '10px 0' }}><span className="glass small">🐟 {catches.length} {tr('fångster', 'catches')}</span>{s.companions && <span className="glass small">👥 {s.companions}</span>}</div>
          <input className="input" style={{ background: 'rgba(0,0,0,.4)', color: '#fff', marginBottom: 10 }} placeholder={tr('Anteckningar…', 'Notes…')} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => api(`/sessions/${s.id}`, { method: 'PUT', body: { notes } })} />
          <div className="row wrap"><Link className="btn primary" to="/catch/new">＋ {tr('Fångst', 'Catch')}</Link><button className="btn" onClick={finish}>■ {tr('Avsluta tur', 'Finish trip')}</button></div>
        </div>
      </div>
    </div>
  );
}

export function TripDetail() {
  const { id } = useParams();
  const { mine, reloadMine, toast } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const { data, reload, error } = useLoad(() => api(`/sessions/${id}`), [id]);
  const [del, setDel] = useState(false);
  const [edit, setEdit] = useState(false);
  if (error) return <Empty title={tr('Fisketuren hittades inte', 'Trip not found')} />;
  if (!data) return <div className="skeleton" style={{ height: 300 }} />;
  const s = data.session;
  const cs = data.catches;
  const h = durationH(s.started_at, s.ended_at || new Date());
  const biggest = cs.reduce((m, c) => ((c.weight_g || 0) > (m?.weight_g || 0) ? c : m), null);
  const species = [...new Set(cs.map((c) => c.species))];
  const gear = mine.gear.filter((g) => s.gear_ids.includes(g.id));
  const w = WEATHER.find((x) => x.id === s.weather?.weather);
  const addPhotos = async (files) => { try { const media = await uploadFiles(await Promise.all([...files].map((f) => compressImage(f)))); await api(`/sessions/${s.id}`, { method: 'PUT', body: { media: [...s.media, ...media] } }); reload(); } catch (e) { toast(errText(e), 'error'); } };
  const headline = cs.length === 0 ? tr('Nollad men inte besegrad', 'Blanked but not beaten') : cs.length >= 5 ? tr('En riktig fiskefest', 'A proper fish fest') : tr('En dag att minnas', 'A day to remember');
  const share = () => shareStatCard({ kicker: `${fmtDate(s.started_at)} · ${s.water_name || ''}`, title: headline, big: cs.length, unit: tr(' FISKAR', ' FISH'), lines: [`⏱ ${fmtDuration(h)}${s.companions ? `  ·  👥 ${s.companions}` : ''}`, biggest ? `🏆 ${speciesName(biggest.species, L)} ${formatWeight(biggest.weight_g)}` : '', species.map((x) => speciesName(x, L)).join(', ')].filter(Boolean), seed: s.id, species: biggest?.species, filename: `fisketur-${s.started_at.slice(0, 10)}.png` }).catch(() => toast(tr('Kunde inte dela', 'Could not share'), 'error'));
  return (
    <div>
      <PageHead back="/trips" title={s.water_name || tr('Fisketur', 'Fishing trip')} sub={<>{fmtDateTime(s.started_at)} – {s.ended_at ? fmtTime(s.ended_at) : tr('pågår', 'ongoing')} {s.is_demo && <DemoBadge />}</>}>
        <button className="btn primary" onClick={share}>⤴ {tr('Dela sammanfattning', 'Share summary')}</button>
        <button className="btn" onClick={() => setEdit(true)}>✎</button>
        <button className="btn danger" onClick={() => setDel(true)}>🗑</button>
      </PageHead>
      <div className="hero" style={{ minHeight: 300 }}>
        <div className="scene">{s.media[0] ? <img src={s.media[0].url} alt="" /> : <Scene seed={s.id} />}</div>
        {!s.media[0] && biggest && <FishArt species={biggest.species} style={{ position: 'absolute', left: '20%', width: '60%', top: '8%', height: '55%', zIndex: -1 }} />}
        <div className="content" style={{ minHeight: 300 }}>
          <span className="slogan">{tr('Fisketurens sammanfattning', 'Trip summary')}</span>
          <div>
            <h2 style={{ fontSize: 'clamp(28px, 6vw, 46px)' }}>{headline}</h2>
            <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
              <span className="glass">⏱ {fmtDuration(h)}</span><span className="glass">🐟 {cs.length} {tr('fångster', 'catches')}</span><span className="glass">🧬 {species.length} {tr('arter', 'species')}</span>
              {biggest && <span className="glass" style={{ color: 'var(--lime)' }}>🏆 {speciesName(biggest.species, L)} {formatWeight(biggest.weight_g)}</span>}
              {w && <span className="glass">{w.icon} {s.weather.air_temp != null ? `${Math.round(s.weather.air_temp)}°` : ''} {s.weather.pressure ? `${s.weather.pressure} hPa` : ''}</span>}
            </div>
          </div>
        </div>
      </div>
      <div className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
        <div className="card"><h3 style={{ marginBottom: 10 }}>🐟 {tr('Fångster', 'Catches')}</h3><div className="list">{cs.map((c) => <CatchRow key={c.id} c={c} />)}</div>{!cs.length && <p className="small muted">{tr('Inga fångster denna gång.', 'No catches this time.')}</p>}</div>
        <div className="col" style={{ gap: 14 }}>
          {s.notes && <div className="card"><h3 style={{ marginBottom: 6 }}>📝 {tr('Anteckningar', 'Notes')}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{s.notes}</p></div>}
          <div className="card"><dl className="kv"><dt>{tr('Sällskap', 'Companions')}</dt><dd>{s.companions || '–'}</dd><dt>{tr('Utrustning', 'Equipment')}</dt><dd>{gear.map((g) => `${g.brand} ${g.model}`).join(', ') || '–'}</dd><dt>{tr('Vind', 'Wind')}</dt><dd>{s.weather?.wind_speed != null ? `${s.weather.wind_speed} m/s ${s.weather.wind_dir || ''}` : '–'}</dd></dl></div>
          <div className="card"><h3 style={{ marginBottom: 10 }}>📷 {tr('Foton', 'Photos')}</h3><div className="media-strip">{s.media.map((m) => <div key={m.url} className="m"><img src={m.url} alt="" /></div>)}<label className="dropzone m" style={{ display: 'grid', placeItems: 'center', width: 86 }}>📷<input type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} /></label></div></div>
          {s.lat != null && <MapView className="map sm" groups={[{ name: 'Tur', markers: [{ lat: s.lat, lng: s.lng, emoji: '📓', color: '#b08cff' }, ...cs.filter((c) => c.lat != null).map((c) => ({ lat: c.lat, lng: c.lng, emoji: '🐟', color: '#2f5a3f' }))] }]} />}
        </div>
      </div>
      {edit && <EditTrip s={s} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); reloadMine(); }} />}
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={async () => { await api(`/sessions/${s.id}`, { method: 'DELETE' }); await reloadMine(); nav('/trips'); }} title={tr('Radera fisketur?', 'Delete trip?')} text={tr('Fångsterna behålls men kopplas loss från turen.', 'Catches are kept but unlinked from the trip.')} />
    </div>
  );
}

function EditTrip({ s, onClose, onSaved }) {
  const [f, setF] = useState({ water_name: s.water_name || '', companions: s.companions || '', notes: s.notes || '', started_at: toLocalInput(s.started_at), ended_at: s.ended_at ? toLocalInput(s.ended_at) : '' });
  const save = async () => { await api(`/sessions/${s.id}`, { method: 'PUT', body: { ...f, started_at: new Date(f.started_at).toISOString(), ended_at: f.ended_at ? new Date(f.ended_at).toISOString() : null } }); onSaved(); };
  return (
    <Modal onClose={onClose} title={tr('Redigera fisketur', 'Edit trip')} footer={<button className="btn primary" onClick={save}>{tr('Spara', 'Save')}</button>}>
      <div className="form-grid">
        <Field label={tr('Vatten', 'Water')} className="full"><input className="input" value={f.water_name} onChange={(e) => setF({ ...f, water_name: e.target.value })} /></Field>
        <Field label={tr('Start', 'Start')}><input type="datetime-local" className="input" value={f.started_at} onChange={(e) => setF({ ...f, started_at: e.target.value })} /></Field>
        <Field label={tr('Slut', 'End')}><input type="datetime-local" className="input" value={f.ended_at} onChange={(e) => setF({ ...f, ended_at: e.target.value })} /></Field>
        <Field label={tr('Sällskap', 'Companions')} className="full"><input className="input" value={f.companions} onChange={(e) => setF({ ...f, companions: e.target.value })} /></Field>
        <Field label={tr('Anteckningar', 'Notes')} className="full"><textarea className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
