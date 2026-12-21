import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store.jsx';
import { tr, getLang } from '../lib/i18n.js';
import { speciesName, methodName, WEATHER, MOON_PHASES } from '../../shared/species.js';
import * as S from '../lib/stats.js';
import { fmtNum, formatWeight, formatLength, fmtDate, kg } from '../lib/format.js';
import { useMyCatches } from './PB.jsx';
import { Bars, AreaLine, Lines, Donut } from '../components/Charts.jsx';
import { PageHead, KPI, Field, Empty } from '../components/ui.jsx';
import CatchMedia from '../components/Media.jsx';

const monthName = (m) => new Date(2026, m, 1).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'sv-SE', { month: 'short' });

export default function Stats() {
  const all = useMyCatches();
  const { mine, settings } = useApp();
  const L = getLang();
  const nav = useNavigate();
  const [f, setF] = useState({ period: 'all', from: '', to: '', species: '', water: '', method: '', gear: '', lure: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const years = useMemo(() => [...new Set(all.map((c) => new Date(c.caught_at).getFullYear()))].sort(), [all]);
  const filter = useMemo(() => {
    const y = new Date().getFullYear();
    const base = { species: f.species, water: f.water, method: f.method, gear: f.gear, lure: f.lure };
    if (f.period === 'year') return { ...base, year: y };
    if (f.period === 'lastyear') return { ...base, year: y - 1 };
    if (f.period === '12m') return { ...base, from: new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10) };
    if (f.period === 'custom') return { ...base, from: f.from, to: f.to };
    if (/^\d{4}$/.test(f.period)) return { ...base, year: Number(f.period) };
    return base;
  }, [f]);
  const cs = useMemo(() => S.applyFilters(all, filter), [all, filter]);
  const sessions = useMemo(() => {
    const ok = (s) => (settings.showDemo || !s.is_demo) && (!filter.year || new Date(s.started_at).getFullYear() === filter.year) && (!filter.from || s.started_at >= filter.from) && (!filter.to || s.started_at <= filter.to + 'T23:59') && (!filter.water || s.water_name === filter.water);
    return mine.sessions.filter(ok);
  }, [mine.sessions, filter, settings.showDemo]);
  const sum = S.summary(cs, sessions);
  const waters = [...new Set(all.map((c) => c.water_name).filter(Boolean))].sort();
  const lures = [...new Set(all.map(S.lureKey).filter(Boolean))].sort();
  const pbSpecies = f.species || S.speciesDistribution(cs, L)[0]?.key;
  const pbLine = pbSpecies ? S.pbTimeline(all, pbSpecies, 'weight') : [];
  const perMonth = S.perMonth(cs).map((m) => ({ ...m, name: monthName(m.m) }));
  const matrix = S.yearMonthMatrix(S.applyFilters(all, { ...filter, year: undefined, from: undefined, to: undefined })).map((r) => ({ ...r, name: monthName(r.m) }));
  const yearsData = S.perYear(S.applyFilters(all, { ...filter, year: undefined, from: undefined, to: undefined }));
  const hours = S.byHour(cs);
  const tod = S.timeOfDay(cs);
  const todNames = { natt: tr('Natt', 'Night'), gryning: tr('Gryning', 'Dawn'), formiddag: tr('Förmiddag', 'Morning'), eftermiddag: tr('Eftermiddag', 'Afternoon'), kvall: tr('Kväll', 'Evening') };
  const seasons = S.biggestBySeason(cs);
  const seasonNames = { vinter: tr('Vinter', 'Winter'), var: tr('Vår', 'Spring'), sommar: tr('Sommar', 'Summer'), host: tr('Höst', 'Autumn') };
  const topWaters = S.topBy(cs, (c) => c.water_name, 8);
  const topLures = S.topBy(cs, S.lureKey, 8);
  const topColors = S.topBy(cs, (c) => c.lure_color, 8);
  const moon = S.moonDistribution(cs);
  const pressure = S.histogram(cs.filter((c) => c.pressure), 'pressure', 5, 985, 1040);
  const wtemp = S.histogram(cs.filter((c) => c.water_temp != null), 'water_temp', 2, 0, 26);
  const weather = S.weatherDistribution(cs).map((w) => { const x = WEATHER.find((y) => y.id === w.key); return { ...w, name: x ? `${x.icon} ${x[L]}` : w.key }; });
  const species = S.speciesDistribution(cs, L);
  const methods = S.methodStats(cs, L);
  const gearStats = S.gearStats(cs, mine.gear).filter((g) => g.count).slice(0, 8);
  const sessionsPerYear = yearsData.map((y) => { const ss = mine.sessions.filter((s) => s.ended_at && new Date(s.started_at).getFullYear() === Number(y.year) && (settings.showDemo || !s.is_demo)); const h = ss.reduce((a, s) => a + (new Date(s.ended_at) - new Date(s.started_at)) / 36e5, 0); const succ = ss.filter((s) => s.catch_count > 0).length; return { year: y.year, perHour: h ? +(all.filter((c) => c.session_id && new Date(c.caught_at).getFullYear() === Number(y.year)).length / h).toFixed(2) : 0, success: ss.length ? Math.round((succ / ss.length) * 100) : 0 }; });

  if (!all.length) return <div><PageHead title={tr('Statistik', 'Statistics')} /><Empty icon="📊" title={tr('Ingen data ännu', 'No data yet')}>{tr('Registrera fångster för att se din statistik.', 'Register catches to see your statistics.')}</Empty></div>;
  return (
    <div>
      <PageHead title={tr('Statistik', 'Statistics')} sub={tr('Hitta mönster i din egen fiskehistorik. Alla diagram följer filtren.', 'Find patterns in your own fishing history. All charts follow the filters.')} />
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <Field label={tr('Period', 'Period')}><select className="input" value={f.period} onChange={set('period')}>
            <option value="all">{tr('Hela tiden', 'All time')}</option><option value="year">{tr('I år', 'This year')}</option><option value="lastyear">{tr('Förra året', 'Last year')}</option><option value="12m">{tr('Senaste 12 mån', 'Last 12 months')}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}<option value="custom">{tr('Anpassad…', 'Custom…')}</option></select></Field>
          {f.period === 'custom' && <><Field label={tr('Från', 'From')}><input type="date" className="input" value={f.from} onChange={set('from')} /></Field><Field label={tr('Till', 'To')}><input type="date" className="input" value={f.to} onChange={set('to')} /></Field></>}
          <Field label={tr('Art', 'Species')}><select className="input" value={f.species} onChange={set('species')}><option value="">{tr('Alla', 'All')}</option>{[...new Set(all.map((c) => c.species))].map((s) => <option key={s} value={s}>{speciesName(s, L)}</option>)}</select></Field>
          <Field label={tr('Plats', 'Location')}><select className="input" value={f.water} onChange={set('water')}><option value="">{tr('Alla', 'All')}</option>{waters.map((w) => <option key={w}>{w}</option>)}</select></Field>
          <Field label={tr('Teknik', 'Technique')}><select className="input" value={f.method} onChange={set('method')}><option value="">{tr('Alla', 'All')}</option>{[...new Set(all.map((c) => c.method).filter(Boolean))].map((m) => <option key={m} value={m}>{methodName(m, L)}</option>)}</select></Field>
          <Field label={tr('Utrustning', 'Equipment')}><select className="input" value={f.gear} onChange={set('gear')}><option value="">{tr('Alla', 'All')}</option>{mine.gear.filter((g) => ['rod', 'reel', 'line', 'lure'].includes(g.type)).map((g) => <option key={g.id} value={g.id}>{g.brand} {g.model}</option>)}</select></Field>
          <Field label={tr('Bete', 'Lure')}><select className="input" value={f.lure} onChange={set('lure')}><option value="">{tr('Alla', 'All')}</option>{lures.map((l) => <option key={l}>{l}</option>)}</select></Field>
        </div>
        {Object.entries(f).some(([k, v]) => v && v !== 'all' && k !== 'from' && k !== 'to') && <button className="link" style={{ marginTop: 10 }} onClick={() => setF({ period: 'all', from: '', to: '', species: '', water: '', method: '', gear: '', lure: '' })}>✕ {tr('Rensa filter', 'Clear filters')}</button>}
      </div>

      <div className="grid g4">
        <KPI icon="🐟" value={fmtNum(sum.count)} label={tr('Fångster', 'Catches')} />
        <KPI icon="⚖️" value={kg(sum.avgWeight)} unit="kg" label={tr('Snittvikt', 'Avg weight')} />
        <KPI icon="📏" value={fmtNum(sum.avgLength, 1)} unit="cm" label={tr('Snittlängd', 'Avg length')} />
        <KPI icon="⏱️" value={sum.perHour != null ? fmtNum(sum.perHour, 2) : '–'} label={tr('Fångster per fisketimme', 'Catches per fishing hour')} />
        <KPI icon="🧬" value={sum.species} label={tr('Arter', 'Species')} />
        <KPI icon="🕰️" value={fmtNum(sum.hours)} unit="h" label={tr('Fisketimmar', 'Fishing hours')} />
        <KPI icon="✅" value={sum.successRate != null ? Math.round(sum.successRate * 100) : '–'} unit="%" label={tr('Lyckade fisketurer', 'Successful trips')} />
        <KPI icon="🤲" value={sum.count ? Math.round((sum.released / sum.count) * 100) : 0} unit="%" label={tr('Återutsatta', 'Released')} />
      </div>

      <div className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
        <div className="card"><div className="card-title"><h3>📈 {tr('PB-utveckling', 'PB progression')} · {pbSpecies ? speciesName(pbSpecies, L) : ''}</h3><span className="small muted">kg</span></div>
          {pbLine.length > 1 ? <AreaLine data={pbLine} x="date" y="value" name="kg" xType="number" step labelFmt={(t) => fmtDate(t, { month: 'short', year: '2-digit' })} fmt={(v) => fmtNum(v, 2)} /> : <p className="small muted">{tr('För lite data', 'Not enough data')}</p>}</div>
        <div className="card"><div className="card-title"><h3>📅 {tr('Fångster per månad', 'Catches per month')}</h3></div><Bars data={perMonth} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches') }]} /></div>
        <div className="card"><div className="card-title"><h3>🔁 {tr('Årsjämförelse', 'Annual comparison')}</h3></div><Lines data={matrix} x="name" lines={years.map((y) => ({ key: y, name: String(y) }))} /></div>
        <div className="card"><div className="card-title"><h3>📆 {tr('Per år', 'Per year')}</h3></div>
          <Bars data={yearsData.map((y) => ({ ...y, kg: +(y.avgWeight / 1000).toFixed(2) }))} x="year" bars={[{ key: 'count', name: tr('Fångster', 'Catches') }, { key: 'species', name: tr('Arter', 'Species'), color: '#9fd8ff' }]} />
          <table className="tbl" style={{ marginTop: 10 }}><thead><tr><th>{tr('År', 'Year')}</th><th>{tr('Snittvikt', 'Avg')}</th><th>{tr('Störst', 'Biggest')}</th><th>{tr('Fångst/h', 'Catch/h')}</th><th>{tr('Lyckade turer', 'Success')}</th></tr></thead>
            <tbody>{yearsData.map((y, i) => <tr key={y.year}><td><b>{y.year}</b></td><td>{kg(y.avgWeight)} kg</td><td>{formatWeight(y.maxWeight)}</td><td>{sessionsPerYear[i]?.perHour || '–'}</td><td>{sessionsPerYear[i]?.success ?? '–'} %</td></tr>)}</tbody></table>
        </div>
        <div className="card"><div className="card-title"><h3>🕰️ {tr('Bästa tid på dygnet', 'Best time of day')}</h3></div>
          <Bars data={hours.map((h) => ({ ...h, name: `${String(h.h).padStart(2, '0')}` }))} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches') }]} height={200} />
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>{Object.entries(tod).map(([k, v]) => <span key={k} className="badge">{todNames[k]}: {v}</span>)}</div>
        </div>
        <div className="card"><div className="card-title"><h3>🍂 {tr('Största fisk per säsong', 'Biggest fish by season')}</h3></div>
          <div className="grid g2">{seasons.map((s) => (
            <div key={s.season} className="kpi" style={{ cursor: s.best ? 'pointer' : 'default', padding: 0, overflow: 'hidden' }} onClick={() => s.best && !s.best.pending && nav(`/catch/${s.best.id}`)}>
              <div style={{ height: 70, position: 'relative' }}>{s.best && <CatchMedia c={s.best} />}</div>
              <div style={{ padding: 10 }}><div className="small muted">{seasonNames[s.season]} · {s.count} st</div>{s.best ? <><b>{speciesName(s.best.species, L)}</b><div className="num accent" style={{ fontSize: 20 }}>{formatWeight(s.best.weight_g)}</div></> : <div className="dim">–</div>}</div>
            </div>
          ))}</div>
        </div>
        <div className="card"><div className="card-title"><h3>📍 {tr('Mest framgångsrika platser', 'Most successful locations')}</h3></div><Bars layout="vertical" data={topWaters.map((w) => ({ ...w, name: w.key.split(',')[0] }))} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches') }]} height={Math.max(180, topWaters.length * 34)} /></div>
        <div className="card"><div className="card-title"><h3>🎣 {tr('Mest framgångsrika beten', 'Most successful lures')}</h3></div>
          <div className="list">{topLures.map((l, i) => <div key={l.key} className="leader"><div className="pos">{i + 1}</div><div className="grow"><b>{l.key}</b><div className="small muted">{l.species} {tr('arter', 'species')} · {tr('störst', 'biggest')} {formatWeight(l.maxWeight)}</div></div><span className="num accent" style={{ fontSize: 22 }}>{l.count}</span></div>)}</div>
        </div>
        <div className="card"><div className="card-title"><h3>🎨 {tr('Bästa betesfärger', 'Best lure colours')}</h3></div><Bars layout="vertical" data={topColors.map((c) => ({ ...c, name: c.key }))} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches'), color: '#f5cf5b' }]} height={Math.max(180, topColors.length * 34)} /></div>
        <div className="card"><div className="card-title"><h3>🌦️ {tr('Bästa väderförhållanden', 'Best weather conditions')}</h3></div><Bars data={weather} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches'), color: '#9fd8ff' }]} /></div>
        <div className="card"><div className="card-title"><h3>🌙 {tr('Fångster per månfas', 'Catches by moon phase')}</h3></div>
          <Bars data={MOON_PHASES.map((m) => ({ name: `${m.icon} ${m[L]}`, count: moon[m.id] }))} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches'), color: '#b08cff' }]} />
          <p className="tiny dim">{tr('Ny- och fullmåne är kortare faser (~3,7 dygn) än tilltagande/avtagande (~11 dygn).', 'New and full moon are shorter phases (~3.7 days) than waxing/waning (~11 days).')}</p></div>
        <div className="card"><div className="card-title"><h3>🧭 {tr('Fördelning efter lufttryck', 'Distribution by air pressure')}</h3><span className="small muted">hPa</span></div><Bars data={pressure} x="label" bars={[{ key: 'count', name: tr('Fångster', 'Catches'), color: '#7bd389' }]} /></div>
        <div className="card"><div className="card-title"><h3>🌡️ {tr('Fördelning efter vattentemperatur', 'Distribution by water temperature')}</h3><span className="small muted">°C</span></div><Bars data={wtemp} x="label" bars={[{ key: 'count', name: tr('Fångster', 'Catches'), color: '#3fb6a8' }]} /></div>
        <div className="card"><div className="card-title"><h3>🧬 {tr('Artfördelning', 'Species distribution')}</h3></div><Donut data={species.slice(0, 9)} /></div>
        <div className="card"><div className="card-title"><h3>🪝 {tr('Teknik', 'Technique')}</h3></div><Bars layout="vertical" data={methods} x="name" bars={[{ key: 'count', name: tr('Fångster', 'Catches') }]} height={Math.max(180, methods.length * 32)} /></div>
        <div className="card"><div className="card-title"><h3>🧰 {tr('Utrustning som ger resultat', 'Gear that delivers')}</h3></div>
          {gearStats.length ? <div className="list">{gearStats.map((g, i) => <div key={g.gear.id} className="leader"><div className="pos">{i + 1}</div><div className="grow"><b>{g.gear.brand} {g.gear.model}</b><div className="small muted">{g.species} {tr('arter', 'species')} · {tr('störst', 'biggest')} {formatWeight(g.maxWeight)}</div></div><span className="num accent" style={{ fontSize: 22 }}>{g.count}</span></div>)}</div> : <p className="small muted">{tr('Koppla utrustning till fångster för att se detta.', 'Link gear to catches to see this.')}</p>}
        </div>
      </div>
    </div>
  );
}
