'use client';
// Mejliss Kids, nouvelle base (validée le 02/12) : cadre plein écran « jardin » (fond + voile bleu nuit), barre du haut
// (profil, étoiles, Changer de profil, Quitter), accueil en grandes cartes et pages de rubrique en grandes cartes.
// Même format sur le site, le téléphone et la télévision. Texte blanc sur le voile, cartes arrondies, accents or.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { KidIcon } from './KidTabs';
import { StarChip, useKidStars } from './KidTop';
import { bgSrc, gardenMessage } from '../lib/garden';
import { zoneNav, zoneHomeCards, zoneCards, exitHref } from '../lib/kidZones';

/** Style d'images (enfantin ou réaliste) et état du jardin, depuis le serveur selon l'âge. */
export function useKidGarden() {
  const { call, kid } = useApp();
  const [g, setG] = useState(null);
  useEffect(() => { if (kid) call('/kids/garden').then((r) => setG(r.ok ? r.data : null)); }, [call, kid]);
  return { g, style: g?.style === 'realiste' ? 'realiste' : 'enfantin' };
}

const imgOf = (art, style) => (art === 'jardin' ? bgSrc(style, false) : `/kids/img/${style}/entree-${art}.webp`);

/** Une grande carte : image, titre, sous-titre. util = carte « outil » (Changer de profil, Quitter) sans image. */
export function KidZCard({ href, title, sub, art, style, util = null, first = false }) {
  if (util) return (
    <Link href={href} className={`kz-card kz-util kz-${util.tone}`}>
      <span className="kz-util-ico"><KidIcon name={util.icon} size={44} /></span>
      <span className="kz-txt"><b>{title}</b><small>{sub}</small></span>
    </Link>
  );
  return (
    <Link href={href} className="kz-card" data-first={first ? '1' : undefined}>
      <img src={imgOf(art, style)} alt="" loading="lazy" decoding="async" />
      <span className="kz-txt"><b>{title}</b><small>{sub}</small></span>
    </Link>
  );
}

/** Cadre : fond du jardin, voile, barre du haut. nav = rubrique active (pastilles) ou null (accueil). */
export function KidZFrame({ active = 'home', style, learning, children, className = '' }) {
  const { t, kid, feat } = useApp();
  const stars = useKidStars();
  return (
    <div className={`kz-page ${className}`}>
      <img className="kz-bg" src={bgSrc(style, false)} alt="" />
      <span className="kz-veil" aria-hidden="true" />
      <div className="kz-wrap">
        <header className="kz-top">
          <b className="kz-brand">MEJLISS KIDS</b>
          <span className="kz-me" aria-label={kid?.name}><i>{(kid?.name || '?').slice(0, 1).toUpperCase()}</i><span>{kid?.name}</span></span>
          <StarChip n={stars} />
          <button type="button" className="kz-pill kz-moon" aria-label={t('kpzBtn')} title={t('kpzBtn')} onClick={() => window.dispatchEvent(new Event('kpz-open'))}><KidIcon name="moon" size={22} /></button>
          {active !== 'home' && <span className="kz-tools">
            <Link href={exitHref('profile')} className="kz-pill"><KidIcon name="swap" size={22} /><span>{t('kzSwap')}</span></Link>
            <Link href={exitHref('site')} className="kz-pill kz-gold"><KidIcon name="lock" size={22} /><span>{t('kzQuit')}</span></Link>
          </span>}
        </header>
        {active !== 'home' && (
          <nav className="kz-nav" aria-label={t('kdMenu')}>
            {zoneNav(learning, feat).map(([k, label, href, icon]) => (
              <Link key={k} href={href} className={k === active ? 'on' : ''} aria-current={k === active ? 'page' : undefined}><KidIcon name={icon} size={22} /><span>{t(label)}</span></Link>
            ))}
          </nav>
        )}
        {children}
      </div>
    </div>
  );
}

/** Barre du bas (téléphone) : les rubriques, 5 boutons d'au moins 48 px. */
export function KidZBar({ active, learning }) {
  const { t, feat } = useApp();
  return (
    <nav className="kz-bar" aria-label={t('kdMenu')}>
      {zoneNav(learning, feat).map(([k, label, href, icon]) => (
        <Link key={k} href={href} className={k === active ? 'on' : ''} aria-current={k === active ? 'page' : undefined}><KidIcon name={icon} size={24} /><span>{t(label)}</span></Link>
      ))}
    </nav>
  );
}

/** Accueil : « Salam … », bouton Arroser, puis les cartes de rubrique + Changer de profil + Quitter. */
export function KidZHome({ learning }) {
  const { t, kid, feat } = useApp();
  const { g, style } = useKidGarden();
  const msg = g ? gardenMessage(g) : null;
  return (
    <KidZFrame active="home" style={style} learning={learning} className="kz-home">
      <section className="kz-hero" aria-labelledby="kz-hello">
        <h1 id="kz-hello">{t('kdHello').replace('{name}', kid.name)}</h1>
        {msg && <p role="status">{t(msg)}</p>}
        <p className="kz-cta"><Link href="/kids?tab=garden" className="kz-water"><KidIcon name="drop" size={26} /> {t('kdHeroCta')}</Link></p>
      </section>
      <ul className="kz-cards kz-row">
        {zoneHomeCards(learning, feat).map(([k, title, sub, href, art], i) => (
          <li key={k}><KidZCard href={href} title={t(title)} sub={t(sub)} art={art} style={style} first={i === 0} /></li>
        ))}
        <li className="kz-small"><KidZCard href={exitHref('profile')} title={t('kzSwap')} sub={t('kzSwapSub')} util={{ icon: 'swap', tone: 'n' }} /></li>
        <li className="kz-small"><KidZCard href={exitHref('site')} title={t('kzQuit')} sub={t('kzQuitSub')} util={{ icon: 'lock', tone: 'g' }} /></li>
      </ul>
      <KidZBar active="home" learning={learning} />
    </KidZFrame>
  );
}

const SUB = { watch: 'kzWatchSub', learn: 'kzLearnSub', act: 'kzActSub' };
const TITLE = { watch: 'kdMWatch', learn: 'kdMLearn', act: 'kdMAct' };

/** Page de rubrique : titre, phrase, grille de cartes ; ou, avec une vue (?v=…), le contenu dans un panneau crème avec retour. */
export function KidZSection({ section, learning, view = null, children }) {
  const { t, feat } = useApp();
  const { style } = useKidGarden();
  const cards = zoneCards(section, learning, feat);
  return (
    <KidZFrame active={section} style={style} learning={learning} className="kz-sec">
      <div className="kz-head"><h1>{t(TITLE[section])}</h1><p>{t(SUB[section])}</p></div>
      {view ? (
        <div className="kz-panel">
          <Link href={`/kids?tab=${section}`} className="kz-backlink"><KidIcon name="back" size={20} /> {t(TITLE[section])}</Link>
          {children}
        </div>
      ) : (
        <ul className={`kz-cards kz-grid kz-n${cards.length}`}>
          {cards.map(([k, title, sub, href, art], i) => (
            <li key={k}><KidZCard href={href} title={t(title)} sub={t(sub)} art={art} style={style} first={i === 0} /></li>
          ))}
        </ul>
      )}
      <KidZBar active={section} learning={learning} />
    </KidZFrame>
  );
}
