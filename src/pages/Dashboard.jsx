import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang } from '../lib/i18n.js';
import { speciesName, SPECIES_BY_ID, WEATHER } from '../../shared/species.js';
import { speciesPB } from '../../shared/pb.js';
import { ACHIEVEMENTS, levelTitle } from '../../shared/achievements.js';
import { summary } from '../lib/stats.js';
import { forecast, conditionsScore, moonInfo, currentPosition } from '../lib/weather.js';
import { fmtDate, formatWeight, formatLength, fmtNum, fmtTime, since } from '../lib/format.js';
import { goalProgress } from '../lib/goals.js';
import { sharePBCard } from '../lib/share.js';
import CatchMedia from '../components/Media.jsx';
import { CatchRow } from '../components/CatchCard.jsx';
import { KPI, Progress, DemoBadge, LevelRing, Empty } from '../components/ui.jsx';

export function headlinePB(catches) {
  // The most impressive fish relative to what is typical for its species.
  let best = null, score = 0;
  for (const c of catches) {
    const s = SPECIES_BY_ID[c.species];
    if (!s || !c.weight_g) continue;
    const r = c.weight_g / (s.typicalKg * 1000);
    if (r > score) { score = r; best = c; }
  }
  return best || catches.find((c) => c.length_cm) || null;
}

export default function Dashboard() {
  const { user, progress, mine, pending, toast, settings } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const catches = useMemo(() => [...pending.map((p) => ({ ...p.body, id: `local-${p.client_id}`, pending: true })), ...mine.catches].filter((c) => settings.showDemo || !c.is_demo), [mine.catches, pending, settings.showDemo]);
  const sessions = mine.sessions.filter((s) => settings.showDemo || !s.is_demo);
  const sum = summary(catches, sessions);
  const hero = headlinePB(catches);
  const pbCount = useMemo(() => new Set(catches.map((c) => c.species)).size, [catches]);
  const comps = useLoad(() => api(`/competitions?when=upcoming${settings.showDemo ? '' : '&demo=0'}`, { cacheKey: 'comps-upcoming' }), [settings.showDemo]);
  const favSpecies = (user?.fav_species?.length ? user.fav_species : ['gadda', 'abborre']).slice(0, 2);
  const ranks = useLoad(() => Promise.all(favSpecies.map((s) => api(`/leaderboard?scope=friends&species=${s}&metric=heaviest&period=year${settings.showDemo ? '' : '&demo=0'}`).then((r) => ({ species: s, rows: r.rows })))), [favSpecies.join(), settings.showDemo]);
  const heroPB = hero ? speciesPB(catches.filter((c) => c.species === hero.species)) : null;
  const latestAch = [...(progress?.earned || [])].sort((a, b) => b.earned_at.localeCompare(a.earned_at)).slice(0, 4);
  const hour = new Date().getHours();
  const greet = hour < 5 ? tr('God natt', 'Good night') : hour < 10 ? tr('God morgon', 'Good morning') : hour < 17 ? tr('Hej', 'Hi') : tr('God kväll', 'Good evening');

  return (
    <div>
      <div className="page-head">
        <div className="rise">
          <div className="slogan">Every catch tells a story</div>
          <h1>{greet}, {user?.display_name?.split(' ')[0] || user?.username}</h1>
          <p className="sub">{levelTitle(progress?.level?.level || 1, L)} · {fmtNum(progress?.level?.xp)} XP {user?.is_demo && <DemoBadge />}</p>
        </div>
        <Link to="/achievements" className="row" style={{ gap: 14 }}>
          <LevelRing level={progress?.level} />
          <div className="hide-sm" style={{ width: 160 }}><div className="small muted">{tr('Till nästa nivå', 'To next level')}</div><Progress value={progress?.level?.ratio || 0} /><div className="tiny dim" style={{ marginTop: 4 }}>{fmtNum((progress?.level?.next || 0) - (progress?.level?.xp || 0))} XP</div></div>
        </Link>
      </div>

      {catches.length === 0 && (
        <div className="card rise" style={{ marginBottom: 18 }}>
          <Empty icon="🎣" title={tr('Din fiskehistoria börjar här', 'Your fishing story starts here')} action={<button className="btn primary" onClick={() => nav('/catch/new')}>＋ {tr('Registrera din första fångst', 'Register your first catch')}</button>}>
            {tr('Registrera en fångst så skapas ditt första personbästa automatiskt. Demodata kan visas/döljas i inställningar.', 'Register a catch and your first personal best is created automatically. Demo data can be shown/hidden in settings.')}
          </Empty>
        </div>
      )}

      {hero && (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'stretch' }} data-hero>
          <div className="hero rise rise-1" onClick={() => !hero.pending && nav(`/catch/${hero.id}`)} style={{ cursor: 'pointer' }}>
            <div className="scene"><CatchMedia c={hero} animate /></div>
            <div className="content">
              <div className="row between">
                <span className="badge pb">🏆 {tr('PERSONBÄSTA', 'PERSONAL BEST')}</span>
                <div className="row" style={{ gap: 6 }}><DemoBadge show={hero.is_demo} /><button className="btn sm" style={{ background: 'rgba(0,0,0,.45)', color: '#fff', border: '1px solid rgba(255,255,255,.2)' }} onClick={(e) => { e.stopPropagation(); sharePBCard(hero, user, { isPB: true }).catch(() => toast(tr('Kunde inte dela', 'Could not share'), 'error')); }}>⤴ {tr('Dela', 'Share')}</button></div>
              </div>
              <div>
                <div className="upper" style={{ color: 'var(--lime)' }}>{speciesName(hero.species, L)}</div>
                <div className="big">{hero.weight_g ? formatWeight(hero.weight_g).replace(/ (kg|g)$/, '') : fmtNum(hero.length_cm)}<small>{hero.weight_g ? (hero.weight_g < 1000 ? 'g' : 'kg') : 'cm'}</small></div>
                <div className="row wrap" style={{ marginTop: 12, gap: 8 }}>
                  <span className="glass small">📏 {formatLength(hero.length_cm)}</span>
                  <span className="glass small">📅 {fmtDate(hero.caught_at)}</span>
                  {heroPB?.weightImprovement != null && <span className="glass small" style={{ color: 'var(--lime)' }}>▲ {fmtNum(heroPB.weightImprovement, 1)} %</span>}
                  {hero.water_name && hero.location_privacy !== 'hidden' && <span className="glass small">📍 {hero.water_name}</span>}
                </div>
              </div>
            </div>
          </div>
          <div className="grid g2" style={{ alignContent: 'stretch' }}>
            <KPI className="rise rise-2" icon="🐟" value={fmtNum(sum.count)} label={tr('Fångster totalt', 'Total catches')} />
            <KPI className="rise rise-2" icon="🧬" value={sum.species} label={tr('Arter', 'Species')} />
            <KPI className="rise rise-3" icon="⏱️" value={fmtNum(sum.hours)} unit="h" label={tr('Fisketimmar', 'Fishing hours')} />
            <KPI className="rise rise-3" icon="🏆" value={pbCount} label={tr('Personbästan', 'Personal bests')} />
            <KPI className="rise rise-4" icon="⚖️" value={fmtNum(sum.avgWeight / 1000, 2)} unit="kg" label={tr('Snittvikt', 'Avg weight')} />
            <KPI className="rise rise-4" icon="📏" value={fmtNum(sum.avgLength, 1)} unit="cm" label={tr('Snittlängd', 'Avg length')} />
          </div>
        </div>
      )}
      <style>{`@media (max-width: 860px) { [data-hero] { grid-template-columns: 1fr !important; } }`}</style>

      <div className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <WeatherCard />
        <div className="card rise">
          <div className="card-title"><h3>🎯 {tr('Mål', 'Goals')}</h3><Link to="/achievements#goals">{tr('Hantera', 'Manage')}</Link></div>
          {mine.goals.length === 0 && <p className="small muted">{tr('Inga mål ännu. Sätt ett mål för säsongen!', 'No goals yet. Set a goal for the season!')}</p>}
          <div className="col" style={{ gap: 14 }}>
            {mine.goals.slice(0, 5).map((g) => { const p = goalProgress(g, catches, sessions); return (
              <div key={g.id}><div className="row between small"><b>{p.done ? '✅ ' : ''}{g.title}</b><span className="muted">{p.label}</span></div><Progress value={p.ratio} /></div>
            ); })}
          </div>
        </div>
      </div>

      <div className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div className="card">
          <div className="card-title"><h3>🐟 {tr('Senaste fångster', 'Latest catches')}</h3><Link to="/catches">{tr('Alla', 'All')}</Link></div>
          <div className="list">{catches.slice(0, 5).map((c) => <CatchRow key={c.id} c={c} />)}</div>
          {!catches.length && <p className="small muted">{tr('Inga fångster ännu.', 'No catches yet.')}</p>}
        </div>
        <div className="card">
          <div className="card-title"><h3>🚩 {tr('Kommande tävlingar', 'Upcoming competitions')}</h3><Link to="/competitions">{tr('Hitta fler', 'Find more')}</Link></div>
          <div className="list">
            {(comps.data?.competitions || []).sort((a, b) => b.joined - a.joined || a.start_at.localeCompare(b.start_at)).slice(0, 4).map((c) => (
              <div key={c.id} className="list-item" onClick={() => nav(`/competitions/${c.id}`)}>
                <div className="thumb" style={{ display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', textAlign: 'center' }}><div><div className="num accent" style={{ fontSize: 22, lineHeight: 1 }}>{new Date(c.start_at).getDate()}</div><div className="tiny upper">{fmtDate(c.start_at, { month: 'short' })}</div></div></div>
                <div className="grow"><div className="row" style={{ gap: 6 }}><b className="ellipsis">{c.title}</b><DemoBadge show={c.is_demo} /></div><div className="small muted ellipsis">{c.location_name} {c.joined && <span className="badge lime">{tr('Anmäld', 'Joined')}</span>}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div className="card">
          <div className="card-title"><h3>🥇 {tr('Rankning bland vänner', 'Friends ranking')} · {new Date().getFullYear()}</h3><Link to="/community?tab=leaderboard">{tr('Topplistor', 'Leaderboards')}</Link></div>
          <div className="grid g2">
            {(ranks.data || []).map((r) => { const me = r.rows.find((x) => x.is_me); return (
              <div key={r.species} className="kpi" style={{ cursor: 'pointer' }} onClick={() => nav(`/community?tab=leaderboard&species=${r.species}`)}>
                <div className="small muted">{speciesName(r.species, L)} · {tr('tyngst', 'heaviest')}</div>
                <div className="stat"><div className="v">{me ? `#${me.rank}` : '–'}<small>/ {r.rows.length}</small></div><div className="l">{me ? formatWeight(me.value) : tr('Ingen fångst i år', 'No catch this year')}</div></div>
                {r.rows[0] && !r.rows[0].is_me && <div className="tiny dim" style={{ marginTop: 6 }}>👑 {r.rows[0].user.username} {formatWeight(r.rows[0].value)}</div>}
              </div>
            ); })}
          </div>
        </div>
        <div className="card">
          <div className="card-title"><h3>🏅 {tr('Senaste märken', 'Recent badges')}</h3><Link to="/achievements">{tr('Alla märken', 'All badges')}</Link></div>
          <div className="grid g2">
            {latestAch.map((e) => { const a = ACHIEVEMENTS.find((x) => x.code === e.code); return a && (
              <div key={e.code} className="row" style={{ gap: 10 }}><div style={{ fontSize: 28 }}>{a.icon}</div><div><b className="small">{a[L][0]}</b><div className="tiny dim">{since(e.earned_at)}</div></div></div>
            ); })}
            {!latestAch.length && <p className="small muted">{tr('Registrera fångster för att låsa upp märken.', 'Register catches to unlock badges.')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WeatherCard() {
  const { user } = useApp();
  const [pos, setPos] = useState(null);
  const [fc, setFc] = useState(null);
  const [err, setErr] = useState(null);
  const L = getLang();
  useEffect(() => {
    currentPosition().then(setPos).catch(() => setPos({ lat: 59.61, lng: 16.55, fallback: true }));
  }, []);
  useEffect(() => {
    if (!pos) return;
    forecast(pos.lat, pos.lng).then(setFc).catch((e) => setErr(e));
  }, [pos]);
  const moon = moonInfo();
  const cond = conditionsScore(fc);
  const w = WEATHER.find((x) => x.id === fc?.weather);
  return (
    <div className="card rise">
      <div className="card-title"><h3>🌤️ {tr('Väder & fiskeförhållanden', 'Weather & fishing conditions')}</h3><span className="tiny dim">{pos?.fallback ? tr('Västerås (standard)', 'Västerås (default)') : tr('Din position', 'Your position')}</span></div>
      {err && <p className="small muted">{tr('Väderdata kunde inte hämtas just nu (kräver nätverk).', 'Weather data could not be fetched right now (requires network).')} {moon.icon} {moon.name}, {moon.illumination} %</p>}
      {!fc && !err && <div className="skeleton" style={{ height: 120 }} />}
      {fc && (
        <>
          <div className="row between">
            <div className="row" style={{ gap: 14 }}>
              <div style={{ fontSize: 44 }}>{w?.icon}</div>
              <div><div className="num" style={{ fontSize: 40, lineHeight: 1 }}>{Math.round(fc.temp)}°</div><div className="small muted">{w?.[L === 'en' ? 'en' : 'sv']}</div></div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="num accent" style={{ fontSize: 40, lineHeight: 1 }}>{cond.score}</div>
              <div className="tiny dim">{tr('Förhållanden (uppskattning)', 'Conditions (estimate)')}</div>
            </div>
          </div>
          <div className="row wrap small" style={{ margin: '12px 0', gap: 8 }}>
            <span className="badge">💨 {fmtNum(fc.wind, 1)} m/s {fc.windDir}</span>
            <span className="badge">🧭 {fc.pressure} hPa {fc.pressureTrend < -1 ? '↘' : fc.pressureTrend > 1 ? '↗' : '→'}</span>
            <span className="badge">{moon.icon} {moon.name}</span>
            {fc.sunrise && <span className="badge">🌅 {fmtTime(fc.sunrise)} – {fmtTime(fc.sunset)}</span>}
          </div>
          <div className="weather-strip">{fc.hourly.filter((_, i) => i % 3 === 0).map((h) => <div key={h.t}><div className="dim">{h.t.slice(11, 16)}</div><div style={{ fontSize: 18 }}>{WEATHER.find((x) => x.id === codeToId(h.code))?.icon}</div><b>{Math.round(h.temp)}°</b></div>)}</div>
          <p className="tiny dim" style={{ marginTop: 10 }}>{cond.factors.join(' · ')}. {tr('Poängen är en enkel tumregel – den garanterar inte fiskelycka.', 'The score is a simple rule of thumb – it does not guarantee fishing success.')} · Open-Meteo</p>
        </>
      )}
    </div>
  );
}
import { codeToWeather as codeToId } from '../lib/weather.js';
