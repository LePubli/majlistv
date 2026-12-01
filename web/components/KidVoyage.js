'use client';
// Le Grand Voyage de l'espace enfant (étape 10) : les histoires (Youssouf, puis Adam), leurs étapes, puis la lecture d'une étape page par page.
// Trois natures de texte restent bien séparées à l'écran : la mise en scène de Jeddi (imaginée), le récit en mots simples (ce n'est pas
// une traduction) et le texte coranique (montré seulement s'il a été livré et validé). Les bonnes réponses restent sur le serveur.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './Providers';
import KidPage from './KidPage';
import { KidIcon } from './KidTabs';
import KidEntryArt from './KidEntryArt';
import { pagesOf, splitTag } from '../lib/voyage';

const short = (l) => String(l || 'fr').slice(0, 2);

function Tagged({ text, lang }) {
  const { t } = useApp();
  const { kind, body } = splitTag(text);
  return (
    <div className={`kvy-block${kind ? ` kvy-${kind}` : ''}`}>
      {kind && <p className="kvy-badge">{kind === 'fiction' ? t('kvyFiction') : t('kvyParaphrase')}</p>}
      <p lang={lang} dir="auto">{body}</p>
    </div>
  );
}

function Step({ id, onClose }) {
  const { t, call, locale } = useApp();
  const [s, setS] = useState(undefined);
  const [n, setN] = useState(0);
  const [picks, setPicks] = useState({});   // { questionId: i }
  const [fb, setFb] = useState(null);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  useEffect(() => { call(`/kids/voyage/${id}?lang=${short(locale)}`).then((r) => setS(r.ok ? r.data : null)); }, [call, id, locale]);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [n, res]);
  const pages = useMemo(() => (s ? pagesOf(s) : []), [s]);
  if (s === undefined) return <p className="meta">…</p>;
  if (s === null) return <><p>{t('kvyEmpty')}</p><button type="button" className="btn ghost" onClick={onClose}>{t('kvyBack')}</button></>;
  const pg = pages[n];
  const q = pg.k === 'q' ? s.questions[pg.i] : null;
  const last = n === pages.length - 1;
  const pick = async (o) => {
    if (fb || busy) return;
    setBusy(true);
    const r = await call(`/kids/voyage/${id}/answer`, { method: 'POST', body: JSON.stringify({ questionId: q.id, i: o.i, lang: s.lang }) });
    setBusy(false);
    if (r.ok) { setPicks({ ...picks, [q.id]: o.i }); setFb({ ...r.data, chosen: o.i }); }
  };
  const arrive = async () => {
    setBusy(true);
    const answers = Object.entries(picks).map(([questionId, i]) => ({ questionId, i }));
    const r = await call(`/kids/voyage/${id}/arrive`, { method: 'POST', body: JSON.stringify({ lang: s.lang, answers }) });
    setBusy(false);
    if (r.ok) setRes(r.data);
  };
  return (
    <section className="kvy-step" lang={s.lang} dir="auto" ref={box} tabIndex={-1}>
      <p className="meta">{s.story} · {t('kvyStep').replace('{n}', s.n)}</p>
      <h1>{s.title}</h1>
      {s.fallback && n === 0 && <p className="meta small" role="note">{t('kvyOther').replace('{l}', t(`kdLang_${s.lang}`))}</p>}
      {pg.k === 'open' && <Tagged text={s.opening} lang={s.lang} />}
      {pg.k === 'account' && (<>
        <Tagged text={s.account} lang={s.lang} />
        {s.reading && <div className="kvy-block"><p className="kvy-badge">{t('kvyRead')}</p><p>{s.reading}</p></div>}
        {s.geography && <p className="meta"><strong>{t('kvyGeo')} : </strong>{s.geography}</p>}
      </>)}
      {pg.k === 'cites' && s.citations.filter((c) => c.arabic || c.translation).map((c, i) => (
        <div className="kvy-block kvy-quran" key={i}>
          <p className="kvy-badge">{t('kvyCite').replace('{s}', c.surah).replace('{v}', c.verse)}</p>
          {c.arabic && <p lang="ar" dir="rtl" className="kvy-ar">{c.arabic}</p>}
          {c.translation && <p>{c.translation}</p>}
        </div>))}
      {pg.k === 'together' && (<div className="kvy-block">
        <p className="kvy-badge">{t('kvyTogether')}</p>
        {s.tasks.map((x, i) => <p key={`t${i}`}>• {x}</p>)}
        {s.activity && <p>• {s.activity}</p>}
        {s.talk.length > 0 && <><p><strong>{t('kvyTalk')}</strong></p>{s.talk.map((x, i) => <p key={`k${i}`}>• {x}</p>)}</>}
      </div>)}
      {q && (<>
        <p className="meta">{t('kvyQuestion').replace('{i}', pg.i + 1).replace('{n}', s.questions.length)}</p>
        <h2 id="kvy-q">{q.question}</h2>
        <div className="kd-options" role="group" aria-labelledby="kvy-q">
          {q.choices.map((o) => {
            const chosen = fb && fb.chosen === o.i; const good = fb && fb.correctIndex === o.i;
            return <button key={o.i} type="button" disabled={!!fb || busy} aria-pressed={!!chosen} className={`kd-option${chosen ? ' on' : ''}${good ? ' kqt-good' : ''}`} onClick={() => pick(o)}>{good ? '✓ ' : ''}{o.text}</button>;
          })}
        </div>
        {fb && <div role="status" className="kqt-fb"><p className={fb.correct ? 'kd-ok' : 'kd-almost'}>{fb.correct ? `✓ ${t('kdRight')}` : t('kqtAlmost')}</p>{fb.explanation && <p>{fb.explanation}</p>}</div>}
      </>)}
      {pg.k === 'close' && (<>
        <Tagged text={s.closing} lang={s.lang} />
        {res && <p className="kcd-ok" role="status">⭐ {t('kvyThanks')}</p>}
      </>)}
      <div className="panel-actions">
        {!last && (!q || fb) && <button type="button" className="btn" onClick={() => { setN(n + 1); setFb(null); }}>{t('kvyNext')}</button>}
        {last && !res && <button type="button" className="btn" disabled={busy} onClick={arrive}>{t('kvyFinish')}</button>}
        <button type="button" className="btn ghost" onClick={onClose}>{t('kvyBack')}</button>
      </div>
    </section>
  );
}

export default function KidVoyage() {
  const { t, call, kid, locale } = useApp();
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => { if (kid) call(`/kids/voyage?lang=${short(locale)}`).then((r) => setD(r.ok ? r.data : { stories: [] })); }, [call, kid, locale]);
  useEffect(() => { load(); }, [load]);
  if (!kid) return null;
  return (
    <KidPage className="kvy-page" title={t('kvyTitle')} backHref="/kids" onBack={open ? () => { setOpen(null); load(); } : null}>
      {open ? <Step id={open} onClose={() => { setOpen(null); load(); }} /> : (<>
        {!d ? <p className="meta">…</p> : d.stories.length === 0 ? <p className="soon">{t('kvyEmpty')}</p> : d.stories.map((st) => {
          const cur = st.steps.findIndex((x) => !x.done);
          return (
            <section key={st.story} className="kvy-story">
              <div className="kvy-banner">
                <KidEntryArt art={d.art} name="grand_voyage" />
                <p className="kvy-cap"><b>{t('kvyOfN').replace('{i}', cur < 0 ? st.steps.length : cur + 1).replace('{n}', st.steps.length)}</b><span>{st.title}</span></p>
              </div>
              <ol className="kvy-path">
                {st.steps.map((x, i) => {
                  const state = x.done ? 'done' : i === cur ? 'cur' : 'lock';
                  return (
                    <li key={x.id} className={`kvy-node ${state}${i % 2 ? ' r' : ''}`}>
                      <button type="button" disabled={state === 'lock'} onClick={() => setOpen(x.id)} lang={x.lang} dir="auto" aria-label={`${t('kvyStep').replace('{n}', x.n)} · ${x.title}`}>
                        {state === 'done' ? <KidIcon name="check" size={26} /> : state === 'cur' ? <b>{x.n}</b> : <KidIcon name="lock" size={22} />}
                      </button>
                      <span className="kvy-lbl">{x.title}</span>
                    </li>);
                })}
              </ol>
            </section>);
        })}
      </>)}
    </KidPage>
  );
}
