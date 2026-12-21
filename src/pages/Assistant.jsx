import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../lib/store.jsx';
import { tr } from '../lib/i18n.js';
import { generateInsights } from '../lib/insights.js';
import { forecast, currentPosition } from '../lib/weather.js';
import { useMyCatches } from './PB.jsx';
import { PageHead, Seg, Switch } from '../components/ui.jsx';

export default function Assistant() {
  const catches = useMyCatches();
  const { mine, settings, setSettings } = useApp();
  const [fc, setFc] = useState(null);
  const [kind, setKind] = useState('all');
  const enabled = settings.assistant !== false;
  useEffect(() => { if (enabled) currentPosition().catch(() => ({ lat: 59.61, lng: 16.55 })).then((p) => forecast(p.lat, p.lng)).then(setFc).catch(() => {}); }, [enabled]);
  const insights = useMemo(() => (enabled ? generateInsights(catches, mine.sessions, { forecast: fc }) : []), [catches, mine.sessions, fc, enabled]);
  const shown = insights.filter((i) => kind === 'all' || i.kind === kind || i.kind === 'info');
  return (
    <div>
      <PageHead title={tr('Fiskeassistent', 'Fishing assistant')} sub={tr('Analyserar din egen fångsthistorik och hittar mönster. Allt beräknas lokalt på din enhet.', 'Analyses your own catch history and finds patterns. Everything is computed locally on your device.')} />
      <div className="card" style={{ marginBottom: 14 }}>
        <Switch label={tr('Aktivera fiskeassistenten', 'Enable the fishing assistant')} hint={tr('Valfri funktion. Inga data skickas till externa AI-tjänster.', 'Optional feature. No data is sent to external AI services.')} checked={enabled} onChange={(v) => setSettings({ assistant: v })} />
      </div>
      {enabled && (
        <>
          <div className="row wrap between" style={{ marginBottom: 14 }}>
            <Seg value={kind} onChange={setKind} options={[['all', tr('Allt', 'All')], ['observation', `📊 ${tr('Historiska observationer', 'Historical observations')}`], ['prediction', `🔮 ${tr('Prognoser', 'Predictions')}`]]} />
          </div>
          <div className="banner offline" style={{ marginBottom: 14 }}>⚠️ {tr('Observationer beskriver vad som har hänt i din historik. Prognoser är osäkra uppskattningar – fiskelycka kan aldrig garanteras.', 'Observations describe what has happened in your history. Predictions are uncertain estimates – fishing success can never be guaranteed.')}</div>
          <div className="col" style={{ gap: 10 }}>
            {shown.map((i, n) => (
              <div key={n} className={`insight ${i.kind} rise rise-${(n % 5) + 1}`}>
                <div className="ic">{i.icon}</div>
                <div className="grow"><div className="tiny upper" style={{ color: i.kind === 'prediction' ? 'var(--ice)' : 'var(--accent)', marginBottom: 3 }}>{i.kind === 'prediction' ? tr('Prognos · osäker', 'Prediction · uncertain') : i.kind === 'observation' ? tr('Historisk observation', 'Historical observation') : tr('Info', 'Info')}</div><p>{i.text}</p></div>
              </div>
            ))}
          </div>
          <p className="tiny dim" style={{ marginTop: 14 }}>{tr(`Baserat på ${catches.length} fångster och ${mine.sessions.length} fisketurer.`, `Based on ${catches.length} catches and ${mine.sessions.length} trips.`)}</p>
        </>
      )}
    </div>
  );
}
