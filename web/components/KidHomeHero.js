'use client';
// Mejliss Kids, nouveau design : l'accueil de l'enfant. Le jardin en grand, un mot doux, un gros bouton,
// puis trois idées pour aujourd'hui. Le style d'image (enfantin ou réaliste) vient du serveur selon l'âge.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { bgSrc, gardenMessage } from '../lib/garden';
import { todayItems } from '../lib/kidHome';
import { StarChip, useKidStars } from './KidTop';
import { KidIcon } from './KidTabs';

export default function KidHomeHero() {
  const { t, call, kid, feat } = useApp();
  const [g, setG] = useState(null);
  const stars = useKidStars();
  useEffect(() => { if (kid) call('/kids/garden').then((r) => setG(r.ok ? r.data : null)); }, [call, kid]);
  if (!kid) return null;
  const style = g?.style === 'realiste' ? 'realiste' : 'enfantin';
  const msg = g ? gardenMessage(g) : null;
  return (
    <>
      <section className="kh-hero" aria-labelledby="kh-hello">
        <picture>
          <source media="(max-width: 700px)" srcSet={bgSrc(style, true)} />
          <img className="kh-bg" src={bgSrc(style, false)} alt="" />
        </picture>
        <span className="kh-fade" aria-hidden="true" />
        <div className="kh-top">
          <Link href="/kids/sortie" className="kh-me" aria-label={t('kdLeave')} title={t('kdLeave')}>{(kid.name || '?').slice(0, 1).toUpperCase()}</Link>
          <StarChip n={stars} />
        </div>
        <div className="kh-text">
          <h1 id="kh-hello">{t('kdHello').replace('{name}', kid.name)}</h1>
          {msg && <p role="status"><KidIcon name="drop" size={16} /> {t(msg)}</p>}
        </div>
      </section>
      <p className="kh-cta"><Link href="/kids?tab=garden" className="btn">{t('kdHeroCta')}</Link></p>
      <section aria-labelledby="kh-today" className="kh-today">
        <h2 id="kh-today">{t('kdToday')}</h2>
        <ul>
          {todayItems(feat).map(([k, href, art]) => (
            <li key={k}>
              <Link href={href} className="kh-card">
                <img src={`/kids/img/${style}/entree-${art}.webp`} alt="" loading="lazy" decoding="async" />
                <b>{t(k)}</b>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
