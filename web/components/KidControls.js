'use client';
// Espace enfant, vidéo YouTube ou Vimeo : la barre de la plateforme est retirée quand elle le permet (son bouton « sous-titres »
// affichait des textes jamais relus). Voici la nôtre : lecture / pause, avancement, plein écran.
// Avant la lecture, seul le centre de la vidéo reste touchable (le premier toucher va au lecteur : les téléphones exigent un geste
// direct) ; deux bandes transparentes couvrent le haut (titre, chaîne, partage) et le bas (logo, « Regarder sur YouTube »).
// Ensuite, un voile transparent transforme chaque toucher en pause / reprise et empêche de suivre les liens vers la plateforme.
import { useEffect, useState } from 'react';

const clock = (s) => { const v = Math.max(0, Math.floor(Number(s) || 0)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

export default function KidControls({ adapter, box, t }) {
  const [st, setSt] = useState({ started: false, paused: true, time: 0, duration: 0 });
  const [canFull, setCanFull] = useState(false);
  useEffect(() => {
    const read = (e) => setSt((s) => ({ started: s.started || e?.type === 'play', paused: adapter.paused, time: adapter.currentTime, duration: adapter.duration || 0 }));
    const events = ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata'];
    events.forEach((n) => adapter.addEventListener(n, read));
    return () => events.forEach((n) => adapter.removeEventListener(n, read));
  }, [adapter]);
  // iPhone : le plein écran d'un bloc n'existe pas, le bouton n'est pas proposé.
  useEffect(() => { setCanFull(Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled)); }, []);
  const toggle = () => (adapter.paused ? adapter.play() : adapter.pause());
  const full = () => {
    const el = box.current;
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    else (el?.requestFullscreen || el?.webkitRequestFullscreen)?.call(el);
  };
  const label = st.paused ? t('kdcPlay') : t('kdcPause');
  return (
    <>
      {st.started
        ? <button type="button" className={`kdc-veil${st.paused ? ' paused' : ''}`} onClick={toggle} aria-label={label} tabIndex={-1}>{st.paused ? <span aria-hidden="true">▶</span> : null}</button>
        : <><div className="kdc-shield kdc-top" aria-hidden="true" /><div className="kdc-shield kdc-bottom" aria-hidden="true" /></>}
      <div className="kdc-bar" role="group" aria-label={t('kdcBar')} dir="ltr">
        <button type="button" onClick={toggle} aria-label={label} disabled={!st.started}><span aria-hidden="true">{st.paused ? '▶' : '❚❚'}</span></button>
        <input type="range" min="0" max={Math.max(1, Math.floor(st.duration))} step="1" value={Math.min(Math.floor(st.time), Math.max(1, Math.floor(st.duration)))}
          disabled={!st.started} aria-label={t('kdcSeek')} aria-valuetext={`${clock(st.time)} / ${clock(st.duration)}`}
          onChange={(e) => { const v = Number(e.target.value); adapter.currentTime = v; setSt((s) => ({ ...s, time: v })); }} />
        <span className="kdc-time">{clock(st.time)} / {clock(st.duration)}</span>
        {canFull && <button type="button" onClick={full} aria-label={t('kdcFull')}><span aria-hidden="true">⛶</span></button>}
      </div>
    </>
  );
}
