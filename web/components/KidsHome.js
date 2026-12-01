'use client';
// Mejliss Kids, côté enfant : les vidéos de son âge, en grand, avec des mots simples et encourageants. Pas de classement, pas de comparaison.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useApp } from './Providers';
import { AVATAR_EMOJI, BADGE_CODES, Stars } from '../lib/kids';
import KidBadge from './KidBadge';
import KidPrayerPause from './KidPrayerPause';
import KidTop from './KidTop';
import KidActivities from './KidActivities';
import { useKidTime, leftMin } from '../lib/kidTime';
import { KidActions } from './KidsActions';
import { KidRamadan } from './KidsRamadan';
import KidCatalog from './KidCatalog';
import KidShorts from './KidShorts';
import KidUniverses from './KidUniverses';
import { PmKidsTop } from './premium/PmKids';
import KidGarden from './KidGarden';
import KidTabs from './KidTabs';
import KidHomeHero from './KidHomeHero';
import { bandClass } from '../lib/kidHome';

const mins = (s) => (s ? `${Math.max(1, Math.round(s / 60))} min` : '');

export function KidCard({ x, t }) {
  return (
    <li>
      <Link href={`/kids/watch/${x.id}`} className="kd-card">
        <span className="kd-thumb" style={x.posterUrl ? { backgroundImage: `url(${x.posterUrl})` } : undefined}>
          {x.completed && <span className="kd-seen">{t('kdSeen')}</span>}
          {x.stars ? <span className="kd-cardstars" aria-label={`${x.stars} / 3`}><Stars n={x.stars} /></span> : null}
          {x.durationSeconds ? <span className="dur">{mins(x.durationSeconds)}</span> : null}
        </span>
        <b className="kd-card-title">{x.title}</b>
      </Link>
    </li>
  );
}

export default function KidsHome() {
  const { t, call, kid, feat } = useApp();
  // Le nouveau design Kids (crème, menu du bas) remplace l'ancien haut d'accueil du thème Premium : il s'applique quel que soit le thème du site.
  const pm = false;
  const sp = useSearchParams();
  const tab0 = sp.get('tab');
  const view = sp.get('view') === 'family' ? 'family' : 'mine';
  const [d, setD] = useState(null);
  const [sum, setSum] = useState(null);
  const time = useKidTime(call, kid, d?.time);
  useEffect(() => { call('/kids/talks').then((r) => setD(r.ok ? r.data : { talks: [], resume: [] })); call('/kids/summary').then((r) => r.ok && setSum(r.data)); }, [call]);
  if (!kid) return null;
  const left = leftMin(time);
  if (time?.timeUp) return (
    <div className="k2-page">
    <main className="page kd-page kd-home">
      <section className="kd-timeup" role="status">
        <span className="kd-moon" aria-hidden="true"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14A8 8 0 0110 4a8 8 0 1010 10z" /></svg></span>
        <h2>{t('kdTimeUpTitle')}</h2><p>{t('kdTimeUpText')}</p>
        {sum && <p className="kd-total">{t('kdStarsTotal').replace('{n}', sum.stars)}</p>}
        {feat('audyn') && <p><Link href="/kids/histoires" className="btn">{t('awkNav')}</Link></p>}</section>
    </main>
    </div>
  );
  // Nouveau design (validé le 01/12) : l'accueil (jardin en grand, bouton « Arroser », idées du jour) est la page d'arrivée ;
  // « Mon jardin » (le jardin lui-même, ses activités, la famille) est un onglet à part : /kids?tab=garden.
  const tab = ['home', 'garden', 'watch', 'learn', 'act'].includes(tab0) ? tab0 : 'home';
  const talks = d?.talks || [];
  const seen = talks.filter((x) => x.completed).length;
  // Thème Premium, réglage « Bandeau Kids = vidéo mise en avant » : la vidéo mise en avant (visible par l'enfant) prend le bandeau ;
  // sans vidéo mise en avant (ou avec le réglage « illustration », par défaut), le bandeau garde le décor illustré et la vidéo à reprendre.
  const featuredHero = d?.heroMode === 'featured' ? talks.find((x) => x.featured && x.posterUrl) || null : null;
  const hero = featuredHero || (d?.resume || [])[0] || talks.find((x) => !x.completed) || talks[0] || null;
  const earned = sum?.badges?.length || 0;
  const MENU = [['home', 'kdMHome', '/kids'], ['watch', 'kdMWatch', '/kids?tab=watch'], ...(sum?.learning !== false ? [['learn', 'kdMLearn', '/kids?tab=learn']] : []), ['act', 'kdMAct', '/kids?tab=act']];
  const Stars3 = () => sum && <p className="kd-total"><span aria-hidden="true">⭐</span> {t('kdStarsTotal').replace('{n}', sum.stars)}</p>;
  const Badges = ({ detail }) => sum?.learning && (<>
    {detail && <p className="kbd-count"><b>{t('kbdWon').replace('{n}', earned)}</b><span>{t('kbdOf').replace('{n}', BADGE_CODES.length)}</span></p>}
    <ul className={detail ? 'kd-badges kd-badges-big' : 'kd-badges'} aria-label={t('kdBadges')}>
      {BADGE_CODES.map((c) => { const got = sum.badges.some((b) => b.code === c); return (
        <li key={c} className={got ? 'kd-badge on' : 'kd-badge'} title={t(`kdB_${c}`) + ' — ' + t(`kdBd_${c}`)}><KidBadge code={c} size={detail ? 84 : 56} /><span className="kd-badge-name">{t(`kdB_${c}`)}</span>{detail && <small>{t(`kdBd_${c}`)}</small>}</li>
      ); })}
    </ul></>
  );
  const shell = (inner) => (pm
    ? <div className="v20-app pm-page pm-kids"><div className="v20-kids-page v20-faithful-kids v20-kids-v8">{tab === 'home' && <PmKidsTop d={d} hero={hero} art={featuredHero ? featuredHero.posterUrl : null} />}{inner}</div></div>
    : <div className={`kd-shell k2-page ${bandClass(kid.band)}`}><KidPrayerPause />{inner}</div>);
  return shell(
    <>
      {!pm && <KidTabs items={MENU.map(([k, label, href]) => [k, t(label), href])} tab={tab === 'garden' ? 'act' : tab} label={t('kdMenu')} note={t('kdMNote')} />}
      <main className={`page kd-page kd-home${tab === 'garden' && view === 'mine' ? ' kg-over' : ''}${pm ? ' pm-kd-body' : ''}`}>
        {!pm && tab === 'home' && <KidHomeHero />}
        {!pm && tab !== 'home' && <KidTop backHref="/kids" title={tab === 'garden' ? t(view === 'family' ? 'kgFamTitle' : 'kgTMine') : tab === 'watch' ? t('kdMWatch') : tab === 'learn' ? t('kdMLearn') : t('kacTitle')} />}
        {left != null && <p className={left <= 5 ? 'kd-timeleft low' : 'kd-timeleft'} role="status"><span aria-hidden="true">⏳</span> {t(left <= 5 ? 'kdTimeLow' : 'kdTimeLeft').replace('{n}', left)}</p>}

        {tab === 'garden' && <KidGarden learning={Boolean(sum?.learning)} view={view} />}

        {tab === 'home' && (
          <>
            {hero && !pm && (
              <section className="kd-hero" aria-label={t('kdMWatch')}>
                <Link href={`/kids/watch/${hero.id}`} className="kd-hero-main" style={hero.posterUrl ? { backgroundImage: `url(${hero.posterUrl})` } : undefined}>
                  <span className="kd-hero-shade" />
                  <span className="kd-hero-text"><small>{(d?.resume || []).length ? t('kdContinue') : t('kdForYou')}</small><b>{hero.title}</b><span className="kd-hero-btn">▶ {t('kdMPlay')}</span></span>
                </Link>
              </section>
            )}
            {sum && (
              <section className="kd-progress" aria-label={t('kdMProgress')}>
                <div className="kd-pcard"><span className="kd-pico" aria-hidden="true">⭐</span><b>{sum.stars}</b><span>{t('kdMyStars')}</span></div>
                {sum.learning && <div className="kd-pcard"><span className="kd-pico" aria-hidden="true">🏅</span><b>{earned} / {BADGE_CODES.length}</b><span>{t('kdBadges')}</span></div>}
                <div className="kd-pcard"><span className="kd-pico" aria-hidden="true">📺</span><b>{seen} / {talks.length}</b><span>{t('kdMSeen')}</span>
                  <i className="kd-pbar" aria-hidden="true"><u style={{ width: `${talks.length ? Math.round((seen / talks.length) * 100) : 0}%` }} /></i></div>
                <Link href="/kids?tab=act" className="kd-pcard link-card"><span className="kd-pico" aria-hidden="true">🌱</span><b>{sum.actions?.validated ?? 0}</b><span>{t('kaValidatedCount')}</span></Link>
                {sum.learning && <Link href="/kids?tab=learn" className="kd-pcard link-card"><span className="kd-pico" aria-hidden="true">🧠</span><b>{sum.due.length}</b><span>{t('kdDue')}</span></Link>}
              </section>
            )}
            <KidRamadan />
            <section className="ka-home"><KidActions limit={3} onlyOpen hideEmpty title={t('kaTitle')} /></section>
            {sum?.learning && earned > 0 && <section aria-labelledby="kd-bd"><h2 id="kd-bd">{t('kdBadges')}</h2><Badges /></section>}
            {sum && sum.due.length > 0 && (
              <section aria-labelledby="kd-due"><h2 id="kd-due">{t('kdDue')}</h2><ul className="kd-grid">{sum.due.slice(0, 4).map((x) => <KidCard key={x.id} x={x} t={t} />)}</ul></section>
            )}
            {!pm && d && d.resume.length > 0 && (
              <section aria-labelledby="kd-cont"><h2 id="kd-cont">{t('kdContinue')}</h2><ul className="kd-grid">{d.resume.map((x) => <KidCard key={x.id} x={x} t={t} />)}</ul></section>
            )}
            {feat('audyn') && <section aria-labelledby="kd-st"><h2 id="kd-st">🌙 {t('awkNav')}</h2><p><Link href="/kids/histoires" className="btn">{t('awkIntro')}</Link></p></section>}
            <KidShorts />
            <KidUniverses />
            {!pm && <section aria-labelledby="kd-all"><h2 id="kd-all">{t('kdForYou')}</h2>
              {d && talks.length === 0 ? <p className="soon">{t('kdEmpty')}</p> : <ul className="kd-grid">{talks.slice(0, 8).map((x) => <KidCard key={x.id} x={x} t={t} />)}</ul>}
              {talks.length > 8 && <p><Link href="/kids?tab=watch" className="btn ghost">{t('kdMAll')}</Link></p>}
            </section>}
          </>
        )}

        {tab === 'watch' && <><KidShorts /><KidCatalog /></>}

        {tab === 'act' && (
          <KidActivities feat={feat} />
        )}

        {tab === 'learn' && sum && (
          <>
            <section className="kd-summary" aria-label={t('kdMyStars')}><Stars3 /></section>
            <section aria-labelledby="kd-bd"><h2 id="kd-bd">{t('kdBadges')}</h2><Badges detail /></section>
            <section aria-labelledby="kd-due"><h2 id="kd-due">{t('kdDue')}</h2>
              {sum.due.length === 0 ? <p className="soon">{t('kdMDueNone')}</p> : <ul className="kd-grid">{sum.due.map((x) => <KidCard key={x.id} x={x} t={t} />)}</ul>}
            </section>
          </>
        )}
      </main>
    </>
  );
}
