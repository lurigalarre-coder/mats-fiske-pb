import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useApp } from '../lib/store.jsx';
import { tr, getLang } from '../lib/i18n.js';
import { SPECIES, SPECIES_BY_ID, speciesName, methodName } from '../../shared/species.js';
import { speciesPB } from '../../shared/pb.js';
import { fmtDate, formatWeight, formatLength, since, pctText, fmtNum } from '../lib/format.js';
import { sharePBCard } from '../lib/share.js';
import FishArt from '../components/FishArt.jsx';
import Scene from '../components/Scene.jsx';
import CatchMedia from '../components/Media.jsx';
import { AreaLine } from '../components/Charts.jsx';
import { PageHead, Seg, DemoBadge, Empty } from '../components/ui.jsx';

export function useMyCatches() {
  const { mine, pending, settings } = useApp();
  return useMemo(() => [...pending.map((p) => ({ ...p.body, id: `local-${p.client_id}`, pending: true })), ...mine.catches].filter((c) => settings.showDemo || !c.is_demo), [mine.catches, pending, settings.showDemo]);
}

export default function PBTracker() {
  const catches = useMyCatches();
  const nav = useNavigate();
  const L = getLang();
  const [filter, setFilter] = useState('caught');
  const [sort, setSort] = useState('recent');
  const bySp = useMemo(() => {
    const m = {};
    for (const c of catches) (m[c.species] ||= []).push(c);
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, speciesPB(v)]));
  }, [catches]);
  let list = SPECIES.filter((s) => (filter === 'caught' ? bySp[s.id] : filter === 'missing' ? !bySp[s.id] : filter === 'intl' ? s.intl : true));
  const lastRec = (id) => { const p = bySp[id]; if (!p) return ''; return [p.heaviest?.caught_at, p.longest?.caught_at].filter(Boolean).sort().at(-1) || ''; };
  if (sort === 'recent') list = [...list].sort((a, b) => lastRec(b.id).localeCompare(lastRec(a.id)));
  if (sort === 'weight') list = [...list].sort((a, b) => (bySp[b.id]?.heaviest?.weight_g || 0) / (b.typicalKg * 1000) - (bySp[a.id]?.heaviest?.weight_g || 0) / (a.typicalKg * 1000));
  if (sort === 'alpha') list = [...list].sort((a, b) => speciesName(a.id, L).localeCompare(speciesName(b.id, L)));
  if (sort === 'count') list = [...list].sort((a, b) => (bySp[b.id]?.count || 0) - (bySp[a.id]?.count || 0));
  const total = Object.keys(bySp).length;
  return (
    <div>
      <PageHead title={tr('PB-tracker', 'PB Tracker')} sub={tr(`Dina personbästan i ${total} av ${SPECIES.length} arter. Varje ny rekordfisk upptäcks automatiskt.`, `Your personal bests in ${total} of ${SPECIES.length} species. Every new record is detected automatically.`)}>
        <Link to="/catch/new" className="btn primary">＋ {tr('Ny fångst', 'New catch')}</Link>
      </PageHead>
      <div className="row wrap between" style={{ marginBottom: 16 }}>
        <Seg value={filter} onChange={setFilter} options={[['caught', tr('Fångade', 'Caught')], ['missing', tr('Ej fångade', 'Not caught')], ['intl', tr('Internationella', 'International')], ['all', tr('Alla', 'All')]]} />
        <select className="input" style={{ width: 'auto', minHeight: 40 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label={tr('Sortera', 'Sort')}>
          <option value="recent">{tr('Senaste rekord', 'Latest record')}</option><option value="weight">{tr('Mest imponerande', 'Most impressive')}</option>
          <option value="count">{tr('Flest fångster', 'Most catches')}</option><option value="alpha">{tr('A–Ö', 'A–Z')}</option>
        </select>
      </div>
      {list.length === 0 && <Empty icon="🏆" title={tr('Inga personbästan ännu', 'No personal bests yet')} action={<Link className="btn primary" to="/catch/new">{tr('Registrera fångst', 'Register catch')}</Link>} />}
      <div className="pb-grid">
        {list.map((s, i) => {
          const p = bySp[s.id];
          return (
            <div key={s.id} className={`pb-card rise rise-${(i % 5) + 1} ${p ? '' : 'empty'}`} onClick={() => nav(`/pb/${s.id}`)}>
              <div className="rank-glow" />
              <div className="row between"><div><h3>{speciesName(s.id, L)}</h3><div className="tiny dim" style={{ fontStyle: 'italic' }}>{s.latin}</div></div>{p ? <span className="badge lime">{p.count} st</span> : <span className="badge">🔒</span>}</div>
              <FishArt species={s.id} className="fish" animate={!!p} style={{ width: '100%', height: 86, margin: '6px 0 4px' }} />
              {p ? (
                <>
                  <div className="row between" style={{ alignItems: 'flex-end' }}>
                    <div className="stat"><div className="v accent">{formatWeight(p.heaviest?.weight_g)}</div><div className="l">{tr('Tyngsta', 'Heaviest')}</div></div>
                    <div className="stat" style={{ textAlign: 'right' }}><div className="v" style={{ fontSize: 24 }}>{formatLength(p.longest?.length_cm)}</div><div className="l">{tr('Längsta', 'Longest')}</div></div>
                  </div>
                  <div className="row between tiny dim" style={{ marginTop: 10 }}>
                    <span>{fmtDate(p.heaviest?.caught_at || p.longest?.caught_at)} · {since(lastRec(s.id))}</span>
                    {p.weightImprovement != null && <span className="accent">▲ {Math.round(p.weightImprovement)} %</span>}
                  </div>
                </>
              ) : <p className="small muted">{tr('Ingen fångst ännu – din första blir automatiskt ett PB.', 'No catch yet – your first one becomes a PB automatically.')}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SpeciesPB() {
  const { species } = useParams();
  const { user, toast } = useApp();
  const all = useMyCatches();
  const nav = useNavigate();
  const L = getLang();
  const [metric, setMetric] = useState('weight');
  const s = SPECIES_BY_ID[species];
  const list = all.filter((c) => c.species === species);
  const p = useMemo(() => speciesPB(list), [list]);
  if (!s) return <Empty title="404" />;
  const prog = p.progression[metric].map((x) => ({ t: new Date(x.catch.caught_at).getTime(), v: metric === 'weight' ? x.catch.weight_g / 1000 : x.catch.length_cm }));
  const cur = metric === 'weight' ? p.heaviest : p.longest;
  const prev = metric === 'weight' ? p.prevHeaviest : p.prevLongest;
  const imp = metric === 'weight' ? p.weightImprovement : p.lengthImprovement;
  const val = (c) => (metric === 'weight' ? formatWeight(c?.weight_g) : formatLength(c?.length_cm));
  return (
    <div>
      <PageHead back="/pb" title={speciesName(species, L)} sub={<><i>{s.latin}</i> · {tr(`${list.length} registrerade fångster`, `${list.length} registered catches`)}</>}>
        {cur && <button className="btn" onClick={() => sharePBCard(cur, user, { isPB: true, weight: metric === 'weight' && prev ? { improvement: imp } : null, length: metric === 'length' && prev ? { improvement: imp } : null }).catch(() => toast(tr('Kunde inte dela', 'Could not share'), 'error'))}>⤴ {tr('Dela PB-kort', 'Share PB card')}</button>}
        <Link to={`/catch/new?species=${species}`} className="btn primary">＋ {tr('Ny fångst', 'New catch')}</Link>
      </PageHead>
      <div className="hero" style={{ minHeight: 300 }}>
        <div className="scene">{cur?.media?.length ? <CatchMedia c={cur} /> : <Scene seed={species} />}</div>
        {!cur?.media?.length && <FishArt species={species} bubbles style={{ position: 'absolute', left: '15%', width: '70%', top: '6%', height: '62%', zIndex: -1 }} />}
        <div className="content" style={{ minHeight: 300 }}>
          <div className="row between"><Seg value={metric} onChange={setMetric} options={[['weight', tr('Tyngsta', 'Heaviest')], ['length', tr('Längsta', 'Longest')]]} />{cur?.is_demo && <DemoBadge />}</div>
          {cur ? (
            <div>
              <div className="upper" style={{ color: 'var(--lime)' }}>{tr('Nuvarande PB', 'Current PB')}</div>
              <div className="big">{val(cur)}</div>
              <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
                <span className="glass small">📅 {fmtDate(cur.caught_at)}</span>
                <span className="glass small">⏳ {tr('Senaste rekord', 'Last record')} {since(cur.caught_at)}</span>
                {prev && <span className="glass small">{tr('Tidigare PB', 'Previous PB')}: {val(prev)} ({fmtDate(prev.caught_at)})</span>}
                {imp != null && <span className="glass small" style={{ color: 'var(--lime)' }}>▲ {pctText(imp)}</span>}
              </div>
            </div>
          ) : <div><h2>{tr('Inget PB ännu', 'No PB yet')}</h2></div>}
        </div>
      </div>

      {cur && (
        <>
          <div className="grid g4 section">
            <div className="kpi"><div className="stat"><div className="v accent">{formatWeight(p.heaviest?.weight_g)}</div><div className="l">{tr('Tyngsta', 'Heaviest')}</div></div></div>
            <div className="kpi"><div className="stat"><div className="v">{formatLength(p.longest?.length_cm)}</div><div className="l">{tr('Längsta', 'Longest')}</div></div></div>
            <div className="kpi"><div className="stat"><div className="v">{p.progression.weight.length}</div><div className="l">{tr('Rekord slagna (vikt)', 'Records set (weight)')}</div></div></div>
            <div className="kpi"><div className="stat"><div className="v">{p.totalImprovement != null ? `${fmtNum(p.totalImprovement)} %` : '–'}</div><div className="l">{tr('Förbättring sedan första', 'Improvement since first')}</div></div></div>
          </div>
          <div className="card section">
            <div className="card-title"><h3>📈 {tr('Historisk PB-utveckling', 'Historical PB progression')}</h3><span className="small muted">{metric === 'weight' ? 'kg' : 'cm'}</span></div>
            {prog.length > 1 ? <AreaLine data={prog} x="t" y="v" xType="number" step name={metric === 'weight' ? 'kg' : 'cm'} labelFmt={(t) => fmtDate(t, { month: 'short', year: '2-digit' })} fmt={(v) => fmtNum(v, 2)} /> : <p className="small muted">{tr('Grafen visas när du slagit ditt PB minst en gång.', 'The chart appears once you have beaten your PB at least once.')}</p>}
            <div className="list" style={{ marginTop: 10 }}>
              {[...p.progression[metric]].reverse().map((x, i) => (
                <div key={x.catch.id} className="list-item" onClick={() => !x.catch.pending && nav(`/catch/${x.catch.id}`)}>
                  <div className="num" style={{ width: 34, color: i === 0 ? 'var(--accent)' : 'var(--text-3)' }}>{i === 0 ? '★' : `#${p.progression[metric].length - i}`}</div>
                  <div className="grow"><b>{val(x.catch)}</b><div className="small muted">{fmtDate(x.catch.caught_at)}{x.catch.water_name ? ` · ${x.catch.water_name}` : ''}</div></div>
                  {x.prev && <span className="badge lime">+{(((metric === 'weight' ? x.catch.weight_g / x.prev.weight_g : x.catch.length_cm / x.prev.length_cm) - 1) * 100).toFixed(1)} %</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="card section">
            <div className="card-title"><h3>🔟 {tr('Topp 10 personliga fångster', 'Top 10 personal catches')}</h3></div>
            <div className="scroll-x">
              <table className="tbl">
                <thead><tr><th>#</th><th>{tr('Vikt', 'Weight')}</th><th>{tr('Längd', 'Length')}</th><th>{tr('Datum', 'Date')}</th><th className="hide-sm">{tr('Metod', 'Method')}</th><th className="hide-sm">{tr('Bete', 'Lure')}</th></tr></thead>
                <tbody>{p.top10.map((c, i) => (
                  <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => !c.pending && nav(`/catch/${c.id}`)}>
                    <td className="num" style={{ color: i < 3 ? 'var(--accent)' : undefined }}>{i + 1}</td><td><b>{formatWeight(c.weight_g)}</b></td><td>{formatLength(c.length_cm)}</td><td>{fmtDate(c.caught_at)}</td>
                    <td className="hide-sm">{methodName(c.method, L)}</td><td className="hide-sm">{[c.lure_brand, c.lure_model].filter(Boolean).join(' ')}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
