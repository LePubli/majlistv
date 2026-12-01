'use client';
// Mejliss Kids, accueil des 9–15 ans (maquette W10) : fond bleu nuit sobre, barre de menu en haut, grande carte « À reprendre »,
// quatre chiffres personnels et une rangée « Pour toi ». Plus compact et moins enfantin que les autres tranches.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { KidIcon } from './KidTabs';
import { BADGE_CODES } from '../lib/kids';

const mins = (s) => (s ? Math.max(1, Math.round(s / 60)) : 0);

export default function KidHomeTeen({ d, sum }) {
  const { t, call, kid, feat } = useApp();
  const [g, setG] = useState(null);
  useEffect(() => { if (kid) call('/kids/garden').then((r) => setG(r.ok ? r.data : null)); }, [call, kid]);
  if (!kid) return null;
  const talks = d?.talks || [];
  const resume = (d?.resume || [])[0] || null;
  const hero = resume || talks.find((x) => !x.completed) || talks[0] || null;
  const style = g?.style === 'realiste' ? 'realiste' : 'enfantin';
  const earned = sum?.badges?.length || 0;
  const stats = [
    ['star', String(sum?.stars ?? 0), t('k9Stars')],
    ...(sum?.learning ? [['learn', String(sum.due?.length ?? 0), t('k9Due')], ['check', `${earned} / ${BADGE_CODES.length}`, t('k9Badges')]] : []),
    ...(g ? [['garden', t(`kgSt${Math.min(6, Math.max(1, g.stage || 1))}`), t('k9Level')]] : []),
  ];
  const cards = [
    ['kgA_tquiz', '/kids/quiz', 'quiz'], ['kgA_voyage', '/kids/voyage', 'grand_voyage'], ['kgA_defi', '/kids/defis', 'defis_du_mois'], ['kgA_jeu', '/kids/jeux', 'jeux_en_famille'],
    ...(feat('audyn') ? [['awkNav', '/kids/histoires', 'histoires']] : []),
  ];
  return (
    <>
      <section className="k9-grid">
        {hero ? (
          <Link href={`/kids/watch/${hero.id}`} className="k9-hero" style={hero.posterUrl ? { backgroundImage: `url(${hero.posterUrl})` } : undefined}>
            <span className="k9-shade" />
            <span className="k9-text">
              <small>{resume ? t('k9Resume') : t('k9Discover')}</small>
              <b>{hero.title}</b>
              {hero.durationSeconds ? <span className="k9-meta">{t('k9Min').replace('{n}', mins(hero.durationSeconds))}</span> : null}
              <span className="k9-btn"><KidIcon name="watch" size={20} /> {resume ? t('k9Go') : t('kdMPlay')}</span>
            </span>
          </Link>
        ) : <p className="soon">{t('kdEmpty')}</p>}
        <ul className="k9-stats">
          {stats.map(([ico, big, small]) => (
            <li key={small}><span className="k9-ico"><KidIcon name={ico} size={24} /></span><span><b>{big}</b><small>{small}</small></span></li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="k9-for">
        <h2 id="k9-for" className="k9-h">{t('k9For')}</h2>
        <ul className="k9-row">
          {cards.map(([k, href, art]) => (
            <li key={k}><Link href={href} className="k9-card"><img src={`/kids/img/${style}/entree-${art}.webp`} alt="" loading="lazy" decoding="async" /><b>{t(k)}</b></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}
