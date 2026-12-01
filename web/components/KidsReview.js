'use client';
// Administration → « Kids & familles » → Validation (migration 141). Un contenu nouveau ou modifié reste invisible des enfants
// tant qu'il n'a pas été validé ici. L'administrateur voit TOUT ce que l'enfant verra ou entendra, puis « Valider » ou « Masquer ».
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { langName } from './Transcript';

const KINDS = ['talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge', 'game', 'voyage', 'adventure'];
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
  if (kind === 'tquiz') {
    const src = (x) => Object.entries(x || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
    return (<>
      <p className="meta">{t('kvrQuizLang').replace('{l}', langName(c.lang, locale))} · {t('kvrYears').replace('{b}', c.band)}</p>
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrTqIntro')} value={c.intro} /><Text label={t('kvrTqAdult')} value={c.adultHelp} />
      <Text label={t('kvrTqNature')} value={c.nature} /><Text label={t('kvrTqSource')} value={src(c.source)} />
      <ol className="kr-quiz">{c.questions.map((q, i) => (
        <li key={i}>
          <p dir="auto" lang={c.lang}><strong>{q.question}</strong></p>
          <ul>{q.choices.map((o, j) => <li key={j} dir="auto" className={j === q.correct ? 'kr-good' : ''}>{j === q.correct ? '✓ ' : ''}{o}</li>)}</ul>
          {q.explanation && <p dir="auto" className="meta">{q.explanation}</p>}
          <p className="meta" dir="auto">{[q.nature, src(q.source)].filter(Boolean).join(' — ')}</p>
        </li>))}</ol>
      <p className="meta">{t('kvrTqHelp')}</p>
    </>);
  }
  if (kind === 'challenge') {
    const src = (x) => Object.entries(x || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
    return (<>
      <p className="meta">{t('kvrQuizLang').replace('{l}', langName(c.lang, locale))} · {t('kvrYears').replace('{b}', c.band)} · {c.month ? t('kvrChMonth').replace('{m}', c.month) : t('kvrChAllYear')}</p>
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrTqIntro')} value={c.instruction} />
      <div className="kr-field"><span>{t('kvrChSteps')}</span><ol>{c.steps.map((x, i) => <li key={i} dir="auto" lang={c.lang}>{x}</li>)}</ol></div>
      <Text label={t('kvrTqAdult')} value={c.adultHelp} /><Text label={t('kvrChCalendar')} value={c.calendar} />
      <Text label={t('kvrTqNature')} value={c.nature} /><Text label={t('kvrTqSource')} value={src(c.source)} />
      <p className="meta">{t('kvrChHelp')}</p>
    </>);
  }
  if (kind === 'adventure') {
    return (<>
      <Text label={t('kvrAdvUrl')} value={c.url} /><Text label={t('kvrAdvVersion')} value={c.version} />
      <p className="meta">{t('kvrAdvHelp')}</p>
    </>);
  }
  if (kind === 'voyage') {
    const src = (x) => Object.entries(x || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
    return (<>
      <p className="meta">{t('kvrQuizLang').replace('{l}', langName(c.lang, locale))} · {c.story} · {t('kvyStep').replace('{n}', c.step)} · {c.bands.map((b) => t('kvrYears').replace('{b}', b)).join(', ')}</p>
      <Text label={t('kvrFTitle')} value={c.title} /><Text label="" value={c.subtitle} /><Text label={t('kvrGmDuration')} value={c.duration} />
      <Text label={t('kvrVyOpen')} value={c.opening} /><Text label={t('kvrVyAccount')} value={c.account} />
      {c.byAge.map((a) => (
        <div className="kr-field" key={a.band}><span>{t('kvrVyAge').replace('{b}', a.band)}</span>
          <p dir="auto" lang={c.lang}>{a.lecture}</p>
          {(a.questions || []).length > 0 && <ul>{a.questions.map((x, i) => <li key={i} dir="auto" lang={c.lang}>{x}</li>)}</ul>}
          <p dir="auto" lang={c.lang}>{a.activite}</p></div>))}
      <div className="kr-field"><span>{t('kvrVyTasks')}</span><ul>{c.tasks.map((x, i) => <li key={i} dir="auto" lang={c.lang}>{x.task} <em>{x.mode}</em> <small>{src(x.source)}</small></li>)}</ul></div>
      <div className="kr-field"><span>{t('kvrVyQuestions')}</span>
        <ol className="kr-quiz">{c.questions.map((q) => (
          <li key={q.key} dir="auto" lang={c.lang}><strong>{q.question}</strong>
            <ul>{q.choices.map((x, i) => <li key={i}>{i === q.correct ? '✓ ' : ''}{x}</li>)}</ul>
            <p>{q.explanation}</p><p className="meta">{src(q.source)}</p></li>))}</ol></div>
      <Text label={t('kvrVyClose')} value={c.closing} /><Text label={t('kvrVyGeo')} value={c.geography} />
      <Text label={t('kvrVyCites')} value={c.citations.map((x) => `${x.sourate}:${x.verset} — ${x.texte_arabe || '(texte arabe non livré)'} — ${x.traduction_fr_exacte || '(traduction non livrée)'} — ${x.statut || ''}`).join('\n')} />
      <Text label={t('kvrTqNature')} value={c.nature} /><Text label={t('kvrTqSource')} value={src(c.source)} />
      <p className="meta">{t('kvrVyHelp')}</p>
    </>);
  }
  if (kind === 'game') {
    const src = (x) => Object.entries(x || {}).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
    return (<>
      <p className="meta">{t('kvrQuizLang').replace('{l}', langName(c.lang, locale))} · {t('kvrYears').replace('{b}', c.band)}</p>
      <Text label={t('kvrFTitle')} value={c.title} /><Text label={t('kvrGmPlayers')} value={c.players} /><Text label={t('kvrGmDuration')} value={c.duration} />
      <Text label={t('kvrGmMaterials')} value={c.materials.join(' · ')} />
      <div className="kr-field"><span>{t('kvrGmRules')}</span><ol>{c.rules.map((x, i) => <li key={i} dir="auto" lang={c.lang}>{x}</li>)}</ol></div>
      <Text label={t('kvrTqNature')} value={c.nature} /><Text label={t('kvrTqSource')} value={src(c.source)} />
      <div className="kr-field"><span>{t('kvrGmCards')} ({c.cards.length})</span>
        <ol className="kr-quiz">{c.cards.map((k, i) => (
          <li key={i} dir="auto" lang={c.lang}>
            {Object.entries(k.fields).map(([f, v]) => <p key={f}><strong>{f}</strong> : {Array.isArray(v) ? v.join(' · ') : String(v)}</p>)}
            <p className="meta">{[k.group, k.nature, src(k.source)].filter(Boolean).join(' — ')}</p>
          </li>))}</ol></div>
      <p className="meta">{t('kvrGmHelp')}</p>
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
      {d?.items?.length > 0 && (
        <div className="kr-bar kr-batch" role="group" aria-label={t('kvrBatchBar')}>
          <label className="kr-all"><input type="checkbox" checked={allOnPage} onChange={toggleAll} disabled={working} /> {t('kvrSelAll')}</label>
          <span className="meta" aria-live="polite">{t('kvrSelCount').replace('{n}', sel.size)}</span>
          {state !== 'approved' && <button type="button" className="btn" disabled={working || !sel.size} onClick={() => runBatch('approve', false)}>{t('kvrBatchApprove')}</button>}
          {state !== 'pending' && <button type="button" className="btn ghost" disabled={working || !sel.size} onClick={() => runBatch('hide', false)}>{t('kvrBatchHide')}</button>}
          <button type="button" className="btn ghost" disabled={working || !sel.size} onClick={() => runBatch('delete', false)}>{t('kvrBatchDelete')}</button>
          {state !== 'approved' && d.total > 1 && <button type="button" className="btn ghost" disabled={working} onClick={() => runBatch('approve', true)}>{t('kvrBatchApproveAll').replace('{n}', d.total)}</button>}
        </div>)}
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

// Réglage de la grande aventure : adresse du dossier du jeu et version. Tout changement la remet « à valider ».
function AdventureConfig({ onDone }) {
  const { call, t } = useApp();
  const [f, setF] = useState({ url: '', version: '' });
  const [msg, setMsg] = useState(null);
  useEffect(() => { call('/admin/kids/adventure').then((r) => { if (r.ok) setF({ url: r.data.url, version: r.data.version }); }); }, [call]);
  const save = async (e) => {
    e.preventDefault(); setMsg(null);
    const r = await call('/admin/kids/adventure', { method: 'PUT', body: JSON.stringify(f) });
    setMsg(r.ok ? { ok: t('kvrAdvSaved') } : { err: r.data?.error || t('kvrTqErr') });
    if (r.ok) onDone?.();
  };
  return (
    <form className="kr-import" onSubmit={save}>
      <h3>{t('kvrAdvTitle')}</h3>
      <label>{t('kvrAdvUrl')} <input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="/aventure/index.html" maxLength={140} dir="ltr" /></label>
      <label>{t('kvrAdvVersion')} <input value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} placeholder="0.1.0" maxLength={30} dir="ltr" /></label>
      <button type="submit" className="btn ghost">{t('kvrAdvSave')}</button>
      {msg?.ok && <p className="meta" role="status">{msg.ok}</p>}{msg?.err && <p className="error" role="alert">{msg.err}</p>}
    </form>
  );
}

// Import des fichiers JSON de ChatGPT (un quiz, ou un lot « elements »). Les quiz importés restent cachés des enfants jusqu'à validation.
function TQuizImport({ onDone }) {
  const { call, t } = useApp();
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setBusy(true); setMsg(null);
    const tot = { c: 0, u: 0, n: 0 }; const errs = [];
    // Un fichier après l'autre : un fichier refusé n'empêche pas les suivants.
    for (const f of files) {
      let body;
      try { body = JSON.parse(await f.text()); } catch { errs.push(`${f.name} : ${t('kvrTqBadJson')}`); continue; }
      // Le type de contenu se lit dans le fichier : « rubrique » du lot ou du premier élément.
      const rub = body?.rubrique || body?.elements?.[0]?.rubrique || body?.elements?.[0]?.questions?.[0]?.rubrique || '';
      const path = rub === 'defis_du_mois' ? '/admin/kids/challenges/import' : rub === 'jeux_en_famille' ? '/admin/kids/games/import' : rub === 'grand_voyage' ? '/admin/kids/voyage/import' : '/admin/kids/tquizzes/import';
      const r = await call(path, { method: 'POST', body: JSON.stringify(body) });
      if (!r.ok) { errs.push(`${f.name} : ${r.data?.error || t('kvrTqErr')}`); continue; }
      tot.c += r.data.created; tot.u += r.data.updated; tot.n += r.data.unchanged;
    }
    setBusy(false);
    setMsg({ ok: files.length > errs.length ? t('kvrTqDone').replace('{c}', tot.c).replace('{u}', tot.u).replace('{n}', tot.n) : '', errs });
    onDone?.();
  };
  return (
    <div className="kr-import">
      <label className="btn ghost">
        {busy ? t('kvrLoading') : t('kvrTqImport')}
        <input type="file" accept="application/json,.json" multiple onChange={pick} disabled={busy} hidden />
      </label>
      <span className="meta">{t('kvrTqImportHelp')}</span>
      {msg?.ok && <p className="kr-done" role="status">{msg.ok}</p>}
      {msg?.errs?.length > 0 && <ul className="error" role="alert">{msg.errs.map((m) => <li key={m} dir="auto">{m}</li>)}</ul>}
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
  const [sel, setSel] = useState(() => new Set());
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    const r = await call(`/admin/kids/review?state=${state}&page=${page}${kind ? `&kind=${kind}` : ''}`);
    if (!r.ok) { setD({ error: 'kvrLoadErr' }); return; }
    onCounts?.(r.data.counts);
    const last = Math.max(1, Math.ceil(r.data.total / r.data.pageSize));
    if (page > last) { setPage(last); return; }
    setD(r.data);
  }, [call, state, kind, page, onCounts]);
  useEffect(() => { load(); }, [load]);

  const keyOf = (it) => `${it.kind}:${it.id}:${it.lang}`;
  const toggle = (it) => setSel((cur) => { const n = new Set(cur); const k = keyOf(it); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const allOnPage = !!d?.items?.length && d.items.every((it) => sel.has(keyOf(it)));
  const toggleAll = () => setSel(allOnPage ? new Set() : new Set(d.items.map(keyOf)));
  // Action en lot : sur la sélection, ou sur tout ce que filtre l'écran. Toujours une confirmation avant d'agir.
  const runBatch = async (action, whole) => {
    const n = whole ? d.total : sel.size;
    if (!n || !window.confirm(t(`kvrBatchAsk_${action}`).replace('{n}', n))) return;
    const body = whole ? { action, filter: { state, ...(kind ? { kind } : {}) } } : { action, items: d.items.filter((it) => sel.has(keyOf(it))).map(({ kind: k, id, lang }) => ({ kind: k, id, lang })) };
    setWorking(true); setDone('');
    const r = await call('/admin/kids/review/batch', { method: 'POST', body: JSON.stringify(body) });
    setWorking(false); setSel(new Set());
    if (!r.ok) { setDone('kvrActErr'); load(); return; }
    const x = r.data;
    setDone({ key: `kvrBatchDone_${action}`, n: x.approved ?? x.hidden ?? x.deleted ?? 0, total: x.total, changed: x.changed || 0 });
    load();
  };
  const doneText = typeof done === 'object' && done ? t(done.key).replace('{n}', done.n).replace('{t}', done.total) + (done.changed ? ` ${t('kvrBatchChanged').replace('{c}', done.changed)}` : '') : done ? t(done) : '';

  if (open) return <Detail target={open} onBack={() => { setOpen(null); load(); }} onDone={(m) => { setDone(m); setOpen(null); load(); }} />;
  const pick = (fn) => (v) => { fn(v); setPage(1); setD(null); setDone(''); setSel(new Set()); };
  const pages = d?.pageSize ? Math.ceil(d.total / d.pageSize) : 1;
  return (
    <div>
      <p className="meta">{t('kvrIntro')}</p>
      <TQuizImport onDone={() => { setPage(1); setState('pending'); load(); }} />
      <AdventureConfig onDone={() => { setPage(1); setState('pending'); load(); }} />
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
      {doneText && <p className="kr-done" role="status">{doneText}</p>}
      {!d ? <p className="meta">{t('kvrLoading')}</p> : d.error ? <p className="error">{t(d.error)}</p> : d.items.length === 0 ? <p className="meta">{t('kvrEmpty')}</p> : (
        <ul className="kr-list">
          {d.items.map((it) => (
            <li key={`${it.kind}:${it.id}:${it.lang}`} className="kr-row">
              <input type="checkbox" className="kr-check" checked={sel.has(keyOf(it))} onChange={() => toggle(it)} disabled={working} aria-label={`${t('kvrSelect')} : ${it.title}`} />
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
