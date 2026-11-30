'use client';
// Administration → « Kids & familles » → Validation (migration 141). Un contenu nouveau ou modifié reste invisible des enfants
// tant qu'il n'a pas été validé ici. L'administrateur voit TOUT ce que l'enfant verra ou entendra, puis « Valider » ou « Masquer ».
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';

const KIND = { talk: 'Vidéo', quiz: 'Quiz', subs: 'Sous-titres', story: 'Histoire du soir', short: 'Short', series: 'Série' };
const STATES = [['pending', 'À valider'], ['legacy', 'Déjà en ligne, à relire'], ['approved', 'Validés']];
const REASON = { new: 'Nouveau', changed: 'Modifié', withdrawn: 'Masqué par un administrateur' };
const LANG = { fr: 'Français', ar: 'Arabe', en: 'Anglais' };
const langName = (l) => LANG[l] || l.toUpperCase();
const when = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '');

const status = (it) => (it.state === 'approved' ? ['ok', 'Validé, visible des enfants'] : it.state === 'legacy' ? ['wait', 'Visible des enfants, à relire']
  : ['no', `Caché aux enfants : ${(REASON[it.reason] || 'à valider').toLowerCase()}`]);

function videoLink(c) {
  if (c.source === 'youtube') return `https://www.youtube.com/watch?v=${encodeURIComponent(c.video_ref)}`;
  if (c.source === 'vimeo') return `https://vimeo.com/${encodeURIComponent(c.video_ref)}`;
  if (c.source === 'dailymotion') return `https://www.dailymotion.com/video/${encodeURIComponent(c.video_ref)}`;
  return null;
}

// Les textes du contenu sont affichés avec dir="auto" : l'arabe se lit de droite à gauche.
const Text = ({ label, value }) => (value ? <div className="kr-field"><span>{label}</span><p dir="auto">{value}</p></div> : null);
const Bands = ({ bands, empty = 'aucune' }) => <Text label="Tranches d’âge" value={bands?.length ? bands.map((b) => `${b} ans`).join(', ') : empty} />;
const Img = ({ src, label }) => (src ? <figure className="kr-img"><img src={src} alt={label} /><figcaption>{label}</figcaption></figure> : null);

function Content({ kind, id, c }) {
  if (kind === 'talk') {
    const ext = videoLink(c);
    return (<>
      <Img src={c.posterUrl} label="Image affichée" />
      <Text label="Titre" value={c.title} /><Text label="Intervenant" value={c.speaker} /><Text label="Description" value={c.description || '(aucune)'} />
      <Bands bands={c.bands} />
      <p className="kr-links">
        <Link className="btn ghost" href={`/talks/${id}`} target="_blank">Regarder la vidéo sur le site</Link>
        {ext && <a className="btn ghost" href={ext} target="_blank" rel="noopener noreferrer">Voir la source ({c.source})</a>}
      </p>
      <p className="meta">Regardez la vidéo en entier (image et son). Le quiz et chaque langue de sous-titres se valident séparément.</p>
    </>);
  }
  if (kind === 'quiz') {
    return (<ol className="kr-quiz">{c.questions.map((q, i) => (
      <li key={i}>
        <p dir="auto" lang={q.lang}><strong>{q.question}</strong> <span className="chip">{langName(q.lang)}</span></p>
        <ul>{q.options.map((o, j) => <li key={j} dir="auto" className={j === q.correct_index ? 'kr-good' : ''}>{j === q.correct_index ? '✓ ' : ''}{o}</li>)}</ul>
        {q.explanation && <p dir="auto" className="meta">{q.explanation}</p>}
      </li>))}</ol>);
  }
  if (kind === 'subs') {
    return (<>
      <p className="meta">{c.lines.length} lignes. Lisez-les toutes avant de valider.</p>
      <ol className="kr-lines">{c.lines.map((l, i) => <li key={i} dir="auto">{l}</li>)}</ol>
      <p><Link className="btn ghost" href={`/talks/${id}`} target="_blank">Ouvrir la vidéo</Link></p>
    </>);
  }
  if (kind === 'story') {
    return (<>
      <Img src={c.coverUrl} label="Couverture" />
      <Text label="Titre" value={c.title} /><Text label="Conteur" value={c.narrator} /><Text label="Auteur" value={c.author} /><Text label="Description" value={c.description} />
      {c.chapters.map((ch, i) => (
        <div className="kr-audio" key={i}>
          <p dir="auto">{i + 1}. {ch.title}</p>
          {ch.audioUrl ? <audio controls preload="none" src={ch.audioUrl} /> : <p className="error">Fichier audio indisponible.</p>}
        </div>))}
      <p className="meta">Écoutez chaque chapitre avant de valider.</p>
    </>);
  }
  if (kind === 'short') {
    return (<>
      {c.play === 'youtube'
        ? <div className="kr-short"><iframe title="Short" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(c.video_ref)}?rel=0&playsinline=1`} allow="encrypted-media; fullscreen" allowFullScreen /></div>
        : c.videoUrl ? <video className="kr-video" controls preload="metadata" src={c.videoUrl} poster={c.posterUrl || undefined} /> : <p className="error">Fichier vidéo indisponible.</p>}
      <Img src={c.posterUrl} label="Image affichée" />
      <Text label="Titre" value={c.title} /><Text label="Auteur" value={c.author} /><Text label="Description" value={c.description} />
      <Bands bands={c.bands} empty="toutes" />
    </>);
  }
  return (<>
    <Img src={c.posterUrl} label="Affiche" /><Img src={c.coverUrl} label="Bannière" />
    <Text label="Titre" value={c.title} /><Text label="Intervenant" value={c.speaker} /><Text label="Description" value={c.description} />
    {c.seasons.filter(Boolean).length > 0 && <Text label="Saisons" value={c.seasons.filter(Boolean).join(' · ')} />}
    <Bands bands={c.bands} empty="celles des épisodes" />
    <p className="meta">Chaque épisode doit aussi être validé (type « Vidéo »).</p>
  </>);
}

function Detail({ target, onBack, onDone }) {
  const { call } = useApp();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const path = `/admin/kids/review/${target.kind}/${target.id}`;
  const load = useCallback(async () => {
    setD(null);
    const r = await call(`${path}?lang=${encodeURIComponent(target.lang)}`);
    setD(r.ok ? r.data : { error: r.data?.error || 'Chargement impossible.' });
  }, [call, path, target.lang]);
  useEffect(() => { load(); top.current?.scrollIntoView({ block: 'nearest' }); }, [load]);

  const act = async (what) => {
    setBusy(true); setMsg('');
    const r = await call(`${path}/${what}`, { method: 'POST', body: JSON.stringify(what === 'approve' ? { lang: target.lang, fingerprint: d.fingerprint } : { lang: target.lang }) });
    setBusy(false);
    if (r.ok) { onDone(what === 'approve' ? 'Contenu validé : il est visible des enfants.' : 'Contenu masqué aux enfants.'); return; }
    setMsg(r.data?.error || 'Action impossible.');
    if (r.data?.code === 'changed') load();
  };

  const it = d?.item;
  const [tone, label] = it ? status(it) : ['', ''];
  return (
    <div className="kr-detail" ref={top}>
      <button type="button" className="btn ghost" onClick={onBack}>← Retour à la liste</button>
      <h2>{KIND[target.kind]}{target.lang ? ` · ${langName(target.lang)}` : ''}</h2>
      {msg && <p className="error" role="alert">{msg}</p>}
      {!d ? <p className="meta">Chargement…</p> : d.error ? <p className="error">{d.error}</p> : (<>
        <p><span className={`kr-state kr-${tone}`}>{label}</span></p>
        {!it.online && <p className="meta">Ce contenu n’est pas en ligne pour l’instant (brouillon ou publication programmée).</p>}
        <Content kind={target.kind} id={target.id} c={d.content} />
        <div className="kr-actions">
          {it.state !== 'approved' && <button type="button" className="btn" disabled={busy} onClick={() => act('approve')}>Valider pour les enfants</button>}
          {!(it.state === 'pending' && it.reason === 'withdrawn') && <button type="button" className="btn danger" disabled={busy} onClick={() => act('hide')}>Masquer aux enfants</button>}
        </div>
      </>)}
    </div>
  );
}

export default function KidsReview({ onCounts }) {
  const { call } = useApp();
  const [state, setState] = useState('pending');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState('');

  const load = useCallback(async () => {
    const r = await call(`/admin/kids/review?state=${state}&page=${page}${kind ? `&kind=${kind}` : ''}`);
    if (!r.ok) { setD({ error: r.data?.error || 'Chargement impossible.' }); return; }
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
      <p className="meta">Un contenu nouveau ou modifié reste caché aux enfants tant qu’il n’est pas validé ici. La vidéo, son quiz et chaque langue de sous-titres se valident séparément. Les contenus déjà en ligne à l’installation restent visibles : relisez-les à votre rythme.</p>
      <div className="kr-bar" role="group" aria-label="État">
        {STATES.map(([id, label]) => (
          <button key={id} type="button" className={`btn ${state === id ? '' : 'ghost'}`} aria-pressed={state === id} onClick={() => pick(setState)(id)}>
            {label}{d?.counts ? ` (${d.counts[id]})` : ''}
          </button>))}
        <select aria-label="Type de contenu" value={kind} onChange={(e) => pick(setKind)(e.target.value)}>
          <option value="">Tous les types</option>
          {Object.entries(KIND).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {done && <p className="kr-done" role="status">{done}</p>}
      {!d ? <p className="meta">Chargement…</p> : d.error ? <p className="error">{d.error}</p> : d.items.length === 0 ? <p className="meta">Rien dans cette liste.</p> : (
        <ul className="kr-list">
          {d.items.map((it) => (
            <li key={`${it.kind}:${it.id}:${it.lang}`}>
              <button type="button" onClick={() => { setDone(''); setOpen(it); }}>
                <strong dir="auto">{it.title}</strong>
                <span>
                  <span className="chip">{KIND[it.kind]}{it.lang ? ` · ${langName(it.lang)}` : ''}</span>
                  {state === 'pending' && <span className="chip">{REASON[it.reason] || 'Nouveau'}{it.changedAt ? ` · ${when(it.changedAt)}` : ''}</span>}
                  {state === 'approved' && it.reviewedAt && <span className="chip">le {when(it.reviewedAt)}</span>}
                  {!it.online && <span className="chip">pas en ligne</span>}
                </span>
              </button>
            </li>))}
        </ul>)}
      {pages > 1 && (
        <div className="kr-bar">
          <button type="button" className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button>
          <span className="meta">Page {page} / {pages}</span>
          <button type="button" className="btn ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</button>
        </div>)}
    </div>
  );
}
