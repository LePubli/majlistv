'use client';
// Studio → Quiz d'une vidéo → « Quiz des enfants : autres langues » (Mejliss Kids, étape 3).
// Les questions VALIDÉES sont traduites par l'IA en français, anglais ou arabe ; chaque traduction est relue ici (valider, corriger,
// rejeter). Les réponses gardent l'ordre de l'original : la bonne réponse reste à la même place. Le quiz adulte ne change pas.
// Une langue n'est montrée aux enfants qu'après sa validation dans Admin → Kids & familles → Validation des contenus.
import { useEffect, useState } from 'react';
import { langName } from './Transcript';
import { useApp } from './Providers';

function TrForm({ tr, t, onSave, onCancel, busy, error }) {
  const [q, setQ] = useState(tr.question);
  const [opts, setOpts] = useState(tr.options);
  const [ex, setEx] = useState(tr.explanation);
  return (
    <form className="qz-form" lang={tr.lang} dir="auto" onSubmit={(e) => { e.preventDefault(); onSave({ question: q, options: opts, explanation: ex }); }}>
      <label className="fld"><span>{t('qtrQuestion')}</span><textarea rows={2} value={q} maxLength={500} onChange={(e) => setQ(e.target.value)} dir="auto" /></label>
      {opts.map((o, i) => (
        <label key={i} className="fld"><span>{t('qtrAnswer').replace('{n}', i + 1)}</span>
          <input value={o} maxLength={300} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? e.target.value : x)))} dir="auto" /></label>
      ))}
      <label className="fld"><span>{t('qtrExplanation')}</span><textarea rows={2} value={ex} maxLength={1000} onChange={(e) => setEx(e.target.value)} dir="auto" /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="panel-actions">
        <button type="submit" className="btn" disabled={busy}>{t('qtrSave')}</button>
        <button type="button" className="btn ghost" onClick={onCancel}>{t('qtrCancel')}</button>
      </div>
    </form>
  );
}

function TrCard({ tr, src, t, call, onChange }) {
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const patch = async (body) => {
    setBusy(true); setErr(null);
    const r = await call(`/studio/quiz/translations/${tr.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setErr(r.data?.error || t('errGeneric')); return false; }
    onChange(); return true;
  };
  const del = async () => {
    if (!window.confirm(t('qtrDeleteAsk'))) return;
    setBusy(true);
    const r = await call(`/studio/quiz/translations/${tr.id}`, { method: 'DELETE' });
    setBusy(false);
    if (r.ok) onChange(); else setErr(r.data?.error || t('errGeneric'));
  };
  const correct = src ? src.correctIndex : -1;
  return (
    <article className={`qz-card${tr.status === 'approved' ? ' approved' : ''}`} data-testid="qtr-card">
      {src && <p className="meta small qtr-src" dir="auto">{t('qtrOriginal')} : {src.question}</p>}
      {edit ? (
        <TrForm tr={tr} t={t} busy={busy} error={err} onCancel={() => { setEdit(false); setErr(null); }}
          onSave={async (b) => { if (await patch(b)) setEdit(false); }} />
      ) : (
        <>
          <p className="qz-q" lang={tr.lang} dir="auto"><b>{tr.question}</b></p>
          <ol className="qz-opts" lang={tr.lang} dir="auto">
            {tr.options.map((o, i) => <li key={i} className={i === correct ? 'qz-ok' : undefined}>{o}{i === correct ? ` ✓` : ''}</li>)}
          </ol>
          {tr.explanation && <p className="meta small" lang={tr.lang} dir="auto">{tr.explanation}</p>}
          <p className="qtr-tags">
            <span className={`chip${tr.status === 'approved' ? ' ok' : ''}`}>{t(`qtrSt_${tr.status}`)}</span>
            {tr.stale && <span className="chip warn">{t('qtrStale')}</span>}
            <span className="chip">{tr.origin === 'ai' ? t('qtrAi') : t('qtrManual')}</span>
          </p>
          {err && <p className="error" role="alert">{err}</p>}
          <div className="panel-actions">
            {tr.status !== 'approved' && <button type="button" className="btn" disabled={busy} onClick={() => patch({ status: 'approved' })}>{t('qtrApprove')}</button>}
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setEdit(true)}>{t('qtrEdit')}</button>
            {tr.status !== 'rejected' && <button type="button" className="btn ghost" disabled={busy} onClick={() => patch({ status: 'rejected' })}>{t('qtrReject')}</button>}
            <button type="button" className="btn ghost danger" disabled={busy} onClick={del}>{t('qtrDelete')}</button>
          </div>
        </>
      )}
    </article>
  );
}

export default function QuizTranslations({ id, d, t, call, reload }) {
  const { locale } = useApp();
  const [msg, setMsg] = useState(null);
  const [lang, setLang] = useState(null);
  const langs = d.trLangs || [];
  useEffect(() => { if (!lang || !langs.includes(lang)) setLang(langs[0] || null); }, [langs.join(','), lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const running = (d.trJobs || []).some((j) => ['pending', 'processing'].includes(j.status));
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(reload, 4000);
    return () => clearInterval(timer);
  }, [running, reload]);
  if (!langs.length) return null;
  const byId = new Map((d.questions || []).map((q) => [q.id, q]));
  const job = (d.trJobs || []).find((j) => j.lang === lang);
  const list = (d.translations || []).filter((x) => x.lang === lang && byId.get(x.questionId)?.status === 'approved');
  const approvedSrc = (d.questions || []).filter((q) => q.status === 'approved' && String(q.lang || '').toLowerCase().split('-')[0] !== lang);
  const done = list.filter((x) => x.status === 'approved').length;
  const translate = async () => {
    setMsg(null);
    const r = await call(`/talks/${id}/studio/quiz/translate`, { method: 'POST', body: JSON.stringify({ lang }) });
    if (!r.ok) setMsg({ ok: false, text: r.data?.error || t('errGeneric') });
    reload();
  };
  const busyLang = job && ['pending', 'processing'].includes(job.status);
  return (
    <section className="panel" aria-labelledby="qtr-h" data-testid="quiz-translations">
      <h2 id="qtr-h" className="panel-title">{t('qtrTitle')}</h2>
      <p className="meta small">{t('qtrHelp')}</p>
      <div className="pills" role="tablist" aria-label={t('qtrLangs')}>
        {langs.map((l) => (
          <button key={l} type="button" role="tab" aria-selected={l === lang} className={l === lang ? 'pill on' : 'pill'} onClick={() => setLang(l)}>{langName(l, locale)}</button>
        ))}
      </div>
      {lang && (
        <>
          <p className="meta small" role="status">{t('qtrCount').replace('{a}', done).replace('{n}', approvedSrc.length)}</p>
          <div className="qz-gen">
            <button type="button" className="btn" disabled={busyLang} onClick={translate}>
              {busyLang ? t('qtrRunning') : list.length ? t('qtrRetranslate').replace('{l}', langName(lang, locale)) : t('qtrTranslate').replace('{l}', langName(lang, locale))}
            </button>
          </div>
          {job?.status === 'ready' && <p className="meta small" role="status">{t('qtrJobDone').replace('{n}', job.produced)}</p>}
          {job?.status === 'failed' && <p className="error" role="alert">{t('qtrJobFail').replace('{e}', job.error || '')}</p>}
          {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="alert">{msg.text}</p>}
          {list.map((tr) => <TrCard key={tr.id} tr={tr} src={byId.get(tr.questionId)} t={t} call={call} onChange={reload} />)}
          <p className="meta small">{t('qtrKidsNote')}</p>
        </>
      )}
    </section>
  );
}
