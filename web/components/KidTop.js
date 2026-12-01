'use client';
// Mejliss Kids : barre du haut commune à toutes les pages de l'enfant (maquettes validées) :
// bouton retour à gauche, titre au centre, pastille d'étoiles à droite. Pas de bandeau de site au-dessus.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from './Providers';
import { KidIcon } from './KidTabs';

/** Total d'étoiles de l'enfant (null tant que non chargé). */
export function useKidStars() {
  const { call, kid } = useApp();
  const [n, setN] = useState(null);
  useEffect(() => { if (kid) call('/kids/summary').then((r) => r.ok && setN(r.data.stars ?? 0)); }, [call, kid]);
  return n;
}

export function StarChip({ n }) {
  const { t } = useApp();
  return <span className="kt-stars" aria-label={t('kdStarsTotal').replace('{n}', n ?? 0)}><KidIcon name="star" size={18} /><b>{n ?? 0}</b></span>;
}

export default function KidTop({ title, crumb = null, back = true, backHref = null, onBack = null }) {
  const { t } = useApp();
  const router = useRouter();
  const stars = useKidStars();
  return (
    <header className="kt-bar">
      {back ? <button type="button" className="kt-back" aria-label={t('kdBack')} onClick={() => (onBack ? onBack() : backHref ? router.push(backHref) : router.back())}><KidIcon name="back" size={22} /></button> : <span className="kt-back kt-ghost" aria-hidden="true" />}
      <h1 className="kt-title">{crumb ? <span className="kt-crumb">{crumb} › </span> : null}{title}</h1>
      <span className="kt-right"><StarChip n={stars} /><button type="button" className="kt-moon" aria-label={t('kpzBtn')} title={t('kpzBtn')} onClick={() => window.dispatchEvent(new Event('kpz-open'))}><KidIcon name="moon" size={20} /></button></span>
    </header>
  );
}
