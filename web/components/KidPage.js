'use client';
// Mejliss Kids, nouveau design : cadre commun des pages de l'espace enfant (Histoires, Quiz, Défis, Jeux, Voyage, Aventure…).
// Fond crème (classe k2-page) + menu du bas / colonne à gauche, comme l'accueil. Le contenu de la page reste le sien.
import { useEffect, useState } from 'react';
import { useApp } from './Providers';
import KidTabs from './KidTabs';
import KidTop from './KidTop';
import KidPrayerPause from './KidPrayerPause';
import { kidMenu, bandClass } from '../lib/kidHome';

export default function KidPage({ className = '', tab = null, tabs = true, prayer = true, night = false, title = null, backHref = null, onBack = null, children, ...rest }) {
  const { t, call, kid } = useApp();
  const [learning, setLearning] = useState(true);
  useEffect(() => { if (kid) call('/kids/summary').then((r) => r.ok && setLearning(r.data.learning !== false)); }, [call, kid]);
  return (
    <div className={`kd-shell k2-page ${bandClass(kid?.band)}${tabs ? '' : ' k2-bare'}${night ? ' k2-night' : ''}`}>
      {tabs && <KidTabs items={kidMenu(learning).map(([k, label, href]) => [k, t(label), href])} tab={tab} label={t('kdMenu')} note={t('kdMNote')} />}
      {prayer && kid && <KidPrayerPause />}
      <div className="kd-col">
        {title && <KidTop title={title} backHref={backHref} onBack={onBack} />}
        <main className={`page kd-page ${className}`} {...rest}>{children}</main>
      </div>
    </div>
  );
}
