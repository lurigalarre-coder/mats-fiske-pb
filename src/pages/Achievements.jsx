import { useEffect, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { ACHIEVEMENTS, levelTitle, LEVEL_TITLES } from '../../shared/achievements.js';
import { SPECIES, speciesName } from '../../shared/species.js';
import { fmtDate, fmtNum } from '../lib/format.js';
import { goalProgress, GOAL_KINDS } from '../lib/goals.js';
import { useMyCatches } from './PB.jsx';
import { PageHead, Progress, LevelRing, Modal, Field, Seg, Confirm } from '../components/ui.jsx';

export default function Achievements() {
  const { progress, refreshMe, mine, reloadMine, toast } = useApp();
  const L = getLang();
  const catches = useMyCatches();
  const [filter, setFilter] = useState('all');
  const [goalOpen, setGoalOpen] = useState(false);
  const [del, setDel] = useState(null);
  useEffect(() => { refreshMe().catch(() => {}); if (location.hash === '#goals') setTimeout(() => document.getElementById('goals')?.scrollIntoView({ behavior: 'smooth' }), 300); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const earned = new Map((progress?.earned || []).map((e) => [e.code, e.earned_at]));
  const evals = new Map((progress?.evaluated || []).map((e) => [e.code, e]));
  const list = ACHIEVEMENTS.filter((a) => filter === 'all' || (filter === 'done' ? earned.has(a.code) : !earned.has(a.code)));
  const lvl = progress?.level;
  // annual milestones
  const years = [...new Set(catches.map((c) => new Date(c.caught_at).getFullYear()))].sort().reverse();
  const milestones = [25, 50, 100, 150, 200];
  return (
    <div>
      <PageHead title={tr('Märken & nivåer', 'Badges & levels')} sub={tr('Samla märken, tjäna XP och klättra i nivåer.', 'Collect badges, earn XP and level up.')} />
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="row wrap" style={{ gap: 22 }}>
          <LevelRing level={lvl} />
          <div className="grow" style={{ minWidth: 220 }}>
            <h2>{levelTitle(lvl?.level || 1, L)}</h2>
            <p className="small muted">{fmtNum(lvl?.xp)} XP · {tr('nästa nivå vid', 'next level at')} {fmtNum(lvl?.next)} XP</p>
            <div style={{ marginTop: 10 }}><Progress value={lvl?.ratio || 0} /></div>
            <p className="tiny dim" style={{ marginTop: 8 }}>{tr('XP: 10/fångst, +5 för C&R, +5 med foto, +50/slaget PB, +15/fisketur, +25/tävling, +200/vinst, plus märkesbonus.', 'XP: 10/catch, +5 C&R, +5 with photo, +50/PB broken, +15/trip, +25/competition, +200/win, plus badge bonus.')}</p>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>{LEVEL_TITLES[L === 'en' ? 'en' : 'sv'].map((t, i) => <span key={t} className={`badge ${Math.floor(((lvl?.level || 1) - 1) / 2) >= i ? 'lime' : ''}`}>{i * 2 + 1}+ {t}</span>)}</div>
        </div>
      </div>
      <div className="row between wrap" style={{ marginBottom: 14 }}>
        <h2>🏅 {tr('Märken', 'Badges')} <span className="muted" style={{ fontSize: 18 }}>{earned.size}/{ACHIEVEMENTS.length}</span></h2>
        <Seg value={filter} onChange={setFilter} options={[['all', tr('Alla', 'All')], ['done', tr('Upplåsta', 'Unlocked')], ['todo', tr('Låsta', 'Locked')]]} />
      </div>
      <div className="badges">
        {list.map((a, i) => { const e = evals.get(a.code); const done = earned.has(a.code); return (
          <div key={a.code} className={`ach ${a.tier} ${done ? '' : 'locked'} rise rise-${(i % 5) + 1}`} title={a[L][1]}>
            <div className="medal">{a.icon}</div>
            <b className="small">{a[L][0]}</b>
            <div className="tiny dim" style={{ margin: '2px 0 8px' }}>{a[L][1]}</div>
            {done ? <span className="badge lime">✓ {fmtDate(earned.get(a.code))}</span> : <><Progress value={e?.ratio || 0} /><div className="tiny dim" style={{ marginTop: 4 }}>{fmtNum(Math.min(e?.value || 0, e?.target || 0), 1)} / {e?.target}</div></>}
            <div className="tiny" style={{ marginTop: 6, color: `var(--${a.tier})` }}>+{a.xp} XP</div>
          </div>
        ); })}
      </div>

      <div className="section" id="goals">
        <div className="row between"><h2>🎯 {tr('Personliga mål', 'Personal goals')}</h2><button className="btn primary" onClick={() => setGoalOpen(true)}>＋ {tr('Nytt mål', 'New goal')}</button></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', marginTop: 14 }}>
          {mine.goals.map((g) => { const p = goalProgress(g, catches, mine.sessions); return (
            <div key={g.id} className="card">
              <div className="row between"><b>{p.done ? '✅ ' : ''}{g.title}</b><button className="btn sm ghost" onClick={() => setDel(g)} aria-label={tr('Ta bort', 'Delete')}>✕</button></div>
              <div className="small muted" style={{ margin: '4px 0 10px' }}>{GOAL_KINDS().find(([k]) => k === g.kind)?.[1]}{g.species ? ` · ${speciesName(g.species, L)}` : ''}{g.year ? ` · ${g.year}` : ''}</div>
              <Progress value={p.ratio} /><div className="row between small" style={{ marginTop: 6 }}><span className="muted">{p.label}</span><b className="accent">{Math.round(p.ratio * 100)} %</b></div>
            </div>
          ); })}
        </div>
        {!mine.goals.length && <p className="muted small" style={{ marginTop: 10 }}>{tr('Sätt upp ett mål – t.ex. “Abborre 50 cm” eller “100 fångster i år”.', 'Set a goal – e.g. “Perch 50 cm” or “100 catches this year”.')}</p>}
      </div>

      <div className="section">
        <h2>📆 {tr('Årliga milstolpar', 'Annual milestones')}</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', marginTop: 14 }}>
          {years.map((y) => { const n = catches.filter((c) => new Date(c.caught_at).getFullYear() === y).length; const sp = new Set(catches.filter((c) => new Date(c.caught_at).getFullYear() === y).map((c) => c.species)).size; return (
            <div key={y} className="card"><div className="row between"><h3 className="num" style={{ fontSize: 28 }}>{y}</h3><span className="badge lime">{n} {tr('fångster', 'catches')} · {sp} {tr('arter', 'species')}</span></div>
              <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>{milestones.map((m) => <span key={m} className={`badge ${n >= m ? 'pb' : ''}`}>{n >= m ? '★' : '☆'} {m}</span>)}</div></div>
          ); })}
        </div>
      </div>
      {goalOpen && <GoalModal onClose={() => setGoalOpen(false)} onSaved={() => { setGoalOpen(false); reloadMine(); }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={async () => { try { await api(`/goals/${del.id}`, { method: 'DELETE' }); reloadMine(); } catch (e) { toast(errText(e), 'error'); } }} title={tr('Ta bort mål?', 'Delete goal?')} text={del?.title} />
    </div>
  );
}

function GoalModal({ onClose, onSaved }) {
  const { toast } = useApp();
  const L = getLang();
  const [g, setG] = useState({ title: '', kind: 'length', species: 'abborre', target: '', year: new Date().getFullYear() });
  const needsSpecies = g.kind === 'weight' || g.kind === 'length';
  const unit = g.kind === 'weight' ? 'kg' : g.kind === 'length' ? 'cm' : g.kind === 'hours' ? 'h' : 'st';
  const autoTitle = () => (g.kind === 'weight' ? `${speciesName(g.species, L)} ${g.target} kg` : g.kind === 'length' ? `${speciesName(g.species, L)} ${g.target} cm` : g.kind === 'count' ? tr(`${g.target} fångster ${g.year}`, `${g.target} catches ${g.year}`) : g.kind === 'species' ? tr(`${g.target} arter ${g.year}`, `${g.target} species ${g.year}`) : tr(`${g.target} fisketimmar`, `${g.target} fishing hours`));
  const save = async () => {
    try { await api('/goals', { method: 'POST', body: { ...g, title: g.title || autoTitle(), species: needsSpecies ? g.species : null, target: g.kind === 'weight' ? Number(g.target) * 1000 : Number(g.target) } }); toast(tr('Målet sparat', 'Goal saved'), 'success'); onSaved(); }
    catch (e) { toast(errText(e), 'error'); }
  };
  return (
    <Modal onClose={onClose} title={tr('Nytt mål', 'New goal')} footer={<button className="btn primary" disabled={!g.target} onClick={save}>{tr('Spara', 'Save')}</button>}>
      <div className="col" style={{ gap: 12 }}>
        <Field label={tr('Typ', 'Type')}><select className="input" value={g.kind} onChange={(e) => setG({ ...g, kind: e.target.value })}>{GOAL_KINDS().map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {needsSpecies && <Field label={tr('Art', 'Species')}><select className="input" value={g.species} onChange={(e) => setG({ ...g, species: e.target.value })}>{SPECIES.map((s) => <option key={s.id} value={s.id}>{speciesName(s.id, L)}</option>)}</select></Field>}
        <Field label={`${tr('Mål', 'Target')} (${unit})`}><input className="input" inputMode="decimal" value={g.target} onChange={(e) => setG({ ...g, target: e.target.value.replace(',', '.') })} /></Field>
        {!needsSpecies && <Field label={tr('År', 'Year')}><input className="input" type="number" value={g.year} onChange={(e) => setG({ ...g, year: e.target.value })} /></Field>}
        <Field label={tr('Rubrik (valfri)', 'Title (optional)')}><input className="input" placeholder={g.target ? autoTitle() : ''} value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
