import Scene from './Scene.jsx';
import FishArt from './FishArt.jsx';

// Shows the first photo/video of a catch, or a cinematic scene with the animated species art.
export default function CatchMedia({ c, animate = false, controls = false, index = 0 }) {
  const m = c?.media?.[index];
  if (m?.type === 'video') return <video src={m.url} controls={controls} muted playsInline loop autoPlay={!controls} />;
  if (m?.url) return <img src={m.url} alt="" loading="lazy" />;
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Scene seed={c?.id || c?.client_id || 7} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <FishArt species={c?.species} animate={animate} style={{ position: 'absolute', left: '8%', right: '8%', bottom: '10%', width: '84%', height: '60%' }} />
    </div>
  );
}
