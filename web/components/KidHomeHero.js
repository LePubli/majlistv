'use client';
// Mejliss Kids, nouveau design : l'accueil de l'enfant. Le jardin en grand, un mot doux, un gros bouton,
// puis trois idées pour aujourd'hui. Le style d'image (enfantin ou réaliste) vient du serveur selon l'âge.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from './Providers';
import { bgSrc, gardenMessage } from '../lib/garden';
import { todayItems } from '../lib/kidHome';
import { StarChip, useKidStars } from './KidTop';
import { KidIcon } from './KidTabs';

export default function KidHomeHero() {
  const { t, call, kid, feat } = useApp();
  const [g, setG] = useState(null);
  const stars = useKidStars();
  const router = useRouter();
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
          <Link href="/kids/sortie" className="kt-back" aria-label={t('kdBack')} title={t('kdLeave')}><KidIcon name="back" size={22} /></Link>
          <b className="kh-crumb">{t('kdMHome')}</b>
          <StarChip n={stars} />
          <button type="button" className="kh-moon" aria-label={t('kpzBtn')} title={t('kpzBtn')} onClick={() => window.dispatchEvent(new Event('kpz-open'))}><KidIcon name="moon" size={20} /></button>
        </div>
        <div className="kh-text">
          <h1 id="kh-hello">{t('kdHello').replace('{name}', kid.name)}</h1>
          {msg && <p role="status"><KidIcon name="drop" size={16} /> {t(msg)}</p>}
          <p className="kh-cta"><Link href="/kids?tab=garden" className="btn"><KidIcon name="drop" size={22} /> {t('kdHeroCta')}</Link></p>
        </div>
      </section>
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
