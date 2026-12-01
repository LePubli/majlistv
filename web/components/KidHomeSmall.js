'use client';
// Mejliss Kids, accueil des 3–5 ans (maquette W9) : fond jaune chaud, pas de menu, trois très grandes cartes
// (Histoire, Jeu, Mon jardin) avec un mot très gros. L'enfant n'a rien d'autre à comprendre.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { bgSrc } from '../lib/garden';
import { KidIcon } from './KidTabs';

export default function KidHomeSmall() {
  const { t, call, kid, feat } = useApp();
  const [style, setStyle] = useState('enfantin');
  useEffect(() => { if (kid) call('/kids/garden').then((r) => r.ok && r.data?.style && setStyle(r.data.style === 'realiste' ? 'realiste' : 'enfantin')); }, [call, kid]);
  if (!kid) return null;
  const tiles = [
    ['k35Story', 'moon', feat('audyn') ? '/kids/histoires' : '/kids?tab=watch', `/kids/img/${style}/entree-histoires.webp`],
    ['k35Game', 'star', '/kids/jeux', `/kids/img/${style}/entree-jeux_en_famille.webp`],
    ['krGarden', 'garden', '/kids?tab=garden', bgSrc(style, true)],
  ];
  return (
    <section className="k35-home" aria-labelledby="k35-hello">
      <header className="k35-top">
        <Link href="/kids/sortie" className="k35-me" aria-label={t('kdLeave')} title={t('kdLeave')}>{(kid.name || '?').slice(0, 1).toUpperCase()}</Link>
        <h1 id="k35-hello">{t('k35Hello').replace('{name}', kid.name)}</h1>
        <button type="button" className="kt-moon k35-moon" aria-label={t('kpzBtn')} title={t('kpzBtn')} onClick={() => window.dispatchEvent(new Event('kpz-open'))}><KidIcon name="moon" size={26} /></button>
      </header>
      <ul className="k35-tiles">
        {tiles.map(([k, ico, href, img]) => (
          <li key={k}><Link href={href} className="k35-tile"><img src={img} alt="" /><b><KidIcon name={ico} size={34} /> {t(k)}</b></Link></li>
        ))}
      </ul>
    </section>
  );
}
