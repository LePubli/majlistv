'use client';
// Administration → « Kids & familles » → Validation (migration 141). Un contenu nouveau ou modifié reste invisible des enfants
// tant qu'il n'a pas été validé ici. L'administrateur voit TOUT ce que l'enfant verra ou entendra, puis « Valider » ou « Masquer ».
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { langName } from './Transcript';

const KINDS = ['talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe'];
const STATES = [['pending', 'kvrStPending'], ['legacy', 'kvrStLegacy'], ['approved', 'kvrStApproved']];
const when = (d, locale) => (d ? new Date(d).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : '');
const reasonKey = (r) => `kvrR_${r || 'new'}`;

const status = (it, t) => (it.state === 'approved' ? ['ok', t('kvrOkVisible')] : it.state === 'legacy' ? ['wait', t('kvrOkLegacy')]
  : ['no', t('kvrHidden').replace('{r}', t(reasonKey(it.reason)))]);

function videoLink(c) {
  if (c.source === 'youtube') return `https://www.youtube.com/watch?v=${encodeURIComponent(c.video_ref)}`;
  if (c.source === 'vimeo') return `https://vimeo.com/${encodeURIComponent(c.video_ref)}`;
  if (c.source === 'dailymotion') return `https://www.dailymotion.com/video/${encodeURIComponent(c.video_ref)}`;
  return null;
}

// Les textes du contenu sont affichés avec dir="auto" : l'arabe se lit de droite à gauche.
const Text = ({ label, value }) => (value ? <div className="kr-field"><span>{label}</span><p dir="auto">{value}</p></div> : null);
const Bands = ({ bands, empty = 'kvrBandsNone', t }) => <Text label={t('kvrFBands')} value={bands?.length ? bands.map((b) => t('kvrYears').replace('{b}', b)).join(' · ') : t(empty)} />;
const Img = ({ src, label }) => (src ? <figure className="kr-img"><img src={src} alt={label} /><figcaption>{label}</figcaption></figure> : null);

function Content({ kind, id, c, t, locale }) {
  if (kind === 'talk') {
    const ext = videoLink(c);
    return (<>
      <Img src={c.posterUrl} label={t('kvrImgShown')} />
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrFSpeaker')} value={c.speaker} /><Text label={t('kvrFDesc')} value={c.description || t('kvrNone')} />
      <Bands bands={c.bands} t={t} />
      <p className="kr-links">
        <Link className="btn ghost" href={`/talks/${id}`} target="_blank">{t('kvrWatch')}</Link>
        {ext && <a className="btn ghost" href={ext} target="_blank" rel="noopener noreferrer">{t('kvrSource').replace('{s}', c.source)}</a>}
      </p>
      <p className="meta">{t('kvrTalkHelp')}</p>
      {c.source === 'dailymotion' ? <p className="kdw-warn">{t('kvrDmWarn')}</p> : ext && <p className="kdw-warn">{t('kvrExtWarn')}</p>}
    </>);
  }
  if (kind === 'quiz') {
    return (<>
      <p className="meta">{t('kvrQuizLang').replace('{l}', langName(c.lang, locale))}</p>
      <ol className="kr-quiz">{c.questions.map((q, i) => (
      <li key={i}>
        <p dir="auto" lang={c.lang}><strong>{q.question}</strong></p>
        <ul>{q.options.map((o, j) => <li key={j} dir="auto" className={j === q.correct_index ? 'kr-good' : ''}>{j === q.correct_index ? '✓ ' : ''}{o}</li>)}</ul>
        {q.explanation && <p dir="auto" className="meta">{q.explanation}</p>}
      </li>))}</ol>
    </>);
  }
  if (kind === 'subs') {
    return (<>
      <p className="meta">{t('kvrLinesHelp').replace('{n}', c.lines.length)}</p>
      <ol className="kr-lines">{c.lines.map((l, i) => <li key={i} dir="auto">{l}</li>)}</ol>
      <p><Link className="btn ghost" href={`/talks/${id}`} target="_blank">{t('kvrOpenVideo')}</Link></p>
    </>);
  }
  if (kind === 'story') {
    return (<>
      <Img src={c.coverUrl} label={t('kvrCover')} />
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrFNarrator')} value={c.narrator} /><Text label={t('kvrFAuthor')} value={c.author} /><Text label={t('kvrFDesc')} value={c.description} />
      {c.chapters.map((ch, i) => (
        <div className="kr-audio" key={i}>
          <p dir="auto">{i + 1}. {ch.title}</p>
          {ch.audioUrl ? <audio controls preload="none" src={ch.audioUrl} /> : <p className="error">{t('kvrNoAudio')}</p>}
        </div>))}
      <p className="meta">{t('kvrListen')}</p>
    </>);
  }
  if (kind === 'short') {
    return (<>
      {c.play === 'youtube'
        ? <div className="kr-short"><iframe title="Short" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(c.video_ref)}?rel=0&playsinline=1`} allow="encrypted-media; fullscreen" allowFullScreen /></div>
        : c.videoUrl ? <video className="kr-video" controls preload="metadata" src={c.videoUrl} poster={c.posterUrl || undefined} /> : <p className="error">{t('kvrNoVideo')}</p>}
      <Img src={c.posterUrl} label={t('kvrImgShown')} />
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrFAuthor')} value={c.author} /><Text label={t('kvrFDesc')} value={c.description} />
      <Bands bands={c.bands} empty="krBandsAll" t={t} />
    </>);
  }
  if (kind === 'collection') {
    return (<>
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrFDesc')} value={c.description || t('kvrNone')} />
      <p className="meta">{t('kvrCollHelp')}</p>
    </>);
  }
  if (kind === 'universe') {
    return (<>
      <Img src={c.image} label={t('kvrImgShown')} />
      <Text label={t('kvrFIcon')} value={c.icon} /><Text label={t('kvrFNameFr')} value={c.name} /><Text label={t('kvrFNameEn')} value={c.name_en} /><Text label={t('kvrFNameAr')} value={c.name_ar} />
      <Text label={t('kvrFParent')} value={c.parent} />
      <p className="meta">{t('kvrUniHelp')}</p>
    </>);
  }
  return (<>
    <Img src={c.posterUrl} label={t('kvrPoster')} /><Img src={c.coverUrl} label={t('kvrBanner')} />
    <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrFSpeaker')} value={c.speaker} /><Text label={t('kvrFDesc')} value={c.description} />
    {c.seasons.filter(Boolean).length > 0 && <Text label={t('kvrFSeasons')} value={c.seasons.filter(Boolean).join(' · ')} />}
    <Bands bands={c.bands} empty="krBandsEps" t={t} />
    <p className="meta">{t('kvrEpisodes')}</p>
  </>);
}

function Detail({ target, onBack, onDone }) {
  const { call, t, locale } = useApp();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const path = `/admin/kids/review/${target.kind}/${target.id}`;
  const load = useCallback(async () => {
    setD(null);
    const r = await call(`${path}?lang=${encodeURIComponent(target.lang)}`);
    setD(r.ok ? r.data : { error: 'kvrLoadErr' });
  }, [call, path, target.lang]);
  useEffect(() => { load(); top.current?.scrollIntoView({ block: 'nearest' }); }, [load]);

  const act = async (what) => {
    setBusy(true); setMsg('');
    const r = await call(`${path}/${what}`, { method: 'POST', body: JSON.stringify(what === 'approve' ? { lang: target.lang, fingerprint: d.fingerprint } : { lang: target.lang }) });
    setBusy(false);
    if (r.ok) { onDone(what === 'approve' ? 'kvrDoneOk' : 'kvrDoneHide'); return; }
    setMsg(r.data?.code === 'changed' ? 'kvrChangedErr' : 'kvrActErr');
    if (r.data?.code === 'changed') load();
  };

  const it = d?.item;
  const [tone, label] = it ? status(it, t) : ['', ''];
  return (
    <div className="kr-detail" ref={top}>
      <button type="button" className="btn ghost" onClick={onBack}><span className="kr-arrow" aria-hidden="true">←</span> {t('kvrBack')}</button>
      <h2>{t(`kvrK_${target.kind}`)}{target.lang ? ` · ${langName(target.lang, locale)}` : ''}</h2>
      {msg && <p className="error" role="alert">{t(msg)}</p>}
      {!d ? <p className="meta">{t('kvrLoading')}</p> : d.error ? <p className="error">{t(d.error)}</p> : (<>
        <p><span className={`kr-state kr-${tone}`}>{label}</span></p>
        {!it.online && <p className="meta">{t('kvrOffline')}</p>}
        <Content kind={target.kind} id={target.id} c={d.content} t={t} locale={locale} />
        <div className="kr-actions">
          {it.state !== 'approved' && <button type="button" className="btn" disabled={busy} onClick={() => act('approve')}>{t('kvrApprove')}</button>}
          {!(it.state === 'pending' && it.reason === 'withdrawn') && <button type="button" className="btn danger" disabled={busy} onClick={() => act('hide')}>{t('kvrHide')}</button>}
        </div>
      </>)}
    </div>
  );
}

export default function KidsReview({ onCounts }) {
  const { call, t, locale } = useApp();
  const [state, setState] = useState('pending');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState('');

  const load = useCallback(async () => {
    const r = await call(`/admin/kids/review?state=${state}&page=${page}${kind ? `&kind=${kind}` : ''}`);
    if (!r.ok) { setD({ error: 'kvrLoadErr' }); return; }
    onCounts?.(r.data.counts);
    const last = Math.max(1, Math.ceil(r.data.total / r.data.pageSize));
    if (page > last) { setPage(last); return; }
    setD(r.data);
  }, [call, state, kind, page, onCounts]);
  useEffect(() => { load(); }, [load]);

  if (open) return <Detail target={open} onBack={() => { setOpen(null); load(); }} onDone={(m) => { setDone(m); setOpen(null); load(); }} />;
  const pick = (fn) => (v) => { fn(v); setPage(1); setD(null); setDone(''); };
  const pages = d?.pageSize ? Math.ceil(d.total / d.pageSize) : 1;
  return (
    <div>
      <p className="meta">{t('kvrIntro')}</p>
      <div className="kr-bar" role="group" aria-label={t('kvrStates')}>
        {STATES.map(([id, key]) => (
          <button key={id} type="button" className={`btn ${state === id ? '' : 'ghost'}`} aria-pressed={state === id} onClick={() => pick(setState)(id)}>
            {t(key)}{d?.counts ? ` (${d.counts[id]})` : ''}
          </button>))}
        <select aria-label={t('kvrType')} value={kind} onChange={(e) => pick(setKind)(e.target.value)}>
          <option value="">{t('kvrAllTypes')}</option>
          {KINDS.map((id) => <option key={id} value={id}>{t(`kvrK_${id}`)}</option>)}
        </select>
      </div>
      {done && <p className="kr-done" role="status">{t(done)}</p>}
      {!d ? <p className="meta">{t('kvrLoading')}</p> : d.error ? <p className="error">{t(d.error)}</p> : d.items.length === 0 ? <p className="meta">{t('kvrEmpty')}</p> : (
        <ul className="kr-list">
          {d.items.map((it) => (
            <li key={`${it.kind}:${it.id}:${it.lang}`}>
              <button type="button" onClick={() => { setDone(''); setOpen(it); }}>
                <strong dir="auto">{it.title}</strong>
                <span>
                  <span className="chip">{t(`kvrK_${it.kind}`)}{it.lang ? ` · ${langName(it.lang, locale)}` : ''}</span>
                  {state === 'pending' && <span className="chip">{t(reasonKey(it.reason))}{it.changedAt ? ` · ${when(it.changedAt, locale)}` : ''}</span>}
                  {state === 'approved' && it.reviewedAt && <span className="chip">{t('kvrOnDate').replace('{d}', when(it.reviewedAt, locale))}</span>}
                  {!it.online && <span className="chip">{t('kvrOfflineChip')}</span>}
                </span>
              </button>
            </li>))}
        </ul>)}
      {pages > 1 && (
        <div className="kr-bar">
          <button type="button" className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('kvrPrev')}</button>
          <span className="meta">{t('kvrPageN').replace('{a}', page).replace('{b}', pages)}</span>
          <button type="button" className="btn ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t('kvrNext')}</button>
        </div>)}
    </div>
  );
}
