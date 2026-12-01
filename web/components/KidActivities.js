'use client';
// Mejliss Kids : onglet « Agir » = maquette Activités. Une carte « Activité du jour » (le défi du mois) puis « Choisis une idée »
// (une tuile de couleur par activité). Les petites actions proposées par le parent restent en dessous (le parent valide).
import Link from 'next/link';
import { useApp } from './Providers';
import { KidIcon } from './KidTabs';
import { KidActions } from './KidsActions';

const TILES = [
  ['defi', '/kids/defis', 'act', '#FFE0A3'], ['jeu', '/kids/jeux', 'home', '#CBE9D1'],
  ['voyage', '/kids/voyage', 'watch', '#C8E2FB'], ['aventure', '/kids/aventure', 'garden', '#F6D1E2'],
  ['tquiz', '/kids/quiz', 'learn', '#E7DAF6'],
];

export default function KidActivities({ style = 'enfantin', feat }) {
  const { t } = useApp();
  return (
    <>
      <article className="kac-hero">
        <img src={`/kids/img/${style}/entree-activites.webp`} alt="" />
        <div className="kac-body">
          <p className="kcd-kick">{t('kacToday')}</p>
          <h2>{t('kgAd_defi')}</h2>
          <Link href="/kids/defis" className="kcd-go">{t('kacStart')}</Link>
        </div>
      </article>
      <h2 className="kac-h">{t('kacChoose')}</h2>
      <ul className="kac-tiles">
        {TILES.filter(([k]) => k !== 'story' || feat('audyn')).map(([k, href, ico, bg]) => (
          <li key={k}><Link href={href} className="kac-tile" style={{ background: bg }}>
            <span className="kac-ico"><KidIcon name={ico} size={22} /></span><b>{t(`kgA_${k}`)}</b><span>{t(`kgAd_${k}`)}</span>
          </Link></li>
        ))}
      </ul>
      <section aria-labelledby="kd-act"><h2 id="kd-act" className="kac-h">{t('kaTitle')}</h2><KidActions /></section>
    </>
  );
}
