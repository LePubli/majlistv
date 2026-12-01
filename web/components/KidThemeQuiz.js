'use client';
// Quiz thématiques de l'espace enfant (étape 7) : liste des quiz de sa tranche d'âge, puis une question à la fois.
// Le serveur corrige chaque réponse (la bonne réponse n'est jamais envoyée avant) ; les choix sont déjà mélangés. Aucun chronomètre, aucun « raté ».
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import KidPage from './KidPage';
import KidEntryArt from './KidEntryArt';
import { Stars } from '../lib/kids';

const short = (l) => String(l || 'fr').slice(0, 2);
const starsOf = (s, n) => (s === n ? 3 : s * 3 >= n * 2 ? 2 : 1);

function Play({ id, onClose }) {
  const { t, call, locale } = useApp();
  const [q, setQ] = useState(undefined);
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState([]);   // [{ questionId, i }]
  const [fb, setFb] = useState(null);       // retour du serveur pour la question en cours
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const load = useCallback(async () => {
    setQ(undefined); setStep(0); setPicks([]); setFb(null); setRes(null);
    const r = await call(`/kids/quizzes/${id}?lang=${short(locale)}`);
    setQ(r.ok ? r.data : null);
  }, [call, id, locale]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [step, res]);

  if (q === undefined) return <section className="kd-quiz" aria-busy="true"><p className="meta">…</p></section>;
  if (q === null) return <section className="kd-quiz"><p>{t('kdQuizNone')}</p><button type="button" className="btn ghost" onClick={onClose}>{t('kqtBack')}</button></section>;

  const cur = q.questions[step];
  const last = step === q.questions.length - 1;
  const pick = async (o) => {
    if (fb || busy) return;
    setBusy(true);
    const r = await call(`/kids/quizzes/${id}/answer`, { method: 'POST', body: JSON.stringify({ questionId: cur.id, i: o.i, lang: q.lang }) });
    setBusy(false);
    if (r.ok) { setPicks([...picks, { questionId: cur.id, i: o.i }]); setFb({ ...r.data, chosen: o.i }); }
  };
  const next = async () => {
    if (!last) { setStep(step + 1); setFb(null); return; }
    setBusy(true);
    const r = await call(`/kids/quizzes/${id}/finish`, { method: 'POST', body: JSON.stringify({ lang: q.lang, answers: picks }) });
    setBusy(false);
    if (r.ok) setRes(r.data);
  };

  if (res) {
    const st = starsOf(res.score, res.total);
    return (
      <section className="kd-quiz" aria-labelledby="kqt-res" ref={box} tabIndex={-1}>
        <h2 id="kqt-res">{st === 3 ? t('kdStars3') : st === 2 ? t('kdStars2') : t('kdStars1')}</h2>
        <p className="kd-stars" role="img" aria-label={`${st} / 3`}><Stars n={st} /></p>
        <p>{t('kdScore').replace('{n}', res.score).replace('{t}', res.total)}</p>
        <div className="panel-actions">
          <button type="button" className="btn" onClick={load}>{t('kdReplay')}</button>
          <button type="button" className="btn ghost" onClick={onClose}>{t('kqtBack')}</button>
        </div>
      </section>
    );
  }
  return (
    <section className="kd-quiz" aria-labelledby="kqt-q" ref={box} tabIndex={-1}>
      <p className="meta">{q.title} · {t('kdQuestionOf').replace('{i}', step + 1).replace('{n}', q.questions.length)}</p>
      {step === 0 && q.fallback && <p className="meta small" role="note">{t('kdQuizOtherLang').replace('{l}', t(`kdLang_${q.lang}`))}</p>}
      {step === 0 && q.adultHelp && <p className="meta small" dir="auto" lang={q.lang}>{q.adultHelp}</p>}
      <h2 id="kqt-q" lang={q.lang} dir="auto">{cur.question}</h2>
      <div className="kd-options" role="group" aria-labelledby="kqt-q">
        {cur.options.map((o) => {
          const chosen = fb && fb.chosen === o.i;
          const good = fb && fb.correctIndex === o.i;
          return (
            <button key={o.i} type="button" lang={q.lang} dir="auto" disabled={!!fb || busy} aria-pressed={!!chosen}
              className={`kd-option${chosen ? ' on' : ''}${good ? ' kqt-good' : ''}`} onClick={() => pick(o)}>
              {o.image && <img className="kqt-img" src={`/kids/img/${o.image}`} alt="" loading="lazy" decoding="async" />}
              {good ? '✓ ' : ''}{o.text}
            </button>);
        })}
      </div>
      {fb && (
        <div role="status" className="kqt-fb">
          <p className={fb.correct ? 'kd-ok' : 'kd-almost'}>{fb.correct ? `✓ ${t('kdRight')}` : t('kqtAlmost')}</p>
          {fb.explanation && <p dir="auto" lang={q.lang}>{fb.explanation}</p>}
        </div>)}
      <div className="panel-actions">
        {fb && <button type="button" className="btn" disabled={busy} onClick={next}>{last ? t('kdSee') : t('kdQNext')}</button>}
        <button type="button" className="btn ghost" onClick={onClose}>{t('kqtBack')}</button>
      </div>
    </section>
  );
}

export default function KidThemeQuiz() {
  const { t, call, kid, locale } = useApp();
  const [d, setD] = useState(null);
  const [play, setPlay] = useState(null);
  const load = useCallback(() => { if (kid) call(`/kids/quizzes?lang=${short(locale)}`).then((r) => setD(r.ok ? r.data : { items: [], off: true })); }, [call, kid, locale]);
  useEffect(() => { load(); }, [load]);
  if (!kid) return null;
  return (
    <KidPage className="kqt-page">
      <p><Link href="/kids" className="btn ghost" onClick={(e) => { if (play) { e.preventDefault(); setPlay(null); load(); } }}>← {t('kqtBack')}</Link></p>
      {play ? <Play id={play} onClose={() => { setPlay(null); load(); }} /> : (<>
        <h1>{t('kgA_tquiz')}</h1>
        {d && <KidEntryArt art={d.art} name="quiz" />}
        <p className="meta">{t('kqtIntro')}</p>
        {!d ? <p className="meta">…</p> : d.items.length === 0 ? <p className="soon">{t('kqtEmpty')}</p> : (
          <ul className="kqt-list">
            {d.items.map((x) => (
              <li key={x.id}>
                <button type="button" className="kqt-card" onClick={() => setPlay(x.id)} lang={x.lang} dir="auto">
                  {x.cover && <img className="kqt-cover" src={`/kids/img/${x.cover}`} alt="" loading="lazy" decoding="async" />}
                  <b>{x.title}</b>
                  {x.intro && <span>{x.intro}</span>}
                  <em>{x.perfect ? `⭐ ${t('kqtPerfect')}` : x.done ? `✓ ${t('kqtDone')}` : t('kqtQuestions').replace('{n}', x.count)}</em>
                </button>
              </li>))}
          </ul>)}
      </>)}
    </KidPage>
  );
}
