import { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api, uploadFiles, compressImage } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { SPECIES, METHODS, speciesName, methodName, GEAR_TYPES } from '../../shared/species.js';
import { speciesPB } from '../../shared/pb.js';
import { ACHIEVEMENTS, levelTitle } from '../../shared/achievements.js';
import { fmtDate, formatWeight, formatLength } from '../lib/format.js';
import Scene from '../components/Scene.jsx';
import FishArt from '../components/FishArt.jsx';
import { CatchTile } from '../components/CatchCard.jsx';
import { PageHead, Avatar, DemoBadge, Modal, Field, Seg, Empty, ReportButton, LevelRing } from '../components/ui.jsx';
import { goalProgress } from '../lib/goals.js';

export default function Profile() {
  const { id } = useParams();
  const { user: me, toast, setUser, mine } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const prof = useLoad(() => api(`/users/${id}`), [id]);
  const u = prof.data?.user;
  const catches = useLoad(() => (u && !u.restricted ? api(`/catches?user=${u.id}`) : Promise.resolve({ catches: [] })), [u?.id]);
  const gear = useLoad(() => (u?.visible?.gear ? api(`/users/${u.id}/gear`) : Promise.resolve({ gear: [] })), [u?.id, u?.visible?.gear]);
  const [tab, setTab] = useState('pbs');
  const [editing, setEditing] = useState(false);
  const [list, setList] = useState(null);
  const isMe = u?.relation === 'self';
  const cs = catches.data?.catches || [];
  const pbs = useMemo(() => { const by = {}; for (const c of cs) (by[c.species] ||= []).push(c); return Object.entries(by).map(([s, l]) => ({ s, p: speciesPB(l) })).sort((a, b) => (b.p.heaviest?.weight_g || 0) - (a.p.heaviest?.weight_g || 0)); }, [cs]);
  if (prof.error) return <Empty icon="🔍" title={tr('Profilen hittades inte', 'Profile not found')} />;
  if (!u) return <div className="skeleton" style={{ height: 380 }} />;
  const follow = async () => { try { await api(`/users/${u.id}/follow`, { method: 'POST' }); prof.reload(); } catch (e) { toast(errText(e), 'error'); } };
  return (
    <div>
      <div className="cover">{u.cover_url ? <img src={u.cover_url} alt="" /> : <Scene seed={u.id * 7} />}</div>
      <div className="profile-head">
        <Avatar user={u} size="lg" />
        <div className="grow" style={{ paddingBottom: 6 }}>
          <div className="row wrap" style={{ gap: 8 }}><h2 style={{ fontSize: 28 }}>{u.display_name || u.username}</h2><DemoBadge show={u.is_demo} />{u.level && <span className="badge lime">{tr('Nivå', 'Level')} {u.level.level} · {levelTitle(u.level.level, L)}</span>}</div>
          <div className="small muted">@{u.username}{u.home_region ? ` · 📍 ${u.home_region}` : ''}</div>
        </div>
        <div className="row" style={{ paddingBottom: 6 }}>
          {isMe ? <><button className="btn" onClick={() => setEditing(true)}>✎ {tr('Redigera profil', 'Edit profile')}</button><Link className="btn" to="/settings#privacy">🔒</Link></>
            : <>{!u.restricted && <Link className="btn" to={`/compare/${u.id}`}>⚖️ {tr('Jämför PB', 'Compare PBs')}</Link>}<button className={`btn ${u.is_following ? '' : 'primary'}`} onClick={follow}>{u.is_following ? tr('Följer ✓', 'Following ✓') : tr('Följ', 'Follow')}</button><ReportButton type="user" id={u.id} /></>}
        </div>
      </div>
      {u.restricted ? <div className="card section"><Empty icon="🔒" title={tr('Profilen är privat', 'This profile is private')}>{tr('Följ fiskaren för att se mer, om profilen är öppen för följare.', 'Follow the angler to see more, if the profile is open to followers.')}</Empty></div> : (
        <>
          <div className="row wrap" style={{ margin: '18px 0', gap: 18 }}>
            <button className="link" style={{ color: 'var(--text)' }} onClick={() => setList('followers')}><b className="num" style={{ fontSize: 22 }}>{u.followers}</b> <span className="muted">{tr('följare', 'followers')}</span></button>
            <button className="link" style={{ color: 'var(--text)' }} onClick={() => setList('following')}><b className="num" style={{ fontSize: 22 }}>{u.following}</b> <span className="muted">{tr('följer', 'following')}</span></button>
            <span><b className="num" style={{ fontSize: 22 }}>{cs.length}</b> <span className="muted">{tr('synliga fångster', 'visible catches')}</span></span>
            <span><b className="num" style={{ fontSize: 22 }}>{pbs.length}</b> <span className="muted">PB</span></span>
          </div>
          {u.bio && <p style={{ maxWidth: 680, marginBottom: 12 }}>{u.bio}</p>}
          <div className="row wrap" style={{ gap: 6, marginBottom: 18 }}>
            {u.fav_species?.map((s) => <span key={s} className="badge lime">🐟 {speciesName(s, L)}</span>)}
            {u.fav_methods?.map((m) => <span key={m} className="badge">🎣 {methodName(m, L)}</span>)}
          </div>
          <Seg value={tab} onChange={setTab} options={[['pbs', `🏆 ${tr('PB-samling', 'PB collection')}`], ['catches', `🐟 ${tr('Fångster', 'Catches')}`], ['badges', `🏅 ${tr('Märken', 'Badges')}`], ['gear', `🧰 ${tr('Utrustning', 'Gear')}`], ['comps', `🚩 ${tr('Tävlingar', 'Competitions')}`], ['goals', `🎯 ${tr('Mål', 'Goals')}`]]} />
          <div className="section">
            {tab === 'pbs' && (u.visible?.pbs ? <div className="pb-grid">{pbs.map(({ s, p }) => (
              <div key={s} className="pb-card" onClick={() => nav(`/catch/${p.heaviest?.id || p.longest?.id}`)}>
                <h3>{speciesName(s, L)}</h3><FishArt species={s} style={{ width: '100%', height: 80 }} />
                <div className="row between"><span className="num accent" style={{ fontSize: 26 }}>{formatWeight(p.heaviest?.weight_g)}</span><span className="num" style={{ fontSize: 20 }}>{formatLength(p.longest?.length_cm)}</span></div>
                <div className="tiny dim">{fmtDate(p.heaviest?.caught_at)}</div>
              </div>))}{!pbs.length && <Empty title={tr('Inga synliga PB', 'No visible PBs')} />}</div> : <Empty icon="🔒" title={tr('PB-samlingen är privat', 'PB collection is private')} />)}
            {tab === 'catches' && (cs.length ? <div className="tiles">{cs.slice(0, 60).map((c) => <CatchTile key={c.id} c={c} />)}</div> : <Empty title={tr('Inga synliga fångster', 'No visible catches')} />)}
            {tab === 'badges' && (u.visible?.achievements ? <div className="badges">{ACHIEVEMENTS.filter((a) => u.earned?.some((e) => e.code === a.code)).map((a) => <div key={a.code} className={`ach ${a.tier}`}><div className="medal">{a.icon}</div><b className="small">{a[L][0]}</b><div className="tiny dim">{fmtDate(u.earned.find((e) => e.code === a.code)?.earned_at)}</div></div>)}</div> : <Empty icon="🔒" title={tr('Privat', 'Private')} />)}
            {tab === 'gear' && (u.visible?.gear ? <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>{(gear.data?.gear || []).map((g) => <div key={g.id} className="card"><div style={{ fontSize: 24 }}>{GEAR_TYPES.find((t) => t.id === g.type)?.icon}</div><b>{g.brand} {g.model}</b><div className="small muted">{[g.details, g.color, g.size].filter(Boolean).join(' · ')}</div></div>)}</div> : <Empty icon="🔒" title={tr('Utrustningen är privat', 'Gear is private')} />)}
            {tab === 'comps' && (u.visible?.competitions ? <div className="card"><div className="list">{(u.competitions || []).map((c) => <Link key={c.id} to={`/competitions/${c.id}`} className="list-item"><div className="num" style={{ width: 40, fontSize: 22, color: c.rank === 1 ? 'var(--gold)' : undefined }}>{c.rank ? `#${c.rank}` : '–'}</div><div className="grow"><b>{c.title}</b> <DemoBadge show={c.is_demo} /><div className="small muted">{fmtDate(c.start_at)} · {c.field} {tr('deltagare', 'participants')}</div></div>{c.rank === 1 && new Date(c.end_at) < new Date() && <span>👑</span>}</Link>)}</div>{!u.competitions?.length && <p className="muted small">{tr('Inga tävlingar.', 'No competitions.')}</p>}</div> : <Empty icon="🔒" title={tr('Privat', 'Private')} />)}
            {tab === 'goals' && (u.visible?.goals ? <div className="card col" style={{ gap: 14 }}>{(isMe ? mine.goals : u.goals || []).map((g) => { const p = goalProgress(g, cs, isMe ? mine.sessions : []); return <div key={g.id}><div className="row between small"><b>{g.title}</b><span className="muted">{p.label}</span></div><div className="progress"><i style={{ width: `${p.ratio * 100}%` }} /></div></div>; })}{!(isMe ? mine.goals : u.goals || []).length && <p className="small muted">{tr('Inga mål.', 'No goals.')}</p>}</div> : <Empty icon="🔒" title={tr('Målen är privata', 'Goals are private')} />)}
          </div>
        </>
      )}
      {editing && <EditProfile onClose={() => setEditing(false)} onSaved={(nu) => { setUser(nu); prof.reload(); setEditing(false); }} />}
      {list && <FollowList id={u.id} kind={list} onClose={() => setList(null)} />}
    </div>
  );
}

function FollowList({ id, kind, onClose }) {
  const { data } = useLoad(() => api(`/users/${id}/${kind}`), [id, kind]);
  const nav = useNavigate();
  return (
    <Modal onClose={onClose} title={kind === 'followers' ? tr('Följare', 'Followers') : tr('Följer', 'Following')}>
      <div className="list">{(data?.users || []).map((u) => <div key={u.id} className="list-item" onClick={() => { onClose(); nav(`/u/${u.id}`); }}><Avatar user={u} /><div className="grow"><b>{u.display_name}</b><div className="small muted">@{u.username}</div></div><DemoBadge show={u.is_demo} /></div>)}</div>
    </Modal>
  );
}

function EditProfile({ onClose, onSaved }) {
  const { user, toast } = useApp();
  const L = getLang();
  const [f, setF] = useState({ username: user.username, display_name: user.display_name || '', bio: user.bio || '', home_region: user.home_region || '', fav_species: user.fav_species || [], fav_methods: user.fav_methods || [], avatar_url: user.avatar_url, cover_url: user.cover_url });
  const [busy, setBusy] = useState(false);
  const upload = async (key, file) => { if (!file) return; setBusy(true); try { const [m] = await uploadFiles([await compressImage(file, key === 'avatar_url' ? 600 : 2000)]); setF((x) => ({ ...x, [key]: m.url })); } catch (e) { toast(errText(e), 'error'); } setBusy(false); };
  const save = async () => { try { const r = await api('/me', { method: 'PATCH', body: f }); toast(tr('Profilen sparad', 'Profile saved'), 'success'); onSaved(r.user); } catch (e) { toast(errText(e), 'error'); } };
  const toggle = (k, v) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  return (
    <Modal wide onClose={onClose} title={tr('Redigera profil', 'Edit profile')} footer={<><button className="btn" onClick={onClose}>{tr('Avbryt', 'Cancel')}</button><button className="btn primary" disabled={busy} onClick={save}>{tr('Spara', 'Save')}</button></>}>
      <div className="form-grid">
        <Field label={tr('Profilbild', 'Profile photo')}><div className="row"><Avatar user={{ ...user, avatar_url: f.avatar_url }} /><input type="file" accept="image/*" onChange={(e) => upload('avatar_url', e.target.files[0])} />{f.avatar_url && <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, avatar_url: null })}>✕</button>}</div></Field>
        <Field label={tr('Omslagsbild', 'Cover photo')}><div className="row"><input type="file" accept="image/*" onChange={(e) => upload('cover_url', e.target.files[0])} />{f.cover_url && <button type="button" className="btn sm ghost" onClick={() => setF({ ...f, cover_url: null })}>✕</button>}</div></Field>
        <Field label={tr('Användarnamn', 'Username')}><input className="input" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label={tr('Namn', 'Name')}><input className="input" value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></Field>
        <Field label={tr('Hemregion', 'Home region')} className="full"><input className="input" list="regions" value={f.home_region} onChange={(e) => setF({ ...f, home_region: e.target.value })} /><datalist id="regions">{['Mälardalen', 'Stockholm', 'Västra Götaland', 'Skåne', 'Småland', 'Jönköping', 'Östergötland', 'Örebro', 'Värmland', 'Dalarna', 'Uppland', 'Jämtland', 'Västerbotten', 'Norrbotten', 'Blekinge', 'Halland', 'Gotland'].map((r) => <option key={r} value={r} />)}</datalist></Field>
        <Field label={tr('Biografi', 'Biography')} className="full"><textarea className="input" maxLength={600} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
        <Field label={tr('Favoritarter', 'Favourite species')} className="full"><div className="chips" style={{ flexWrap: 'wrap' }}>{SPECIES.map((s) => <button type="button" key={s.id} className={`chip ${f.fav_species.includes(s.id) ? 'on' : ''}`} onClick={() => toggle('fav_species', s.id)}>{speciesName(s.id, L)}</button>)}</div></Field>
        <Field label={tr('Favoritmetoder', 'Favourite methods')} className="full"><div className="chips" style={{ flexWrap: 'wrap' }}>{METHODS.map((m) => <button type="button" key={m.id} className={`chip ${f.fav_methods.includes(m.id) ? 'on' : ''}`} onClick={() => toggle('fav_methods', m.id)}>{m[L]}</button>)}</div></Field>
      </div>
    </Modal>
  );
}

export function Compare() {
  const { id } = useParams();
  const L = getLang();
  const { data, error } = useLoad(() => api(`/compare/${id}`), [id]);
  if (error) return <Empty icon="🔒" title={errText(error)} />;
  if (!data) return <div className="skeleton" style={{ height: 300 }} />;
  const species = [...new Set([...Object.keys(data.me), ...Object.keys(data.other)])].sort((a, b) => ((data.other[b]?.weight_g || 0) + (data.me[b]?.weight_g || 0)) - ((data.other[a]?.weight_g || 0) + (data.me[a]?.weight_g || 0)));
  let wins = 0, losses = 0;
  for (const s of species) { const a = data.me[s]?.weight_g || 0, b = data.other[s]?.weight_g || 0; if (a > b) wins++; else if (b > a) losses++; }
  return (
    <div>
      <PageHead back="/community" title={tr('PB-jämförelse', 'PB comparison')} sub={`${tr('Du', 'You')} vs @${data.other_user.username}`} />
      <div className="grid g3" style={{ marginBottom: 16, textAlign: 'center' }}>
        <div className="kpi"><div className="stat"><div className="v accent">{wins}</div><div className="l">{tr('Arter där du leder', 'Species you lead')}</div></div></div>
        <div className="kpi"><div className="stat"><div className="v">{species.length - wins - losses}</div><div className="l">{tr('Oavgjort / ingen data', 'Tie / no data')}</div></div></div>
        <div className="kpi"><div className="stat"><div className="v" style={{ color: 'var(--ember)' }}>{losses}</div><div className="l">@{data.other_user.username} {tr('leder', 'leads')}</div></div></div>
      </div>
      <div className="card"><table className="tbl"><thead><tr><th>{tr('Art', 'Species')}</th><th style={{ textAlign: 'right' }}>{tr('Du', 'You')}</th><th></th><th>@{data.other_user.username}</th></tr></thead>
        <tbody>{species.map((s) => { const a = data.me[s], b = data.other[s]; const aw = a?.weight_g || 0, bw = b?.weight_g || 0; return (
          <tr key={s}><td><b>{speciesName(s, L)}</b></td>
            <td style={{ textAlign: 'right', color: aw > bw ? 'var(--accent)' : undefined }}><b>{formatWeight(a?.weight_g)}</b><div className="tiny dim">{formatLength(a?.length_cm)}</div></td>
            <td style={{ width: 120 }}><div style={{ display: 'flex', height: 8, borderRadius: 8, overflow: 'hidden', background: 'var(--surface-3)' }}><i style={{ width: `${(aw / (aw + bw || 1)) * 100}%`, background: 'var(--accent)' }} /><i style={{ flex: 1, background: 'var(--ember)', opacity: bw ? 0.8 : 0 }} /></div></td>
            <td style={{ color: bw > aw ? 'var(--ember)' : undefined }}><b>{formatWeight(b?.weight_g)}</b><div className="tiny dim">{formatLength(b?.length_cm)}</div></td></tr>
        ); })}</tbody></table></div>
    </div>
  );
}
