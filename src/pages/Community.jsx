import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { useApp, useLoad } from '../lib/store.jsx';
import { api } from '../lib/api.js';
import { tr, getLang, errText } from '../lib/i18n.js';
import { SPECIES, speciesName } from '../../shared/species.js';
import { formatWeight, formatLength, fmtDate, since } from '../lib/format.js';
import CatchMedia from '../components/Media.jsx';
import { PageHead, Seg, Avatar, DemoBadge, Empty, Modal, Field, Switch, ReportButton } from '../components/ui.jsx';

export default function Community() {
  const [qs, setQs] = useSearchParams();
  const tab = qs.get('tab') || 'feed';
  const setTab = (t) => setQs({ tab: t });
  return (
    <div>
      <PageHead title="Community" sub={tr('Följ andra fiskare, tävla i topplistor och dela dina äventyr.', 'Follow other anglers, compete on leaderboards and share your adventures.')} />
      <div style={{ marginBottom: 16, overflowX: 'auto' }}><Seg value={tab} onChange={setTab} options={[['feed', `📰 ${tr('Flöde', 'Feed')}`], ['leaderboard', `🥇 ${tr('Topplistor', 'Leaderboards')}`], ['challenges', `🎯 ${tr('Utmaningar', 'Challenges')}`], ['groups', `👥 ${tr('Grupper', 'Groups')}`], ['anglers', `🔍 ${tr('Fiskare', 'Anglers')}`]]} /></div>
      {tab === 'feed' && <Feed />}
      {tab === 'leaderboard' && <Leaderboards />}
      {tab === 'challenges' && <Challenges />}
      {tab === 'groups' && <Groups />}
      {tab === 'anglers' && <Anglers />}
    </div>
  );
}

function Feed() {
  const { settings } = useApp();
  const [scope, setScope] = useState('following');
  const [items, setItems] = useState([]);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const load = async (reset) => {
    setLoading(true);
    const before = !reset && items.length ? items.at(-1).caught_at : '';
    const r = await api(`/feed?scope=${scope}&demo=${settings.showDemo ? 1 : 0}${before ? `&before=${encodeURIComponent(before)}` : ''}`, { cacheKey: reset ? `feed:${scope}` : undefined }).catch(() => ({ catches: [] }));
    setItems((x) => (reset ? r.catches : [...x, ...r.catches])); setMore(r.catches.length >= 20); setLoading(false);
  };
  useEffect(() => { load(true); }, [scope, settings.showDemo]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ maxWidth: 620, margin: '0 auto' }}>
      <Seg value={scope} onChange={setScope} options={[['following', tr('Följer', 'Following')], ['local', tr('Lokalt', 'Local')], ['all', tr('Alla', 'Everyone')]]} />
      <div className="col" style={{ gap: 16, marginTop: 16 }}>
        {items.map((c) => <Post key={c.id} c={c} onChange={(nc) => setItems((x) => x.map((y) => (y.id === nc.id ? nc : y)))} />)}
        {!items.length && !loading && <Empty icon="📰" title={tr('Tomt flöde', 'Empty feed')}>{scope === 'local' ? tr('Ange hemregion i profilen för att se lokala fångster.', 'Set a home region in your profile to see local catches.') : tr('Följ fler fiskare för att fylla flödet.', 'Follow more anglers to fill your feed.')}</Empty>}
        {more && items.length > 0 && <button className="btn" disabled={loading} onClick={() => load(false)}>{loading ? '…' : tr('Ladda fler', 'Load more')}</button>}
      </div>
    </div>
  );
}

function Post({ c, onChange }) {
  const nav = useNavigate();
  const L = getLang();
  const { toast } = useApp();
  const [pop, setPop] = useState(false);
  const like = async () => { try { const r = await api(`/catches/${c.id}/like`, { method: 'POST' }); onChange({ ...c, liked: r.liked, likes: r.likes }); if (r.liked) { setPop(true); setTimeout(() => setPop(false), 500); } } catch (e) { toast(errText(e), 'error'); } };
  return (
    <article className="post rise">
      <div className="head">
        <Link to={`/u/${c.owner.id}`}><Avatar user={c.owner} /></Link>
        <div className="grow"><Link to={`/u/${c.owner.id}`}><b>{c.owner.display_name}</b></Link> <DemoBadge show={c.is_demo} /><div className="small muted">{since(c.caught_at)} · {c.location_hidden ? `🔒 ${tr('Dold plats', 'Hidden location')}` : c.location_approx ? `〰️ ${tr('Ungefärlig plats', 'Approximate area')}` : c.water_name}</div></div>
        <ReportButton type="catch" id={c.id} />
      </div>
      <div className="media" onClick={() => nav(`/catch/${c.id}`)} onDoubleClick={like}><CatchMedia c={c} /></div>
      <div style={{ padding: '12px 14px 0' }} className="row between"><b style={{ fontSize: 17 }}>{speciesName(c.species, L)}</b><span className="num accent" style={{ fontSize: 24 }}>{formatWeight(c.weight_g)} <span className="muted" style={{ fontSize: 16 }}>{formatLength(c.length_cm)}</span></span></div>
      {c.notes && <p className="small" style={{ padding: '6px 14px 0' }}>{c.notes}</p>}
      <div className="actions">
        <button className={c.liked ? 'liked' : ''} onClick={like}><span className={pop ? 'heart-pop' : ''}>{c.liked ? '♥' : '♡'}</span> {c.likes}</button>
        <button onClick={() => nav(`/catch/${c.id}`)}>💬 {c.comments}</button>
        <button onClick={async () => { const url = `${location.origin}/catch/${c.id}`; try { if (navigator.share) await navigator.share({ url, title: speciesName(c.species, L) }); else { await navigator.clipboard.writeText(url); toast(tr('Länk kopierad', 'Link copied'), 'success'); } } catch { /* ignore */ } }}>⤴</button>
      </div>
    </article>
  );
}

function Leaderboards() {
  const { settings } = useApp();
  const [qs] = useSearchParams();
  const L = getLang();
  const [f, setF] = useState({ scope: 'friends', species: qs.get('species') || 'gadda', metric: 'heaviest', period: 'year' });
  const q = new URLSearchParams({ ...f, demo: settings.showDemo ? '1' : '0' }).toString();
  const { data, loading } = useLoad(() => api(`/leaderboard?${q}`), [q]);
  const fmt = (v) => (f.metric === 'heaviest' ? formatWeight(v) : f.metric === 'longest' ? formatLength(v) : f.metric === 'species' ? `${v} ${tr('arter', 'species')}` : `${v} st`);
  return (
    <div>
      <div className="card row wrap" style={{ marginBottom: 14 }}>
        <Seg value={f.scope} onChange={(scope) => setF({ ...f, scope })} options={[['friends', `👥 ${tr('Vänner', 'Friends')}`], ['all', `🌍 ${tr('Alla', 'Everyone')}`]]} />
        <select className="input" style={{ width: 'auto' }} value={f.species} onChange={(e) => setF({ ...f, species: e.target.value })} aria-label={tr('Art', 'Species')}><option value="all">{tr('Alla arter', 'All species')}</option>{SPECIES.map((s) => <option key={s.id} value={s.id}>{speciesName(s.id, L)}</option>)}</select>
        <select className="input" style={{ width: 'auto' }} value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })} aria-label={tr('Mått', 'Metric')}><option value="heaviest">{tr('Tyngsta', 'Heaviest')}</option><option value="longest">{tr('Längsta', 'Longest')}</option><option value="count">{tr('Flest fångster', 'Most catches')}</option><option value="species">{tr('Flest arter', 'Most species')}</option></select>
        <Seg value={f.period} onChange={(period) => setF({ ...f, period })} options={[['month', tr('30 dagar', '30 days')], ['year', tr('I år', 'This year')], ['all', tr('All tid', 'All time')]]} />
      </div>
      <div className="card">
        {loading && <div className="skeleton" style={{ height: 200 }} />}
        {(data?.rows || []).map((r) => (
          <Link key={r.user.id} to={r.catch_id ? `/catch/${r.catch_id}` : `/u/${r.user.id}`} className={`leader ${r.rank <= 3 ? `p${r.rank}` : ''} ${r.is_me ? 'me' : ''}`}>
            <div className="pos">{r.rank}</div><Avatar user={r.user} size="sm" /><div className="grow"><b>{r.user.display_name}</b> <DemoBadge show={r.user.is_demo} /><div className="small muted">@{r.user.username}</div></div>
            <div className="num" style={{ fontSize: 22 }}>{fmt(r.value)}</div>
          </Link>
        ))}
        {!loading && !data?.rows?.length && <Empty icon="🥇" title={tr('Ingen data för urvalet', 'No data for this selection')} />}
        <p className="tiny dim" style={{ marginTop: 10 }}>{tr('Endast fångster du har behörighet att se räknas. Fiskare kan dölja sina PB i sekretessinställningarna.', 'Only catches you are allowed to see are counted. Anglers can hide their PBs in privacy settings.')}</p>
      </div>
    </div>
  );
}

function Challenges() {
  const { data } = useLoad(() => api('/challenges'), []);
  const L = getLang();
  const fmt = (ch, v) => (ch.metric === 'longest' ? formatLength(v) : ch.metric === 'heaviest' ? formatWeight(v) : ch.metric === 'species' ? `${v} ${tr('arter', 'species')}` : `${v} st`);
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
      {(data?.challenges || []).map((ch) => {
        const cur = ch.month === new Date().toISOString().slice(0, 7);
        return (
          <div key={ch.id} className="card">
            <div className="row between"><span className="badge lime">{new Date(`${ch.month}-01`).toLocaleDateString(L === 'en' ? 'en-GB' : 'sv-SE', { month: 'long', year: 'numeric' })}</span><div className="row" style={{ gap: 6 }}>{cur ? <span className="badge" style={{ background: '#ff4a4a', color: '#fff' }}>● {tr('Pågår', 'Live')}</span> : <span className="badge">{tr('Kommande', 'Upcoming')}</span>}<DemoBadge show={ch.is_demo} /></div></div>
            <h2 style={{ margin: '12px 0 4px' }}>{L === 'en' ? ch.title_en : ch.title_sv}</h2>
            <p className="muted small">{L === 'en' ? ch.desc_en : ch.desc_sv}</p>
            {ch.my && <div className="banner info" style={{ margin: '12px 0' }}>{tr('Din placering', 'Your position')}: #{ch.standings.findIndex((s) => s.user_id === ch.my.user_id) + 1} · {fmt(ch, ch.my.value)}</div>}
            <div style={{ marginTop: 10 }}>{ch.standings.slice(0, 8).map((s, i) => <div key={s.user_id} className={`leader ${i < 3 ? `p${i + 1}` : ''}`}><div className="pos">{i + 1}</div><Link to={`/u/${s.user_id}`} className="grow"><b>{s.username}</b></Link><b className="num">{fmt(ch, s.value)}</b></div>)}</div>
            {!ch.standings.length && <p className="small muted" style={{ marginTop: 10 }}>{tr('Inga publika fångster ännu – bli först!', 'No public catches yet – be the first!')}</p>}
            <p className="tiny dim" style={{ marginTop: 8 }}>{tr('Räknas automatiskt från publika fångster under månaden.', 'Counted automatically from public catches during the month.')}</p>
          </div>
        );
      })}
    </div>
  );
}

function Groups() {
  const { data, reload } = useLoad(() => api('/groups'), []);
  const { toast } = useApp();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [g, setG] = useState({ name: '', description: '', region: '', kind: 'group', private: true });
  const create = async () => { try { const r = await api('/groups', { method: 'POST', body: g }); nav(`/groups/${r.group.id}`); } catch (e) { toast(errText(e), 'error'); } };
  const join = async (x) => { try { await api(`/groups/${x.id}/join`, { method: 'POST' }); reload(); toast(tr('Du är med i gruppen', 'You joined the group'), 'success'); } catch (e) { toast(errText(e), 'error'); } };
  const byCode = async () => { const code = prompt(tr('Inbjudningskod', 'Invitation code')); if (!code) return; try { const r = await api(`/groups/invite/${encodeURIComponent(code.trim())}`); nav(`/groups/${r.id}`); } catch (e) { toast(errText(e), 'error'); } };
  const list = data?.groups || [];
  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}><button className="btn primary" onClick={() => setOpen(true)}>＋ {tr('Skapa grupp', 'Create group')}</button><button className="btn" onClick={byCode}>🔑 {tr('Gå med via kod', 'Join with code')}</button></div>
      {[['local', `📍 ${tr('Lokala fiskecommunities', 'Local fishing communities')}`], ['group', `👥 ${tr('Grupper', 'Groups')}`]].map(([k, label]) => (
        <div key={k} className="section"><h3 style={{ marginBottom: 10 }}>{label}</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {list.filter((x) => x.kind === k).map((x) => (
              <div key={x.id} className="card hover" onClick={() => (x.joined || !x.private ? nav(`/groups/${x.id}`) : null)}>
                <div className="row between"><b>{x.name}</b><div className="row" style={{ gap: 4 }}>{x.private && <span className="badge">🔒</span>}<DemoBadge show={x.is_demo} /></div></div>
                <p className="small muted" style={{ margin: '6px 0 10px' }}>{x.description}</p>
                <div className="row between"><span className="small dim">👥 {x.members}{x.region ? ` · ${x.region}` : ''}</span>{x.joined ? <span className="badge lime">✓ {tr('Medlem', 'Member')}</span> : !x.private && <button className="btn sm" onClick={(e) => { e.stopPropagation(); join(x); }}>{tr('Gå med', 'Join')}</button>}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <Modal open={open} onClose={() => setOpen(false)} title={tr('Ny grupp', 'New group')} footer={<button className="btn primary" disabled={!g.name} onClick={create}>{tr('Skapa', 'Create')}</button>}>
        <div className="col" style={{ gap: 12 }}>
          <Field label={tr('Namn', 'Name')}><input className="input" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} /></Field>
          <Field label={tr('Beskrivning', 'Description')}><textarea className="input" value={g.description} onChange={(e) => setG({ ...g, description: e.target.value })} /></Field>
          <Field label={tr('Region', 'Region')}><input className="input" value={g.region} onChange={(e) => setG({ ...g, region: e.target.value })} /></Field>
          <Field label={tr('Typ', 'Type')}><Seg value={g.kind} onChange={(kind) => setG({ ...g, kind })} options={[['group', tr('Fiskegrupp', 'Fishing group')], ['local', tr('Lokal community', 'Local community')]]} /></Field>
          <Switch label={tr('Privat grupp (endast via inbjudan)', 'Private group (invite only)')} checked={g.private} onChange={(v) => setG({ ...g, private: v })} />
        </div>
      </Modal>
    </div>
  );
}

function Anglers() {
  const [q, setQ] = useState('');
  const { data, reload } = useLoad(() => api(`/users?q=${encodeURIComponent(q)}`), [q]);
  const { user, toast } = useApp();
  const follow = async (u) => { try { await api(`/users/${u.id}/follow`, { method: 'POST' }); reload(); } catch (e) { toast(errText(e), 'error'); } };
  return (
    <div>
      <input className="input" style={{ maxWidth: 380, marginBottom: 14 }} placeholder={tr('Sök namn, användarnamn eller region…', 'Search name, username or region…')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
        {(data?.users || []).filter((u) => u.id !== user.id).map((u) => (
          <div key={u.id} className="card row">
            <Link to={`/u/${u.id}`}><Avatar user={u} /></Link>
            <Link to={`/u/${u.id}`} className="grow"><b>{u.display_name}</b> <DemoBadge show={u.is_demo} /><div className="small muted">@{u.username}{u.home_region ? ` · ${u.home_region}` : ''}</div></Link>
            <div className="col" style={{ gap: 6 }}>
              <button className={`btn sm ${u.relation === 'follower' ? '' : 'primary'}`} onClick={() => follow(u)}>{u.relation === 'follower' ? tr('Följer', 'Following') : tr('Följ', 'Follow')}</button>
              {!u.restricted && <Link className="btn sm ghost" to={`/compare/${u.id}`}>⚖️</Link>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GroupDetail() {
  const { id } = useParams();
  const { user, toast } = useApp();
  const nav = useNavigate();
  const L = getLang();
  const { data, error, reload } = useLoad(() => api(`/groups/${id}`), [id]);
  const [body, setBody] = useState('');
  if (error) return <Empty icon="🔒" title={errText(error)} />;
  if (!data) return <div className="skeleton" style={{ height: 300 }} />;
  const g = data.group;
  const post = async (e) => { e.preventDefault(); try { await api(`/groups/${g.id}/posts`, { method: 'POST', body: { body } }); setBody(''); reload(); } catch (err) { toast(errText(err), 'error'); } };
  const invite = `${location.origin}/groups/join/${g.invite_code}`;
  return (
    <div>
      <PageHead back="/community?tab=groups" title={g.name} sub={<>{g.description} {g.is_demo && <DemoBadge />}</>}>
        {g.joined ? <button className="btn ghost" onClick={async () => { await api(`/groups/${g.id}/leave`, { method: 'POST' }); nav('/community?tab=groups'); }}>{tr('Lämna', 'Leave')}</button>
          : <button className="btn primary" onClick={async () => { try { await api(`/groups/${g.id}/join`, { method: 'POST' }); reload(); } catch (e) { toast(errText(e), 'error'); } }}>{tr('Gå med', 'Join')}</button>}
      </PageHead>
      {g.invite_code && <div className="banner info" style={{ marginBottom: 14 }}>🔗 {tr('Bjud in', 'Invite')}: <code style={{ userSelect: 'all' }}>{invite}</code><button className="btn sm" onClick={() => { navigator.clipboard?.writeText(invite); toast(tr('Kopierad', 'Copied'), 'success'); }}>{tr('Kopiera', 'Copy')}</button></div>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
        <div className="card">
          <h3 style={{ marginBottom: 12 }}>💬 {tr('Inlägg', 'Posts')}</h3>
          {g.joined && <form className="row" style={{ marginBottom: 14 }} onSubmit={post}><input className="input" placeholder={tr('Dela en fiskerapport…', 'Share a fishing report…')} value={body} onChange={(e) => setBody(e.target.value)} /><button className="btn primary" disabled={!body.trim()}>{tr('Posta', 'Post')}</button></form>}
          <div className="col" style={{ gap: 12 }}>{data.posts.map((p) => <div key={p.id} className="row top"><Avatar user={p} size="sm" /><div className="grow"><div className="small"><b>{p.display_name}</b> <span className="dim">{since(p.created_at)}</span></div><p>{p.body}</p></div>{p.user_id !== user.id && <ReportButton type="group_post" id={p.id} />}</div>)}</div>
          {!data.posts.length && <p className="small muted">{tr('Inga inlägg ännu.', 'No posts yet.')}</p>}
        </div>
        <div className="col" style={{ gap: 14 }}>
          <div className="card"><h3 style={{ marginBottom: 10 }}>🥇 {tr('Grupptopplista', 'Group leaderboard')} {new Date().getFullYear()}</h3>
            {data.board.map((b, i) => <div key={b.user_id} className={`leader ${i < 3 && b.best_weight ? `p${i + 1}` : ''} ${b.user_id === user.id ? 'me' : ''}`}><div className="pos">{i + 1}</div><div className="grow"><b>{b.username}</b><div className="small muted">{b.count} {tr('fångster', 'catches')}{b.best_species ? ` · ${speciesName(b.best_species, L)}` : ''}</div></div><b className="num">{formatWeight(b.best_weight)}</b></div>)}</div>
          <div className="card"><h3 style={{ marginBottom: 10 }}>👥 {tr('Medlemmar', 'Members')} ({data.members.length})</h3>
            <div className="col" style={{ gap: 8 }}>{data.members.map((m) => <Link key={m.id} to={`/u/${m.id}`} className="row"><Avatar user={m} size="sm" /><span className="grow">{m.display_name}</span>{m.role === 'owner' && <span className="badge lime">{tr('Ägare', 'Owner')}</span>}</Link>)}</div></div>
        </div>
      </div>
    </div>
  );
}

export function GroupJoin() {
  const { code } = useParams();
  const nav = useNavigate();
  const { toast } = useApp();
  useEffect(() => { api(`/groups/invite/${encodeURIComponent(code)}`).then((r) => nav(`/groups/${r.id}`, { replace: true })).catch((e) => { toast(errText(e), 'error'); nav('/community?tab=groups'); }); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="skeleton" style={{ height: 200 }} />;
}
