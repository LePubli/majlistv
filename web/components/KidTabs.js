'use client';
// Mejliss Kids, nouveau design (validé par Epok le 01/12) : menu de l'espace enfant avec icônes.
// Téléphone : barre fixe en bas de l'écran (4 à 5 boutons d'au moins 48 px). Ordinateur et TV : colonne à gauche.
// Les icônes sont des traits SVG (pas d'emoji) ; le texte reste présent sous chaque icône.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from './Providers';
import { kidRail, railActive } from '../lib/kidHome';
import { exitHref } from '../lib/kidZones';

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
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z',
  act: 'M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7',
  swap: 'M7 7h12l-3-3M17 17H5l3 3',
};

export function KidIcon({ name, size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] || PATHS.home} />
    </svg>
  );
}

/** items : [clé, libellé, adresse] (barre du bas, téléphone) ; tab / view : onglet et vue de /kids.
 *  Sur ordinateur et TV, la colonne de gauche (rubriques) remplace la barre : maquettes validées le 01/12. */
export default function KidTabs({ items, tab, view = 'mine', label, note }) {
  const { t, call, kid, feat } = useApp();
  const [stars, setStars] = useState(null);
  useEffect(() => { if (kid) call('/kids/summary').then((r) => r.ok && setStars(r.data.stars ?? 0)); }, [call, kid]);
  const pathname = usePathname();
  const learning = items.some(([k]) => k === 'learn');
  const active = railActive(pathname, tab, view);
  const bottom = tab === 'garden' ? 'act' : tab;
  return (
    <aside className="kd-side">
      <nav aria-label={label} className="kd-tabbar">
        {items.map(([k, text, href]) => (
          <Link key={k} href={href} className={bottom === k ? 'on' : ''} aria-current={bottom === k ? 'page' : undefined}>
            <span className="kd-tab-ico"><KidIcon name={k} /></span>
            <span className="kd-tab-txt">{text}</span>
          </Link>
        ))}
      </nav>
      <div className="k9-top">
        <p className="kr-brand">MEJLISS KIDS</p>
        <nav aria-label={label} className="k9-links">
          {kidRail(learning, feat).map((s) => {
            const open = s.href ? active === s.key : s.items.some(([k]) => k === active);
            return <Link key={s.key} href={s.href || s.items[0][2]} className={open ? 'on' : ''} aria-current={open ? 'page' : undefined}>{t(s.label)}</Link>;
          })}
        </nav>
        <span className="kt-stars" aria-label={t('kdStarsTotal').replace('{n}', stars ?? 0)}><KidIcon name="star" size={18} /><b>{stars ?? 0}</b></span>
        {kid && <Link href={exitHref('site')} className="k9-me" title={t('kdLeave')} aria-label={t('kdLeave')}>{(kid.name || '?').slice(0, 1).toUpperCase()}</Link>}
      </div>
      <div className="kr-rail">
        <p className="kr-brand">MEJLISS KIDS</p>
        {kid && <Link href={exitHref('site')} className="kr-me" title={t('kdLeave')}><b>{(kid.name || '?').slice(0, 1).toUpperCase()}</b><span><strong>{kid.name}</strong><small>{String(kid.band || '').replace('-', '–')} {t('krYears')}</small></span></Link>}
        <nav aria-label={label} className="kr-nav">
          {kidRail(learning, feat).map((s) => {
            const open = s.href ? active === s.key : s.items.some(([k]) => k === active);
            return (
              <div key={s.key} className="kr-sec">
                <Link href={s.href || s.items[0][2]} className={`kr-top${open ? ' on' : ''}`} aria-current={s.href && open ? 'page' : undefined}><KidIcon name={s.icon} size={22} /><span>{t(s.label)}</span></Link>
                {open && s.items.length > 0 && (
                  <ul>{s.items.map(([k, text, href]) => (
                    <li key={k}><Link href={href} className={active === k ? 'on' : ''} aria-current={active === k ? 'page' : undefined}>{t(text)}</Link></li>
                  ))}</ul>
                )}
              </div>
            );
          })}
        </nav>
        <div className="kr-foot">
          <button type="button" className="kr-pause" onClick={() => window.dispatchEvent(new Event('kpz-open'))}><KidIcon name="moon" size={20} /><span>{t('kpzBtn')}</span></button>
          <Link href={exitHref('profile')} className="kr-quit"><KidIcon name="swap" size={20} /><span>{t('kzSwap')}</span></Link>
          <Link href={exitHref('site')} className="kr-quit"><KidIcon name="lock" size={20} /><span>{t('krQuit')}</span></Link>
        </div>
      </div>
      {note ? <p className="kd-side-note">{note}</p> : null}
    </aside>
  );
}
