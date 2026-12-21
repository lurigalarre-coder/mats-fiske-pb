import { useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { GEAR_TYPES, speciesName } from '../../shared/species.js';
import { formatWeight } from '../lib/format.js';
import { gearStats } from '../lib/stats.js';
import { useMyCatches } from './PB.jsx';
import { PageHead, Modal, Field, Switch, Empty, DemoBadge, Confirm } from '../components/ui.jsx';

export default function Gear() {
  const { mine, reloadMine, toast, refreshMe } = useApp();
  const catches = useMyCatches();
  const L = getLang();
  const [type, setType] = useState('');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const stats = useMemo(() => new Map(gearStats(catches, mine.gear).map((s) => [s.gear.id, s])), [catches, mine.gear]);
  const list = mine.gear.filter((g) => !type || g.type === type);
  const save = async (g) => {
    try { if (g.id) await api(`/gear/${g.id}`, { method: 'PUT', body: g }); else await api('/gear', { method: 'POST', body: g }); toast(tr('Sparat', 'Saved'), 'success'); setEdit(null); reloadMine(); refreshMe(); }
    catch (e) { toast(errText(e), 'error'); }
  };
  const best = [...stats.values()].filter((s) => s.count).sort((a, b) => b.count - a.count)[0];
  return (
    <div>
      <PageHead title={tr('Utrustningsgarage', 'Gear garage')} sub={tr('Registrera spön, rullar, linor, beten, båtar och ekolod – och se vad som faktiskt ger fisk.', 'Register rods, reels, lines, lures, boats and fish finders – and see what actually catches fish.')}>
        <button className="btn primary" onClick={() => setEdit({ type: type || 'rod', brand: '', model: '', details: '', color: '', size: '', notes: '' })}>＋ {tr('Lägg till', 'Add')}</button>
      </PageHead>
      {best && <div className="banner info" style={{ marginBottom: 14 }}>🏆 {tr('Mest framgångsrik', 'Most successful')}: <b>{best.gear.brand} {best.gear.model}</b> – {best.count} {tr('fångster', 'catches')}, {tr('störst', 'biggest')} {formatWeight(best.maxWeight)}</div>}
      <div className="chips" style={{ marginBottom: 16 }}>
        <button className={`chip ${!type ? 'on' : ''}`} onClick={() => setType('')}>{tr('Allt', 'All')} ({mine.gear.length})</button>
        {GEAR_TYPES.map((t) => <button key={t.id} className={`chip ${type === t.id ? 'on' : ''}`} onClick={() => setType(t.id)}>{t.icon} {t[L]} ({mine.gear.filter((g) => g.type === t.id).length})</button>)}
      </div>
      {!list.length && <Empty icon="🧰" title={tr('Garaget är tomt', 'The garage is empty')}>{tr('Lägg till din utrustning och koppla den till fångster.', 'Add your gear and link it to catches.')}</Empty>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
        {list.map((g) => { const s = stats.get(g.id); const t = GEAR_TYPES.find((x) => x.id === g.type); return (
          <div key={g.id} className="card" style={{ opacity: g.retired ? 0.6 : 1 }}>
            <div className="row between"><span style={{ fontSize: 28 }}>{t?.icon}</span><div className="row" style={{ gap: 4 }}>{g.retired ? <span className="badge">{tr('Pensionerad', 'Retired')}</span> : null}<DemoBadge show={g.is_demo} /><button className="btn sm ghost" onClick={() => setEdit(g)}>✎</button><button className="btn sm ghost" onClick={() => setDel(g)}>🗑</button></div></div>
            <div className="tiny dim upper" style={{ marginTop: 6 }}>{t?.[L]}</div>
            <h3>{g.brand} {g.model}</h3>
            <p className="small muted">{[g.details, g.color, g.size].filter(Boolean).join(' · ')}</p>
            {['rod', 'reel', 'line', 'lure'].includes(g.type) && <div className="row between" style={{ marginTop: 12 }}>
              <div className="stat"><div className="v" style={{ fontSize: 26 }}>{s?.count || 0}</div><div className="l">{tr('fångster', 'catches')}</div></div>
              <div className="stat"><div className="v" style={{ fontSize: 26 }}>{s?.species || 0}</div><div className="l">{tr('arter', 'species')}</div></div>
              <div className="stat" style={{ textAlign: 'right' }}><div className="v accent" style={{ fontSize: 22 }}>{formatWeight(s?.maxWeight || null)}</div><div className="l">{tr('störst', 'biggest')}</div></div>
            </div>}
          </div>
        ); })}
      </div>
      {edit && <GearModal g={edit} onClose={() => setEdit(null)} onSave={save} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={async () => { await api(`/gear/${del.id}`, { method: 'DELETE' }); reloadMine(); }} title={tr('Ta bort utrustning?', 'Delete gear?')} text={`${del?.brand} ${del?.model}`} />
    </div>
  );
}

function GearModal({ g: init, onClose, onSave }) {
  const [g, setG] = useState(init);
  const L = getLang();
  const set = (k) => (e) => setG({ ...g, [k]: e.target.value });
  return (
    <Modal onClose={onClose} title={g.id ? tr('Redigera', 'Edit') : tr('Ny utrustning', 'New gear')} footer={<><button className="btn" onClick={onClose}>{tr('Avbryt', 'Cancel')}</button><button className="btn primary" disabled={!g.brand && !g.model} onClick={() => onSave(g)}>{tr('Spara', 'Save')}</button></>}>
      <div className="form-grid">
        <Field label={tr('Typ', 'Type')} className="full"><div className="chips" style={{ flexWrap: 'wrap' }}>{GEAR_TYPES.map((t) => <button type="button" key={t.id} className={`chip ${g.type === t.id ? 'on' : ''}`} onClick={() => setG({ ...g, type: t.id })}>{t.icon} {t[L]}</button>)}</div></Field>
        <Field label={tr('Märke', 'Brand')}><input className="input" value={g.brand || ''} onChange={set('brand')} /></Field>
        <Field label={tr('Modell', 'Model')}><input className="input" value={g.model || ''} onChange={set('model')} /></Field>
        <Field label={tr('Detaljer', 'Details')} className="full"><input className="input" value={g.details || ''} onChange={set('details')} placeholder={g.type === 'rod' ? '7\'0" ML 5–21 g' : g.type === 'line' ? '0.15 mm flätlina' : ''} /></Field>
        {g.type === 'lure' && <><Field label={tr('Färg', 'Colour')}><input className="input" value={g.color || ''} onChange={set('color')} /></Field><Field label={tr('Storlek', 'Size')}><input className="input" value={g.size || ''} onChange={set('size')} /></Field></>}
        <Field label={tr('Anteckningar', 'Notes')} className="full"><textarea className="input" value={g.notes || ''} onChange={set('notes')} /></Field>
        <div className="full"><Switch label={tr('Pensionerad (visas ej vid registrering)', 'Retired (hidden when registering)')} checked={!!g.retired} onChange={(v) => setG({ ...g, retired: v })} /></div>
      </div>
    </Modal>
  );
}
