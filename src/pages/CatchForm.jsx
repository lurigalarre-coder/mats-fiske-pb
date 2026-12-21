import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/store.jsx';
import { api, saveCatch, compressImage, uploadFiles } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { SPECIES, METHODS, WEATHER, WIND_DIRS, speciesName, GEAR_TYPES } from '../../shared/species.js';
import { detectPB, formatWeight, formatLength } from '../../shared/pb.js';
import { historicalWeather, currentPosition } from '../lib/weather.js';
import { toLocalInput } from '../lib/format.js';
import FishArt from '../components/FishArt.jsx';
import MapView from '../components/MapView.jsx';
import { Field, Seg, Switch, PageHead } from '../components/ui.jsx';

const EMPTY = { species: '', weight: '', length_cm: '', girth_cm: '', caught_at: toLocalInput(), lat: null, lng: null, water_name: '', method: '', lure_brand: '', lure_model: '', lure_color: '', lure_size: '',
  rod_id: '', reel_id: '', line_id: '', lure_id: '', rod_text: '', reel_text: '', line_text: '', water_temp: '', air_temp: '', wind_dir: '', wind_speed: '', pressure: '', weather: '', weather_source: '', depth_m: '',
  released: false, notes: '', media: [], location_privacy: '', visibility: '', session_id: '' };

function Section({ title, icon, open, onToggle, children, hint }) {
  return (
    <div className="card" style={{ padding: 0 }}>
      <button type="button" onClick={onToggle} className="row between" style={{ width: '100%', padding: '16px 18px', background: 'none', border: 0, cursor: 'pointer' }} aria-expanded={open}>
        <span className="row"><span style={{ fontSize: 20 }}>{icon}</span><b>{title}</b>{hint && <span className="small dim">{hint}</span>}</span><span className="dim" style={{ transform: open ? 'rotate(180deg)' : '', transition: 'transform .25s' }}>⌄</span>
      </button>
      {open && <div style={{ padding: '0 18px 18px' }}>{children}</div>}
    </div>
  );
}

export default function CatchForm() {
  const { id } = useParams();
  const editing = !!id;
  const [qs] = useSearchParams();
  const { user, mine, reloadMine, refreshMe, toast, setCelebration, pending } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const [f, setF] = useState(() => ({ ...EMPTY, species: qs.get('species') || '', location_privacy: user?.privacy?.defaultLocationPrivacy || 'hidden', visibility: user?.privacy?.defaultCatchVisibility || 'followers' }));
  const [unit, setUnit] = useState('kg');
  const [files, setFiles] = useState([]);
  const [open, setOpen] = useState({ place: false, method: false, weather: false, more: false });
  const [busy, setBusy] = useState(false);
  const [wx, setWx] = useState({ state: 'idle' });
  const [geo, setGeo] = useState('idle');
  const [showAllSpecies, setShowAllSpecies] = useState(false);
  const fileRef = useRef();
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const activeSession = mine.sessions.find((s) => !s.ended_at);

  // load existing catch for edit
  useEffect(() => {
    if (!editing) return;
    api(`/catches/${id}`).then(({ catch: c }) => {
      setF({ ...EMPTY, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ''])), weight: c.weight_g ? (c.weight_g / 1000).toString() : '', caught_at: toLocalInput(c.caught_at), released: !!c.released, media: c.media || [], lat: c.lat, lng: c.lng });
    }).catch(() => nav('/catches'));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // auto-link to an active fishing session
  useEffect(() => {
    if (editing || !activeSession) return;
    setF((x) => ({ ...x, session_id: x.session_id || activeSession.id, water_name: x.water_name || activeSession.water_name || '', lat: x.lat ?? activeSession.lat, lng: x.lng ?? activeSession.lng }));
  }, [activeSession?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // automatic GPS for new catches
  const locate = useCallback(async () => {
    setGeo('loading');
    try { const p = await currentPosition(); setF((x) => ({ ...x, lat: p.lat, lng: p.lng })); setGeo('ok'); }
    catch { setGeo('error'); }
  }, []);
  useEffect(() => { if (!editing && !activeSession?.lat) locate(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // automatic historical weather when position + time are known
  const fetchWeather = useCallback(async (force) => {
    if (f.lat == null || !f.caught_at) return;
    if (!force && f.weather_source && f.weather_source !== 'manual') return;
    if (!navigator.onLine) { setWx({ state: 'offline' }); return; }
    setWx({ state: 'loading' });
    try {
      const w = await historicalWeather(f.lat, f.lng, new Date(f.caught_at));
      setF((x) => ({ ...x, air_temp: w.air_temp ?? x.air_temp, pressure: w.pressure ?? x.pressure, wind_speed: w.wind_speed ?? x.wind_speed, wind_dir: w.wind_dir || x.wind_dir, weather: w.weather || x.weather, weather_source: w.weather_source }));
      setWx({ state: 'ok', source: w.weather_source });
    } catch { setWx({ state: 'error' }); }
  }, [f.lat, f.lng, f.caught_at, f.weather_source]);
  useEffect(() => { if (!editing) { const t = setTimeout(() => fetchWeather(false), 700); return () => clearTimeout(t); } }, [f.lat, f.lng, f.caught_at]); // eslint-disable-line react-hooks/exhaustive-deps

  const weightG = f.weight === '' ? null : Math.round(Number(String(f.weight).replace(',', '.')) * (unit === 'kg' ? 1000 : 1));
  const lengthCm = f.length_cm === '' ? null : Number(String(f.length_cm).replace(',', '.'));
  const allMine = useMemo(() => [...mine.catches, ...pending.map((p) => ({ ...p.body, id: p.client_id }))], [mine.catches, pending]);
  const pbPreview = f.species && (weightG || lengthCm) ? detectPB(allMine.filter((c) => String(c.id) !== String(id)), { species: f.species, weight_g: weightG, length_cm: lengthCm }) : null;
  const waters = useMemo(() => [...new Set(mine.catches.map((c) => c.water_name).filter(Boolean))], [mine.catches]);
  const lures = useMemo(() => { const m = {}; for (const c of mine.catches) if (c.lure_model) m[`${c.lure_brand}|${c.lure_model}|${c.lure_color}|${c.lure_size}`] = c; return Object.values(m).slice(0, 12); }, [mine.catches]);
  const gearOf = (t) => mine.gear.filter((g) => g.type === t && !g.retired);
  const recentSpecies = useMemo(() => { const cnt = {}; for (const c of mine.catches) cnt[c.species] = (cnt[c.species] || 0) + 1; return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([s]) => s); }, [mine.catches]);
  const speciesList = showAllSpecies ? SPECIES : SPECIES.filter((s) => recentSpecies.slice(0, 8).includes(s.id) || ['gadda', 'abborre', 'gos', 'oring', 'lax', 'regnbage'].includes(s.id) || s.id === f.species);

  const addFiles = async (list) => {
    const arr = [];
    for (const file of list) arr.push(await compressImage(file));
    setFiles((x) => [...x, ...arr].slice(0, 8));
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (!f.species) return toast(tr('Välj art först', 'Choose a species first'), 'error');
    if (!weightG && !lengthCm) return toast(tr('Ange vikt eller längd', 'Enter weight or length'), 'error');
    setBusy(true);
    const body = { ...f, weight_g: weightG, length_cm: lengthCm, caught_at: new Date(f.caught_at).toISOString(), weight: undefined };
    for (const k of ['rod_id', 'reel_id', 'line_id', 'lure_id', 'session_id']) if (!body[k]) body[k] = null;
    try {
      if (editing) {
        const media = [...f.media, ...(await uploadFiles(files))];
        await api(`/catches/${id}`, { method: 'PUT', body: { ...body, media } });
        toast(tr('Fångsten uppdaterad', 'Catch updated'), 'success');
        await reloadMine();
        nav(`/catch/${id}`, { replace: true });
      } else {
        const r = await saveCatch(body, files);
        const pb = r.queued ? detectPB(allMine, { ...body }) : r.pb;
        reloadMine().catch(() => {}); refreshMe().catch(() => {});
        if (r.queued) toast(tr('Sparad offline – synkas när du har nätverk 📴', 'Saved offline – will sync when online 📴'), 'success');
        if (pb?.isPB) setCelebration({ pb, catch: r.catch, achievements: r.achievements || [] });
        else if (r.achievements?.length) setCelebration({ kind: 'achievements', achievements: r.achievements });
        else if (!r.queued) toast(tr('Fångst registrerad 🎣', 'Catch registered 🎣'), 'success');
        nav(r.queued ? '/catches' : `/catch/${r.catch.id}`, { replace: true });
      }
    } catch (err) { toast(errText(err), 'error'); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit}>
      <PageHead back="/" title={editing ? tr('Redigera fångst', 'Edit catch') : tr('Registrera fångst', 'Register catch')} sub={tr('Art, vikt och foto räcker – resten fylls i automatiskt där det går.', 'Species, weight and a photo are enough – the rest is filled in automatically where possible.')} />
      {activeSession && !editing && <div className="banner info" style={{ marginBottom: 14 }}>📓 {tr(`Kopplas till pågående fisketur${activeSession.water_name ? ` – ${activeSession.water_name}` : ''}`, `Linked to active trip${activeSession.water_name ? ` – ${activeSession.water_name}` : ''}`)}</div>}
      <div className="col" style={{ gap: 14 }}>
        <div className="card">
          <div className="row between" style={{ marginBottom: 10 }}><b>{tr('Art', 'Species')}</b><button type="button" className="link" onClick={() => setShowAllSpecies(!showAllSpecies)}>{showAllSpecies ? tr('Visa färre', 'Show fewer') : tr(`Alla ${SPECIES.length} arter`, `All ${SPECIES.length} species`)}</button></div>
          <div className="species-picker">
            {speciesList.map((s) => <button type="button" key={s.id} className={f.species === s.id ? 'on' : ''} onClick={() => set('species', s.id)} aria-pressed={f.species === s.id}><FishArt species={s.id} animate={f.species === s.id} />{speciesName(s.id, L)}</button>)}
          </div>
          <div className="form-grid" style={{ marginTop: 16 }}>
            <Field label={tr('Vikt', 'Weight')}>
              <div className="input-group"><input className="input" inputMode="decimal" placeholder={unit === 'kg' ? '0,00' : '0'} value={f.weight} onChange={(e) => set('weight', e.target.value)} aria-label={tr('Vikt', 'Weight')} /><button type="button" className="addon" onClick={() => { const v = Number(String(f.weight).replace(',', '.')); setUnit(unit === 'kg' ? 'g' : 'kg'); if (f.weight !== '' && !isNaN(v)) set('weight', unit === 'kg' ? String(Math.round(v * 1000)) : String(v / 1000)); }}>{unit}</button></div>
            </Field>
            <Field label={tr('Längd', 'Length')}><div className="input-group"><input className="input" inputMode="decimal" placeholder="0" value={f.length_cm} onChange={(e) => set('length_cm', e.target.value)} /><span className="addon">cm</span></div></Field>
            <Field label={tr('Datum & tid', 'Date & time')} className="full"><input className="input" type="datetime-local" value={f.caught_at} onChange={(e) => set('caught_at', e.target.value)} max={toLocalInput(new Date(Date.now() + 864e5))} /></Field>
          </div>
          {pbPreview?.isPB && (
            <div className="banner info" style={{ marginTop: 14, background: 'linear-gradient(90deg, rgba(245,207,91,.18), rgba(198,255,61,.12))', color: 'var(--gold)' }}>
              🏆 {pbPreview.firstOfSpecies ? tr('Första fångsten av arten – blir ditt PB!', 'First of the species – becomes your PB!') : tr(`Nytt PB! ${pbPreview.weight ? `+${pbPreview.weight.improvement?.toFixed(1)} % vikt (förra: ${formatWeight(pbPreview.weight.prev)})` : ''} ${pbPreview.length ? `+${pbPreview.length.improvement?.toFixed(1)} % längd (förra: ${formatLength(pbPreview.length.prev)})` : ''}`, `New PB! ${pbPreview.weight ? `+${pbPreview.weight.improvement?.toFixed(1)}% weight (prev: ${formatWeight(pbPreview.weight.prev)})` : ''} ${pbPreview.length ? `+${pbPreview.length.improvement?.toFixed(1)}% length (prev: ${formatLength(pbPreview.length.prev)})` : ''}`)}
            </div>
          )}
        </div>

        <div className="card">
          <b>{tr('Foton & video', 'Photos & video')}</b>
          <div className="media-strip" style={{ marginTop: 10 }}>
            {f.media.map((m, i) => <div className="m" key={m.url}>{m.type === 'video' ? <video src={m.url} muted /> : <img src={m.url} alt="" />}<button type="button" onClick={() => set('media', f.media.filter((_, j) => j !== i))} aria-label={tr('Ta bort', 'Remove')}>✕</button></div>)}
            {files.map((file, i) => <div className="m" key={i}>{file.type.startsWith('video') ? <video src={URL.createObjectURL(file)} muted /> : <img src={URL.createObjectURL(file)} alt="" />}<button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={tr('Ta bort', 'Remove')}>✕</button></div>)}
            <div className="dropzone m" style={{ display: 'grid', placeItems: 'center', width: 86 }} onClick={() => fileRef.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }}>📷<div className="tiny">{tr('Lägg till', 'Add')}</div></div>
          </div>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple capture="environment" hidden onChange={(e) => addFiles([...e.target.files])} />
          <p className="tiny dim" style={{ marginTop: 8 }}>{tr('Bilder komprimeras på enheten. Foto krävs ofta i tävlingar.', 'Images are compressed on the device. Photos are often required in competitions.')}</p>
        </div>

        <Section icon="📍" title={tr('Plats', 'Location')} hint={f.lat != null ? `${f.lat.toFixed(3)}, ${f.lng.toFixed(3)}` : geo === 'loading' ? tr('söker GPS…', 'locating…') : ''} open={open.place} onToggle={() => setOpen({ ...open, place: !open.place })}>
          <div className="form-grid">
            <Field label={tr('Sjö / vatten', 'Lake / water')} className="full"><input className="input" list="waters" value={f.water_name} onChange={(e) => set('water_name', e.target.value)} placeholder="Mälaren" /><datalist id="waters">{waters.map((w) => <option key={w} value={w} />)}</datalist></Field>
            <div className="full row wrap">
              <button type="button" className="btn sm" onClick={locate}>📡 {geo === 'loading' ? tr('Söker…', 'Locating…') : tr('Använd GPS', 'Use GPS')}</button>
              {geo === 'error' && <span className="small" style={{ color: 'var(--ember)' }}>{tr('GPS ej tillgänglig – tryck på kartan', 'GPS unavailable – tap the map')}</span>}
              {f.lat != null && <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, lat: null, lng: null })}>{tr('Rensa position', 'Clear position')}</button>}
            </div>
            <div className="full"><MapView className="map sm" pick={f.lat != null ? { lat: f.lat, lng: f.lng } : null} onPick={(p) => setF((x) => ({ ...x, ...p }))} center={[59.6, 16.5]} zoom={f.lat != null ? 11 : 5} fit={false} /></div>
            <Field label={tr('Platsdelning', 'Location sharing')} className="full">
              <Seg value={f.location_privacy} onChange={(v) => set('location_privacy', v)} options={[['hidden', '🔒 ' + tr('Dold', 'Hidden')], ['approx', '〰️ ' + tr('Ungefärlig', 'Approximate')], ['exact', '📍 ' + tr('Exakt', 'Exact')]]} />
              <span className="tiny dim">{tr('Privat som standard. Ungefärlig visar endast ett ~10 km-område för andra; sjönamnet döljs.', 'Private by default. Approximate shows only a ~10 km area to others; the lake name is hidden.')}</span>
            </Field>
          </div>
        </Section>

        <Section icon="🎣" title={tr('Metod, bete & utrustning', 'Method, lure & gear')} hint={[f.method && METHODS.find((m) => m.id === f.method)?.[L], f.lure_model].filter(Boolean).join(' · ')} open={open.method} onToggle={() => setOpen({ ...open, method: !open.method })}>
          <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 14 }}>{METHODS.map((m) => <button type="button" key={m.id} className={`chip ${f.method === m.id ? 'on' : ''}`} onClick={() => set('method', f.method === m.id ? '' : m.id)}>{m[L]}</button>)}</div>
          {lures.length > 0 && <><div className="small muted" style={{ marginBottom: 6 }}>{tr('Senaste beten', 'Recent lures')}</div><div className="chips" style={{ marginBottom: 14 }}>{lures.map((c) => <button type="button" key={`${c.lure_brand}${c.lure_model}${c.lure_color}`} className="chip" onClick={() => setF({ ...f, lure_brand: c.lure_brand || '', lure_model: c.lure_model || '', lure_color: c.lure_color || '', lure_size: c.lure_size || '', lure_id: c.lure_id || '' })}>{c.lure_model} · {c.lure_color}</button>)}</div></>}
          <div className="form-grid">
            <Field label={tr('Betestillverkare', 'Lure manufacturer')}><input className="input" value={f.lure_brand} onChange={(e) => set('lure_brand', e.target.value)} placeholder="Westin" /></Field>
            <Field label={tr('Modell', 'Model')}><input className="input" value={f.lure_model} onChange={(e) => set('lure_model', e.target.value)} placeholder="ShadTeez" /></Field>
            <Field label={tr('Färg', 'Colour')}><input className="input" value={f.lure_color} onChange={(e) => set('lure_color', e.target.value)} placeholder="Natural Perch" /></Field>
            <Field label={tr('Storlek', 'Size')}><input className="input" value={f.lure_size} onChange={(e) => set('lure_size', e.target.value)} placeholder="12 cm / 18 g" /></Field>
            {[['rod', 'rod_id', 'rod_text', tr('Spö', 'Rod')], ['reel', 'reel_id', 'reel_text', tr('Rulle', 'Reel')], ['line', 'line_id', 'line_text', tr('Lina', 'Line')], ['lure', 'lure_id', null, tr('Bete från garaget', 'Lure from garage')]].map(([t, idk, txt, label]) => (
              <Field key={t} label={label}>
                {gearOf(t).length ? <select className="input" value={f[idk] || ''} onChange={(e) => set(idk, e.target.value)}><option value="">—</option>{gearOf(t).map((g) => <option key={g.id} value={g.id}>{g.brand} {g.model}{g.color ? ` (${g.color})` : ''}</option>)}</select>
                  : txt ? <input className="input" value={f[txt]} onChange={(e) => set(txt, e.target.value)} placeholder={GEAR_TYPES.find((g) => g.id === t)?.[L]} /> : <span className="small dim">{tr('Lägg till beten i utrustningsgaraget', 'Add lures in the gear garage')}</span>}
              </Field>
            ))}
          </div>
        </Section>

        <Section icon="🌤️" title={tr('Väder & vatten', 'Weather & water')} hint={wx.state === 'loading' ? tr('hämtar väder…', 'fetching weather…') : wx.state === 'ok' ? `✓ ${tr('automatiskt', 'automatic')}` : ''} open={open.weather} onToggle={() => setOpen({ ...open, weather: !open.weather })}>
          <div className="row wrap" style={{ marginBottom: 12 }}>
            <button type="button" className="btn sm" onClick={() => fetchWeather(true)} disabled={f.lat == null}>⟳ {tr('Hämta historiskt väder', 'Fetch historical weather')}</button>
            <span className="tiny dim">{f.lat == null ? tr('Kräver position', 'Requires a position') : wx.state === 'error' ? tr('Kunde inte hämta väder – fyll i manuellt', 'Could not fetch weather – fill in manually') : wx.state === 'offline' ? tr('Offline – fyll i manuellt', 'Offline – fill in manually') : f.weather_source?.startsWith('open-meteo') ? `${tr('Källa', 'Source')}: Open-Meteo${f.weather_source.endsWith('archive') ? ' (ERA5)' : ''}` : ''}</span>
          </div>
          <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 14 }}>{WEATHER.map((w) => <button type="button" key={w.id} className={`chip ${f.weather === w.id ? 'on' : ''}`} onClick={() => setF({ ...f, weather: w.id, weather_source: f.weather_source || 'manual' })}>{w.icon} {w[L]}</button>)}</div>
          <div className="form-grid">
            <Field label={tr('Lufttemp (°C)', 'Air temp (°C)')}><input className="input" inputMode="decimal" value={f.air_temp} onChange={(e) => set('air_temp', e.target.value)} /></Field>
            <Field label={tr('Vattentemp (°C)', 'Water temp (°C)')}><input className="input" inputMode="decimal" value={f.water_temp} onChange={(e) => set('water_temp', e.target.value)} /></Field>
            <Field label={tr('Vindriktning', 'Wind direction')}><select className="input" value={f.wind_dir} onChange={(e) => set('wind_dir', e.target.value)}><option value="">—</option>{WIND_DIRS.map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label={tr('Vind (m/s)', 'Wind (m/s)')}><input className="input" inputMode="decimal" value={f.wind_speed} onChange={(e) => set('wind_speed', e.target.value)} /></Field>
            <Field label={tr('Lufttryck (hPa)', 'Air pressure (hPa)')}><input className="input" inputMode="numeric" value={f.pressure} onChange={(e) => set('pressure', e.target.value)} /></Field>
            <Field label={tr('Vattendjup (m)', 'Water depth (m)')}><input className="input" inputMode="decimal" value={f.depth_m} onChange={(e) => set('depth_m', e.target.value)} /></Field>
          </div>
        </Section>

        <Section icon="📝" title={tr('Mer detaljer', 'More details')} open={open.more} onToggle={() => setOpen({ ...open, more: !open.more })}>
          <div className="form-grid">
            <Field label={tr('Omkrets (cm)', 'Girth (cm)')}><input className="input" inputMode="decimal" value={f.girth_cm} onChange={(e) => set('girth_cm', e.target.value)} /></Field>
            <Field label={tr('Fisketur', 'Fishing trip')}><select className="input" value={f.session_id || ''} onChange={(e) => set('session_id', e.target.value)}><option value="">—</option>{mine.sessions.slice(0, 30).map((s) => <option key={s.id} value={s.id}>{new Date(s.started_at).toLocaleDateString()} {s.water_name || ''}</option>)}</select></Field>
            <Field label={tr('Anteckningar', 'Notes')} className="full"><textarea className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder={tr('Berätta historien bakom fångsten…', 'Tell the story behind the catch…')} /></Field>
            <Field label={tr('Vem ser fångsten?', 'Who can see this catch?')} className="full"><Seg value={f.visibility} onChange={(v) => set('visibility', v)} options={[['public', '🌍 ' + tr('Alla', 'Everyone')], ['followers', '👥 ' + tr('Följare', 'Followers')], ['private', '🔒 ' + tr('Bara jag', 'Only me')]]} /></Field>
          </div>
        </Section>

        <div className="card"><Switch label={tr('Catch & release – fisken återutsattes', 'Catch & release – the fish was released')} checked={f.released} onChange={(v) => set('released', v)} /></div>

        <button className="btn primary block" disabled={busy} style={{ padding: 16, fontSize: 16, position: 'sticky', bottom: 'calc(var(--nav-h) + 20px)', zIndex: 5 }}>{busy ? tr('Sparar…', 'Saving…') : editing ? tr('Spara ändringar', 'Save changes') : `✓ ${tr('Spara fångst', 'Save catch')}`}</button>
      </div>
    </form>
  );
}
