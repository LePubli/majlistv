'use client';
// Mejliss Kids, nouveau design (validé par Epok le 01/12) : menu de l'espace enfant avec icônes.
// Téléphone : barre fixe en bas de l'écran (4 à 5 boutons d'au moins 48 px). Ordinateur et TV : colonne à gauche.
// Les icônes sont des traits SVG (pas d'emoji) ; le texte reste présent sous chaque icône.
import Link from 'next/link';

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  garden: 'M12 21v-9M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z',
  watch: 'M12 21a9 9 0 100-18 9 9 0 000 18zM10 8l6 4-6 4z',
  learn: 'M3 5h7a2 2 0 012 2v13a2 2 0 00-2-2H3zM21 5h-7a2 2 0 00-2 2v13a2 2 0 012-2h7z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  check: 'M5 12l5 5 9-10',
  lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z',
  back: 'M15 5l-7 7 7 7',
  drop: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  act: 'M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7',
};

export function KidIcon({ name, size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] || PATHS.home} />
    </svg>
  );
}

/** items : [clé, libellé, adresse] ; tab : clé active. */
export default function KidTabs({ items, tab, label, note }) {
  return (
    <aside className="kd-side">
      <nav aria-label={label} className="kd-tabbar">
        {items.map(([k, text, href]) => (
          <Link key={k} href={href} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined}>
            <span className="kd-tab-ico"><KidIcon name={k} /></span>
            <span className="kd-tab-txt">{text}</span>
          </Link>
        ))}
      </nav>
      {note ? <p className="kd-side-note">{note}</p> : null}
    </aside>
  );
}
