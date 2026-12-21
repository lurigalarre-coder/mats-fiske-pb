import { useMemo, useState, useCallback } from 'react';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { speciesName } from '../../shared/species.js';
import { progression } from '../../shared/pb.js';
import { fmtDate, formatWeight } from '../lib/format.js';
import { currentPosition } from '../lib/weather.js';
import { useMyCatches } from './PB.jsx';
import MapView from '../components/MapView.jsx';
import { PageHead, Modal, Field, Seg, Confirm, DemoBadge } from '../components/ui.jsx';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KINDS = () => ({ spot: ['⭐', '#c6ff3d', tr('Sparad plats', 'Saved spot')], ramp: ['⚓', '#9fd8ff', tr('Båtramp', 'Boat ramp')], shop: ['🛒', '#f5cf5b', tr('Fiskebutik', 'Tackle shop')], water: ['💧', '#3fb6a8', tr('Fiskevatten', 'Fishing water')], permit: ['🎫', '#ff9f68', tr('Fiskekort', 'Fishing permit')] });

export default function MapPage() {
  const catches = useMyCatches();
  const { mine, toast, settings } = useApp();
  const L = getLang();
  const spots = useLoad(() => api('/spots', { cacheKey: 'spots' }), []);
  const comps = useLoad(() => api(`/competitions?when=upcoming${settings.showDemo ? '' : '&demo=0'}`, { cacheKey: 'comps-upcoming' }), [settings.showDemo]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [center, setCenter] = useState(null);

  const groups = useMemo(() => {
    const K = KINDS();
    const withPos = catches.filter((c) => c.lat != null);
    const pbIds = new Set();
    const by = {};
    for (const c of catches) (by[c.species] ||= []).push(c);
    for (const l of Object.values(by)) { const p = progression(l); p.weight.at(-1) && pbIds.add(p.weight.at(-1).catch.id); }
    const catchHtml = (c) => `<b>${esc(speciesName(c.species, L))} ${esc(formatWeight(c.weight_g))}</b><br/><span style="opacity:.7">${esc(fmtDate(c.caught_at))} · ${esc(c.water_name || '')}</span><br/><a data-href="/catch/${c.id}" href="#" style="color:#7fbf1f;font-weight:700">${tr('Visa fångst', 'View catch')} →</a>`;
    // hotspots: grid clusters with ≥ 4 catches
    const cells = {};
    for (const c of withPos) { const k = `${Math.round(c.lat / 0.02)}:${Math.round(c.lng / 0.03)}`; (cells[k] ||= []).push(c); }
    const hotspots = Object.values(cells).filter((l) => l.length >= 4).map((l) => ({ lat: l.reduce((a, c) => a + c.lat, 0) / l.length, lng: l.reduce((a, c) => a + c.lng, 0) / l.length, emoji: '🔥', color: '#ff6b4a', html: `<b>${tr('Hotspot', 'Hotspot')}</b><br/>${l.length} ${tr('fångster', 'catches')} · ${new Set(l.map((c) => c.species)).size} ${tr('arter', 'species')}<br/><span style="opacity:.7">${esc(l[0].water_name || '')}</span>` }));
    const sp = spots.data?.spots || [];
    const spotHtml = (s) => `<b>${esc(s.name)}</b>${s.is_demo ? ' <span style="color:#ffb547;font-size:11px">DEMO</span>' : ''}<br/><span style="opacity:.75">${esc(s.notes || '')}</span>${s.url ? `<br/><a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#7fbf1f;font-weight:700">${s.kind === 'permit' ? tr('Köp fiskekort / regler', 'Buy permit / rules') : tr('Länk', 'Link')} ↗</a>` : ''}${s.mine ? `<br/><span style="opacity:.6">${s.privacy === 'private' ? '🔒 ' + tr('Privat', 'Private') : '🌍 ' + tr('Delad', 'Shared')}</span>` : ''}`;
    const ofKind = (k) => sp.filter((s) => s.kind === k && (settings.showDemo || !s.is_demo)).map((s) => ({ lat: s.lat, lng: s.lng, emoji: K[k][0], color: K[k][1], html: spotHtml(s) }));
    return [
      { name: `🐟 ${tr('Mina fångster', 'My catches')}`, markers: withPos.filter((c) => !pbIds.has(c.id)).map((c) => ({ lat: c.lat, lng: c.lng, emoji: '🐟', color: '#2f5a3f', html: catchHtml(c) })) },
      { name: `🏆 ${tr('Personbästan', 'Personal bests')}`, markers: withPos.filter((c) => pbIds.has(c.id)).map((c) => ({ lat: c.lat, lng: c.lng, emoji: '🏆', color: '#f5cf5b', html: catchHtml(c) })) },
      { name: `🔥 ${tr('Mina hotspots', 'My hotspots')}`, markers: hotspots },
      { name: `⭐ ${tr('Sparade platser', 'Saved spots')}`, markers: sp.filter((s) => s.mine && s.kind === 'spot').map((s) => ({ lat: s.lat, lng: s.lng, emoji: '⭐', color: '#c6ff3d', html: spotHtml(s) })) },
      { name: `📓 ${tr('Fisketurer', 'Fishing trips')}`, visible: false, markers: mine.sessions.filter((s) => s.lat != null && (settings.showDemo || !s.is_demo)).map((s) => ({ lat: s.lat, lng: s.lng, emoji: '📓', color: '#b08cff', html: `<b>${esc(s.water_name || tr('Fisketur', 'Trip'))}</b><br/>${esc(fmtDate(s.started_at))} · ${s.catch_count} ${tr('fångster', 'catches')}<br/><a data-href="/trips/${s.id}" href="#" style="color:#7fbf1f;font-weight:700">${tr('Visa', 'View')} →</a>` })) },
      { name: `🚩 ${tr('Tävlingar', 'Competitions')}`, markers: (comps.data?.competitions || []).filter((c) => c.lat != null).map((c) => ({ lat: c.lat, lng: c.lng, emoji: '🚩', color: '#e86a92', html: `<b>${esc(c.title)}</b>${c.is_demo ? ' <span style="color:#ffb547;font-size:11px">DEMO</span>' : ''}<br/>${esc(fmtDate(c.start_at))} · ${esc(c.location_name || '')}<br/><a data-href="/competitions/${c.id}" href="#" style="color:#7fbf1f;font-weight:700">${tr('Till tävlingen', 'Open')} →</a>` })) },
      { name: `💧 ${tr('Fiskevatten', 'Fishing waters')}`, visible: false, markers: ofKind('water') },
      { name: `⚓ ${tr('Båtramper', 'Boat ramps')}`, markers: ofKind('ramp') },
      { name: `🛒 ${tr('Fiskebutiker', 'Tackle shops')}`, markers: ofKind('shop') },
      { name: `🎫 ${tr('Fiskekort & regler', 'Permits & rules')}`, markers: ofKind('permit') },
    ];
  }, [catches, spots.data, comps.data, mine.sessions, L, settings.showDemo]);
  const heat = useMemo(() => ({ points: catches.filter((c) => c.lat != null).map((c) => ({ lat: c.lat, lng: c.lng, w: 0.5 })), visible: false }), [catches]);
  const pick = useCallback((p) => { if (adding) { setDraft({ ...p, name: '', kind: 'spot', privacy: 'private', notes: '', url: '' }); setAdding(false); } }, [adding]);

  const saveSpot = async (s) => {
    try {
      if (s.id) await api(`/spots/${s.id}`, { method: 'PUT', body: s });
      else await api('/spots', { method: 'POST', body: s });
      toast(tr('Platsen sparad', 'Spot saved'), 'success'); setDraft(null); setEdit(null); spots.reload();
    } catch (e) { toast(errText(e), 'error'); }
  };
  const mySpots = (spots.data?.spots || []).filter((s) => s.mine);
  return (
    <div>
      <PageHead title={tr('Fiskekarta', 'Fishing map')} sub={tr('Dina platser är privata som standard. Välj lager uppe till höger.', 'Your locations are private by default. Choose layers top-right.')}>
        <button className="btn" onClick={async () => { try { const p = await currentPosition(); setCenter([p.lat, p.lng]); } catch { toast(tr('Kunde inte hämta position', 'Could not get position'), 'error'); } }}>📡 {tr('Min position', 'My position')}</button>
        <button className={`btn ${adding ? 'primary' : ''}`} onClick={() => setAdding(!adding)}>{adding ? tr('Tryck på kartan…', 'Tap the map…') : `⭐ ${tr('Spara plats', 'Save spot')}`}</button>
      </PageHead>
      <MapView key={center?.join()} groups={groups} heat={heat} onPick={pick} pick={null} center={center || [59.6, 16.5]} zoom={center ? 12 : 6} fit={!center} />
      <p className="tiny dim" style={{ marginTop: 8 }}>{tr('Tips: slå på “Fångsttäthet (heatmap)” i lagermenyn. Fiskekortslänkar går till externa källor – kontrollera alltid lokala regler.', 'Tip: enable “Catch density (heatmap)” in the layer menu. Permit links go to external sources – always check local rules.')}</p>
      <div className="card section">
        <div className="card-title"><h3>⭐ {tr('Mina sparade platser', 'My saved spots')}</h3></div>
        {!mySpots.length && <p className="small muted">{tr('Inga sparade platser. Tryck “Spara plats” och sedan på kartan.', 'No saved spots. Press “Save spot” then tap the map.')}</p>}
        <div className="list">{mySpots.map((s) => (
          <div key={s.id} className="list-item" style={{ cursor: 'default' }}>
            <div style={{ fontSize: 22 }}>{KINDS()[s.kind]?.[0]}</div>
            <div className="grow"><div className="row" style={{ gap: 6 }}><b>{s.name}</b><span className="badge">{s.privacy === 'private' ? '🔒 ' + tr('Privat', 'Private') : '🌍 ' + tr('Delad', 'Shared')}</span><DemoBadge show={s.is_demo} /></div><div className="small muted">{s.notes}</div></div>
            <button className="btn sm" onClick={() => setCenter([s.lat, s.lng])}>🗺️</button>
            <button className="btn sm" onClick={() => setEdit(s)}>✎</button>
            <button className="btn sm danger" onClick={() => setDel(s)}>🗑</button>
          </div>
        ))}</div>
      </div>
      {(draft || edit) && <SpotModal spot={draft || edit} onClose={() => { setDraft(null); setEdit(null); }} onSave={saveSpot} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={async () => { await api(`/spots/${del.id}`, { method: 'DELETE' }); spots.reload(); }} title={tr('Ta bort plats?', 'Delete spot?')} text={del?.name} />
    </div>
  );
}

function SpotModal({ spot, onClose, onSave }) {
  const [s, setS] = useState(spot);
  const K = KINDS();
  return (
    <Modal onClose={onClose} title={spot.id ? tr('Redigera plats', 'Edit spot') : tr('Ny plats', 'New spot')} footer={<><button className="btn" onClick={onClose}>{tr('Avbryt', 'Cancel')}</button><button className="btn primary" disabled={!s.name} onClick={() => onSave(s)}>{tr('Spara', 'Save')}</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label={tr('Namn', 'Name')}><input className="input" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} autoFocus /></Field>
        <Field label={tr('Typ', 'Type')}><select className="input" value={s.kind} onChange={(e) => setS({ ...s, kind: e.target.value })}>{Object.entries(K).map(([k, v]) => <option key={k} value={k}>{v[0]} {v[2]}</option>)}</select></Field>
        <Field label={tr('Anteckning', 'Note')}><textarea className="input" value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></Field>
        <Field label={tr('Länk (t.ex. fiskekort)', 'Link (e.g. permit)')}><input className="input" type="url" value={s.url || ''} onChange={(e) => setS({ ...s, url: e.target.value })} placeholder="https://" /></Field>
        <Field label={tr('Synlighet', 'Visibility')}><Seg value={s.privacy} onChange={(v) => setS({ ...s, privacy: v })} options={[['private', '🔒 ' + tr('Privat', 'Private')], ['public', '🌍 ' + tr('Dela publikt', 'Share publicly')]]} /></Field>
        <p className="tiny dim">{s.lat?.toFixed(5)}, {s.lng?.toFixed(5)}</p>
      </div>
    </Modal>
  );
}
