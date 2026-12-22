'use client';
// Admin → Quiz et actions : rattrapage des vidéos publiées à qui il manque un quiz ou des actions « Passer à l'action ».
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';

const NAMES = { quiz: 'Quiz', practice: "Actions « Passer à l'action »" };
const REVIEW = { quiz: '/studio/quiz', practice: '/studio/practice' };

export default function AiAutoAdmin() {
  const { call, t } = useApp();
  const [data, setData] = useState(null);
  const [kinds, setKinds] = useState({ quiz: true, practice: true });
  const [publication, setPublication] = useState('draft');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    const r = await call('/admin/ai-auto');
    if (r.ok) setData(r.data); else setMsg({ ok: false, text: r.data?.error || t('errGeneric') });
  }, [call, t]);
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [load]);

  if (!data) return msg ? <p className="error" role="alert">{msg.text}</p> : <p className="meta" role="status">Chargement…</p>;

  const list = Object.entries(data.kinds);
  const chosen = list.filter(([k, v]) => kinds[k] && v.enabled && v.ready > 0);
  const total = chosen.reduce((n, [, v]) => n + v.ready, 0);
  const waiting = list.reduce((n, [, v]) => n + v.queue.waiting, 0);

  const launch = async () => {
    const detail = chosen.map(([k, v]) => `${NAMES[k]} : ${v.ready} vidéo(s)`).join('\n');
    const mode = publication === 'published' ? 'publication automatique, SANS relecture' : 'à valider avant publication';
    if (!window.confirm(`Lancer ${total} génération(s) par IA (service payant) ?\n\n${detail}\n\nMode : ${mode}.`)) return;
    setBusy(true); setMsg(null);
    const r = await call('/admin/ai-auto', { method: 'POST', body: JSON.stringify({ kinds: chosen.map(([k]) => k), publication }) });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: 'Demandes enregistrées. Les vidéos sont traitées une par une.' } : { ok: false, text: r.data?.error || t('errGeneric') });
    load();
  };
  const cancel = async () => {
    setBusy(true);
    const r = await call('/admin/ai-auto/waiting', { method: 'DELETE' });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: `${r.data.cancelled} demande(s) annulée(s).` } : { ok: false, text: r.data?.error || t('errGeneric') });
    load();
  };

  return (
    <section className="ai-auto">
      {msg && <p className={msg.ok ? 'notice' : 'error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      <div className="ai-auto-grid">
        {list.map(([k, v]) => (
          <div key={k} className="ai-auto-card">
            <h2>{NAMES[k]}</h2>
            {!v.enabled && <p className="meta">Fonction coupée dans Admin → Fonctions.</p>}
            <dl>
              <dt>Vidéos sans rien, prêtes</dt><dd><b>{v.ready}</b></dd>
              <dt>Sans transcription</dt><dd>{v.noTranscript}</dd>
              <dt>Brouillons à relire</dt><dd>{v.toReview} {v.toReview > 0 && <Link href={REVIEW[k]}>Relire →</Link>}</dd>
              <dt>Déjà publiées</dt><dd>{v.published}</dd>
              <dt>En attente / en cours</dt><dd>{v.queue.waiting} / {v.queue.running}</dd>
              <dt>Terminées (24 h) / en échec</dt><dd>{v.queue.done} / {v.queue.failed}</dd>
            </dl>
          </div>
        ))}
      </div>

      <div className="ai-auto-card">
        <h2>Générer ce qui manque</h2>
        <div className="ai-auto-choices">
          {list.map(([k, v]) => (
            <label key={k} className="check">
              <input type="checkbox" checked={kinds[k] && v.enabled} disabled={!v.enabled} onChange={(e) => setKinds((x) => ({ ...x, [k]: e.target.checked }))} /> {NAMES[k]} ({v.ready})
            </label>
          ))}
        </div>
        <label>Après génération
          <select value={publication} onChange={(e) => setPublication(e.target.value)}>
            <option value="draft">Je valide avant publication</option>
            <option value="published">Publication automatique</option>
          </select>
        </label>
        {publication === 'published' && <p className="meta">Les propositions de l'IA seront visibles sans relecture humaine. Les quiz des vidéos Kids restent cachés aux enfants jusqu'à votre validation.</p>}
        <div className="studio-tools">
          <button type="button" className="btn" disabled={busy || !total} onClick={launch}>Lancer ({total})</button>
          {waiting > 0 && <button type="button" className="btn ghost" disabled={busy} onClick={cancel}>Annuler les {waiting} en attente</button>}
        </div>
        <p className="meta">Les vidéos qui ont déjà un brouillon ou des propositions validées ne sont pas regénérées. Le service de traduction doit tourner et le moteur « Résumés et chapitres » être configuré.</p>
      </div>

      {data.failed.length > 0 && (
        <div className="ai-auto-card">
          <h2>En échec</h2>
          <ul>{data.failed.map((f) => <li key={`${f.id}-${f.kind}`}><Link href={`/studio/${f.id}`}>{f.title}</Link> <span className="meta">· {NAMES[f.kind]} · {f.error}</span></li>)}</ul>
          <p className="meta">« Lancer » les réessaie.</p>
        </div>
      )}
      {data.noTranscript.length > 0 && (
        <div className="ai-auto-card">
          <h2>Sans transcription ({data.noTranscript.length})</h2>
          <p className="meta">Ouvrez la vidéo, attestez l'accord de l'auteur et demandez la transcription. Revenez ensuite lancer la génération.</p>
          <ul>{data.noTranscript.map((v) => <li key={v.id}><Link href={`/studio/${v.id}`}>{v.title}</Link></li>)}</ul>
        </div>
      )}
    </section>
  );
}
