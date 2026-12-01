'use client';
// Mejliss Kids, étape 6 : le Jardin de la foi, page d'accueil de l'espace enfant (maquettes validées par Epok le 30/11).
// Quatre onglets : Mon jardin, Activités, Histoires (page existante), Famille. Aucun chiffre de points n'est montré :
// l'enfant voit l'étape de sa plante (1 à 6), et un message doux si elle a soif ou a assez bu aujourd'hui.
// Le décor n'est jamais retourné en arabe ; seuls les textes, menus et places des plantes s'inversent.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { AVATAR_EMOJI } from '../lib/kids';
import { STAGES, bgSrc, gardenLayout, gardenMessage, plantSrc, soilSrc } from '../lib/garden';

const stageName = (t, s) => t(`kgSt${Math.min(STAGES, Math.max(1, s))}`);

function Scene({ style, children, className = '' }) {
  return (
    <div className={`kg-scene ${className}`}>
      <picture>
        <source media="(max-width: 700px)" srcSet={bgSrc(style, true)} />
        <img className="kg-bg" src={bgSrc(style, false)} alt="" />
      </picture>
      {children}
    </div>
  );
}

function Plant({ style, stage, thirsty, alt, className = '' }) {
  return (
    <span className={`kg-plant ${className}${thirsty ? ' thirsty' : ''}`}>
      <img className="kg-soil" src={soilSrc(style)} alt="" />
      <img className="kg-sprite" src={plantSrc(style, stage, thirsty)} alt={alt} />
    </span>
  );
}

function Mine({ g, t, onGrow }) {
  const msg = gardenMessage(g);
  return (
    <>
      <Scene style={g.style} className="kg-mine">
        <Plant style={g.style} stage={g.stage} thirsty={g.thirsty} alt={t('kgAlt').replace('{s}', stageName(t, g.stage))} />
      </Scene>
      <section className="kg-card" aria-labelledby="kg-h">
        <div className="kg-card-head">
          <h2 id="kg-h">{stageName(t, g.stage)}</h2>
          <span className="kg-of">{t('kgOf').replace('{n}', g.stage)}</span>
        </div>
        <ol className="kg-steps" aria-label={t('kgSteps')}>
          {Array.from({ length: STAGES }, (_, i) => (
            <li key={i} className={i + 1 === g.stage ? 'on' : i + 1 < g.stage ? 'done' : ''} aria-current={i + 1 === g.stage ? 'step' : undefined}>
              <img src={plantSrc(g.style, i + 1)} alt={stageName(t, i + 1)} />
            </li>
          ))}
        </ol>
        <p className="kg-msg" role="status">
          {t(msg)}{msg === 'kgGrow' && ` ${t('kgNext').replace('{s}', stageName(t, g.stage + 1))}`}
        </p>
        <button type="button" className="btn kg-cta" onClick={onGrow}>{t('kgCta')}</button>
      </section>
    </>
  );
}

function Activities({ t, feat, learning }) {
  const items = [
    ['video', '/kids?tab=watch', true], ['quiz', learning ? '/kids?tab=learn' : '/kids?tab=watch', true], ['tquiz', '/kids/quiz', true],
    ...(feat('audyn') ? [['story', '/kids/histoires', true]] : []), ['action', '/kids?tab=act', true],
    ['voyage', '/kids/voyage', true], ['defi', '/kids/defis', true], ['jeu', '/kids/jeux', true], ['aventure', '/kids/aventure', true],
  ];
  return (
    <section className="kg-acts" aria-labelledby="kg-ah">
      <h2 id="kg-ah">{t('kgActTitle')}</h2>
      <p className="meta">{t('kgActSub')}</p>
      <ul>
        {items.map(([k, href, on]) => {
          const body = (<><b>{t(`kgA_${k}`)}</b><span>{t(`kgAd_${k}`)}</span></>);
          return (
            <li key={k}>
              {on ? <Link href={href} className="kg-act">{body}</Link>
                : <span className="kg-act soon" aria-disabled="true">{body}<em>{t('kgSoon')}</em></span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Family({ g, t, locale }) {
  const [portrait, setPortrait] = useState(false);
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState(null);
  useEffect(() => {
    const m = window.matchMedia('(max-width: 700px)');
    const on = () => setPortrait(m.matches); on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  const rtl = String(locale).startsWith('ar');
  const L = gardenLayout(g.family.length, { portrait, page });
  const pick = sel != null ? g.family[sel] : null;
  return (
    <section className="kg-family" aria-labelledby="kg-fh">
      <h2 id="kg-fh" className="sr-only">{t('kgFamTitle')}</h2>
      <Scene style={g.style} className="kg-fam-scene">
        <ul className="kg-plots" aria-label={t('kgFamTitle')}>
          {L.slots.map((s) => {
            const k = g.family[s.index];
            const x = rtl ? 100 - s.x : s.x;
            return (
              <li key={k.id} style={{ left: `${x}%`, top: `${s.y}%`, height: `${s.h}%` }}>
                <button type="button" className={`kg-plot${sel === s.index ? ' on' : ''}`} aria-pressed={sel === s.index}
                  aria-label={`${t('kgPlantOf').replace('{k}', k.name)} : ${stageName(t, k.stage)}${k.thirsty ? ` (${t('kgThirstyShort')})` : ''}`}
                  onClick={() => setSel(sel === s.index ? null : s.index)}>
                  <Plant style={g.style} stage={k.stage} thirsty={k.thirsty} alt="" />
                </button>
                <span className="kg-name" aria-hidden="true">{k.me ? t('kgMe').replace('{s}', k.name) : k.name}</span>
              </li>
            );
          })}
        </ul>
        {L.pages > 1 && (
          <div className="kg-pager">
            <button type="button" onClick={() => { setPage(Math.max(0, L.page - 1)); setSel(null); }} aria-label={t('kgPrev')} disabled={L.page === 0}>‹</button>
            <span>{L.page + 1} / {L.pages}</span>
            <button type="button" onClick={() => { setPage(Math.min(L.pages - 1, L.page + 1)); setSel(null); }} aria-label={t('kgNextPage')} disabled={L.page >= L.pages - 1}>›</button>
          </div>
        )}
      </Scene>
      <p className="meta kg-fam-sub">{t('kgFamSub')}</p>
      {pick && (
        <div className="kg-card kg-pick" role="status">
          <span className="kg-avatar" aria-hidden="true">{AVATAR_EMOJI[pick.avatar] || '🦁'}</span>
          <div><b>{pick.name}</b><span>{stageName(t, pick.stage)}{pick.thirsty ? ` · ${t('kgThirstyShort')}` : ''}</span></div>
        </div>
      )}
    </section>
  );
}

export default function KidGarden({ learning }) {
  const { t, call, feat, locale, kid } = useApp();
  const [g, setG] = useState(undefined);
  const [tab, setTab] = useState('mine');
  useEffect(() => { if (kid) call('/kids/garden').then((r) => setG(r.ok ? r.data : null)); }, [call, kid]);
  if (g === undefined) return <section className="kg" aria-busy="true"><p className="meta">…</p></section>;
  if (g === null) return null;
  const TABS = [['mine', 'kgTMine'], ['acts', 'kgTActs'], ['stories', 'kgTStories'], ['family', 'kgTFamily']];
  return (
    <section className="kg" aria-labelledby="kg-title">
      <header className="kg-head">
        <span className="kg-space">{t('kgSpace')}</span>
        <h1 id="kg-title">{t(tab === 'family' ? 'kgFamTitle' : tab === 'acts' ? 'kgActTitle' : 'kgTitle')}</h1>
      </header>
      <nav className="kg-tabs" aria-label={t('kgTabs')}>
        {TABS.map(([k, label]) => (k === 'stories'
          ? (feat('audyn') ? <Link key={k} href="/kids/histoires" className="kg-tab">{t(label)}</Link> : null)
          : <button key={k} type="button" className={`kg-tab${tab === k ? ' on' : ''}`} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{t(label)}</button>))}
      </nav>
      {tab === 'mine' && <Mine g={g} t={t} onGrow={() => setTab('acts')} />}
      {tab === 'acts' && <Activities t={t} feat={feat} learning={learning} />}
      {tab === 'family' && <Family g={g} t={t} locale={locale} />}
    </section>
  );
}
