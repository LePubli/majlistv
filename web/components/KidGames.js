'use client';
// Jeux en famille de l'espace enfant (étape 9) : la liste, puis un jeu (règles, matériel) et son paquet de cartes à tirer.
// Pas de score ni de classement. La réponse d'une carte reste cachée jusqu'à « Voir la réponse ». « On a joué ! » fait pousser la plante (une fois par jeu).
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import KidPage from './KidPage';
import KidEntryArt from './KidEntryArt';
import { buildDeck } from '../lib/games';

const short = (l) => String(l || 'fr').slice(0, 2);
const label = (t, k) => { const key = `kgmF_${k}`; const v = t(key); return v === key ? '' : v; };

function Game({ id, onClose }) {
  const { t, call, locale } = useApp();
  const [g, setG] = useState(undefined);
  const [i, setI] = useState(-1);          // -1 : règles ; sinon index de la carte
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { call(`/kids/games/${id}?lang=${short(locale)}`).then((r) => setG(r.ok ? r.data : null)); }, [call, id, locale]);
  const deck = useMemo(() => (g ? buildDeck(g.cards) : []), [g]);
  if (g === undefined) return <p className="meta">…</p>;
  if (g === null) return <><p>{t('kgmEmpty')}</p><button type="button" className="btn ghost" onClick={onClose}>{t('kgmBack')}</button></>;
  const u = i >= 0 ? deck[i] : null;
  const played = async () => { await call(`/kids/games/${id}/played`, { method: 'POST', body: JSON.stringify({ lang: g.lang }) }); setDone(true); };
  return (
    <section className="kgm-game" lang={g.lang} dir="auto">
      <h1>{g.title}</h1>
      {g.fallback && <p className="meta small" role="note">{t('kdQuizOtherLang').replace('{l}', t(`kdLang_${g.lang}`))}</p>}
      <p className="meta">{[g.players, g.duration].filter(Boolean).join(' · ')}</p>
      {i < 0 ? (<>
        <h2>{t('kgmRules')}</h2>
        <ol className="kgm-rules">{g.rules.map((r, k) => <li key={k}>{r}</li>)}</ol>
        {g.materials.length > 0 && <p className="meta">{t('kgmWith').replace('{m}', g.materials.join(', '))}</p>}
        <div className="panel-actions"><button type="button" className="btn" onClick={() => { setI(0); setShown(false); }}>{t('kgmDraw')}</button><button type="button" className="btn ghost" onClick={onClose}>{t('kgmBack')}</button></div>
      </>) : (<>
        <p className="meta">{t('kgmOf').replace('{i}', i + 1).replace('{n}', deck.length)}</p>
        <article className="kgm-card" aria-live="polite">
          {u.title && <h2>{u.title}</h2>}
          {u.front.map((l, k) => <p key={k}>{label(t, l.k) ? <strong>{label(t, l.k)} : </strong> : l.k.length === 1 && u.title ? <strong>{l.k}. </strong> : null}{l.v}</p>)}
          {shown && (<div className="kgm-back">
            {u.title && <p><strong>{t('kgmF_back')}</strong></p>}
            {u.back.map((l, k) => <p key={k}>{label(t, l.k) ? <strong>{label(t, l.k)} : </strong> : u.title ? <strong>{l.k}. </strong> : null}{l.v}</p>)}
          </div>)}
        </article>
        <div className="panel-actions">
          {!shown && u.back.length > 0 && <button type="button" className="btn" onClick={() => setShown(true)}>{t('kgmAnswer')}</button>}
          {i < deck.length - 1 && (shown || u.back.length === 0) && <button type="button" className="btn" onClick={() => { setI(i + 1); setShown(false); }}>{t('kgmNext')}</button>}
          {i === deck.length - 1 && !done && <button type="button" className="btn" onClick={played}>{t('kgmDone')}</button>}
          <button type="button" className="btn ghost" onClick={onClose}>{t('kgmBack')}</button>
        </div>
        {done && <p className="kcd-ok" role="status">⭐ {t('kgmThanks')}</p>}
      </>)}
    </section>
  );
}

export default function KidGames() {
  const { t, call, kid, locale } = useApp();
  const [d, setD] = useState(null);
  const [play, setPlay] = useState(null);
  const load = useCallback(() => { if (kid) call(`/kids/games?lang=${short(locale)}`).then((r) => setD(r.ok ? r.data : { items: [], off: true })); }, [call, kid, locale]);
  useEffect(() => { load(); }, [load]);
  if (!kid) return null;
  return (
    <KidPage className="kgm-page">
      <p><Link href="/kids" className="btn ghost" onClick={(e) => { if (play) { e.preventDefault(); setPlay(null); load(); } }}>← {t('kqtBack')}</Link></p>
      {play ? <Game id={play} onClose={() => { setPlay(null); load(); }} /> : (<>
        <h1>{t('kgmTitle')}</h1>
        {d && <KidEntryArt art={d.art} name="jeux_en_famille" />}
        <p className="meta">{t('kgmIntro')}</p>
        {!d ? <p className="meta">…</p> : d.items.length === 0 ? <p className="soon">{t('kgmEmpty')}</p> : (
          <ul className="kqt-list">
            {d.items.map((x) => (
              <li key={x.id}>
                <button type="button" className="kqt-card" onClick={() => setPlay(x.id)} lang={x.lang} dir="auto">
                  <b>{x.title}</b>
                  <span>{[x.players, x.duration].filter(Boolean).join(' · ')}</span>
                  <em>{x.played ? `✓ ${t('kgmPlayed')}` : t('kgmCards').replace('{n}', x.cards)}</em>
                </button>
              </li>))}
          </ul>)}
      </>)}
    </KidPage>
  );
}
