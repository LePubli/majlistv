'use client';
// Mejliss Kids : pause prière. Un bouton toujours disponible ; l'écran de pause met en pause toute vidéo/audio de la page
// et se ferme avec « Je reviens après ». Ne dépend d'aucune heure de prière : c'est l'enfant ou le parent qui l'ouvre.
import { useEffect, useRef, useState } from 'react';
import { useApp } from './Providers';

export default function KidPrayerPause() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const back = useRef(null);
  // Le bouton « Pause prière » du menu de gauche (ordinateur / TV) ouvre le même écran.
  useEffect(() => { const o = () => setOpen(true); window.addEventListener('kpz-open', o); return () => window.removeEventListener('kpz-open', o); }, []);
  useEffect(() => {
    if (!open) return;
    document.querySelectorAll('video, audio').forEach((m) => { try { m.pause(); } catch { /* lecteur pas prêt */ } });
    back.current?.focus();
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  return (
    <>
      <button type="button" className="kpz-btn" onClick={() => setOpen(true)} aria-label={t('kpzBtn')} title={t('kpzBtn')}><span aria-hidden="true">🕌</span><span className="kpz-lbl">{t('kpzBtn')}</span></button>
      {open && (
        <div className="kpz-over" role="dialog" aria-modal="true" aria-labelledby="kpz-t">
          <div className="kpz-card">
            <p className="kpz-ico" aria-hidden="true">🕌</p>
            <h2 id="kpz-t">{t('kpzTitle')}</h2>
            <p>{t('kpzText')}</p>
            <button type="button" ref={back} className="btn" onClick={() => setOpen(false)}>{t('kpzBack')}</button>
          </div>
        </div>
      )}
    </>
  );
}
