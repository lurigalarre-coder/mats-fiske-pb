import { useNavigate } from 'react-router-dom';
import CatchMedia from './Media.jsx';
import { DemoBadge } from './ui.jsx';
import { speciesName } from '../../shared/species.js';
import { getLang, tr } from '../lib/i18n.js';
import { fmtDate, formatWeight, formatLength } from '../lib/format.js';

export function CatchTile({ c, pb }) {
  const nav = useNavigate();
  const L = getLang();
  return (
    <div className="tile" onClick={() => c.pending ? null : nav(`/catch/${c.id}`)}>
      <div className="media">
        <CatchMedia c={c} />
        <div className="tags">
          {pb && <span className="badge pb">PB</span>}
          {c.pending && <span className="badge warn">⏳ {tr('Väntar på synk', 'Pending sync')}</span>}
          {c.released ? <span className="badge ice">C&R</span> : null}
          <span style={{ flex: 1 }} />
          <DemoBadge show={c.is_demo} />
        </div>
      </div>
      <div className="body">
        <div className="row between"><b>{speciesName(c.species, L)}</b><span className="num accent" style={{ fontSize: 20 }}>{c.weight_g ? formatWeight(c.weight_g) : formatLength(c.length_cm)}</span></div>
        <div className="small muted row between"><span>{fmtDate(c.caught_at)}</span><span>{c.weight_g && c.length_cm ? formatLength(c.length_cm) : ''}</span></div>
      </div>
    </div>
  );
}

export function CatchRow({ c, right, onClick }) {
  const nav = useNavigate();
  const L = getLang();
  return (
    <div className="list-item" onClick={onClick || (() => !c.pending && nav(`/catch/${c.id}`))}>
      <div className="thumb"><CatchMedia c={c} /></div>
      <div className="grow">
        <div className="row" style={{ gap: 6 }}><b>{speciesName(c.species, L)}</b>{c.pending && <span className="badge warn">⏳</span>}<DemoBadge show={c.is_demo} /></div>
        <div className="small muted ellipsis">{fmtDate(c.caught_at)}{c.water_name ? ` · ${c.water_name}` : ''}{c.lure_model ? ` · ${c.lure_model}` : ''}</div>
      </div>
      {right ?? <div style={{ textAlign: 'right' }}><div className="num" style={{ fontSize: 20 }}>{formatWeight(c.weight_g)}</div><div className="small muted">{formatLength(c.length_cm)}</div></div>}
    </div>
  );
}
