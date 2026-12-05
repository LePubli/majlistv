'use client';
// Studio → quiz en lot : (1) génération pour plusieurs vidéos, (2) barre d'actions pour valider / refuser / supprimer
// plusieurs questions proposées d'un coup. Utilisé par la file de relecture.
import { useEffect, useState } from 'react';

const fill = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.replaceAll(`{${k}}`, v), s);
// L'API accepte 50 vidéos / 100 questions par envoi : une grande sélection part en plusieurs envois, regroupés ici.
async function sendChunks(call, path, key, list, size, extra) {
  const results = [];
  for (let i = 0; i < list.length; i += size) {
    const r = await call(path, { method: 'POST', body: JSON.stringify({ [key]: list.slice(i, i + size), ...extra }) });
    if (!r.ok) return { ok: false, error: r.data?.error, results };
    results.push(...r.data.results);
  }
  return { ok: true, results };
}
const REASON = { not_ready: 'qzbReasonNotReady', full: 'qzbReasonFull', busy: 'qzbReasonBusy', not_found: 'qzbReasonNotFound' };

// Génération des quiz de plusieurs vidéos.
export function BatchGenerate({ t, call, onQueued }) {
  const [data, setData] = useState(null);
  const [sel, setSel] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = () => call('/studio/quiz/overview').then((r) => r.ok && setData(r.data));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return null;
  const talks = data.talks;
  const free = (x) => !x.full && !['pending', 'processing'].includes(x.jobStatus);
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const run = async () => {
    setBusy(true); setMsg(null);
    const r = await sendChunks(call, '/studio/quiz/generate-batch', 'talkIds', [...sel], 50, {});
    setBusy(false);
    if (!r.ok && r.results.length === 0) { setMsg({ err: r.error || t('errGeneric') }); return; }
    const skipped = r.results.filter((x) => x.status === 'skipped');
    setMsg({ queued: r.results.filter((x) => x.status === 'queued').length, skipped: skipped.map((x) => `${talks.find((v) => v.id === x.id)?.title || ''} (${t(REASON[x.reason] || 'qzbReasonNotFound')})`) });
    setSel(new Set());
    load();
    onQueued?.();
  };

  return (
    <section className="qz-list qz-batch" aria-labelledby="qzb-gen">
      <h2 id="qzb-gen" className="panel-title">{t('qzbGenTitle')}</h2>
      <p className="meta">{t('qzbGenIntro')}</p>
      {talks.length === 0 ? <p className="soon">{t('qzbGenEmpty')}</p> : (
        <>
          <div className="qz-batch-bar">
            <button type="button" className="btn ghost" onClick={() => setSel(new Set(talks.filter((x) => free(x) && x.approved === 0 && x.drafts === 0).map((x) => x.id)))}>{t('qzbGenNoQuiz')}</button>
            <button type="button" className="btn ghost" onClick={() => setSel(new Set(talks.filter(free).map((x) => x.id)))}>{t('qzbSelectAll')}</button>
            <button type="button" className="btn" disabled={busy || sel.size === 0} onClick={run}>{busy ? t('saving') : fill(t('qzbGenAction'), { n: sel.size })}</button>
          </div>
          <ul className="qz-batch-list">
            {talks.map((x) => (
              <li key={x.id}>
                <label>
                  <input type="checkbox" disabled={!free(x)} checked={sel.has(x.id)} onChange={() => toggle(x.id)} />
                  <span>{x.title}</span>
                  <span className="meta small">{['pending', 'processing'].includes(x.jobStatus) ? t('qzbWorking') : fill(t('qzbCount'), { a: x.approved, d: x.drafts })}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {msg?.err && <p className="error" role="alert">{msg.err}</p>}
      {msg && !msg.err && (
        <div role="status">
          <p>{fill(t('qzbGenQueued'), { n: msg.queued })}</p>
          {msg.skipped.length > 0 && <><p className="meta">{fill(t('qzbGenSkipped'), { n: msg.skipped.length })}</p><ul>{msg.skipped.map((x, i) => <li key={i} className="meta small">{x}</li>)}</ul></>}
        </div>
      )}
    </section>
  );
}

// Barre d'actions sur la sélection de questions. `onApplied(results, action)` : le parent retire les questions traitées.
export function SelectionBar({ t, call, ids, total, onSelectAll, onClear, onApplied }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const act = async (action) => {
    if (action === 'delete' && !window.confirm(fill(t('qzbConfirmDelete'), { n: ids.length }))) return;
    setBusy(true); setMsg(null);
    const r = await sendChunks(call, '/studio/quiz/questions/batch', 'ids', ids, 100, { action });
    setBusy(false);
    if (!r.ok && r.results.length === 0) { setMsg({ err: r.error || t('errGeneric') }); return; }
    const skipped = r.results.filter((x) => x.status === 'skipped');
    const why = (x) => (x === 'not_found' ? t('qzbRuleNotFound') : x.startsWith('Un quiz contient') ? t('qzbRuleFull') : t('qzbRuleMissing'));
    setMsg({ done: r.results.filter((x) => x.status === 'done').length, skipped: [...new Set(skipped.map((x) => why(x.reason)))], skippedN: skipped.length });
    onApplied(r.results.filter((x) => x.status === 'done').map((x) => x.id), action);
  };
  return (
    <div className="qz-batch-bar qz-sticky" role="toolbar" aria-label={t('qzReviewTitle')}>
      <button type="button" className="btn ghost" onClick={ids.length === total ? onClear : onSelectAll}>{ids.length === total ? '✕' : t('qzbSelectAll')}</button>
      <span className="meta">{fill(t('qzbSelected'), { n: ids.length })}</span>
      <button type="button" className="btn" disabled={busy || !ids.length} onClick={() => act('approve')}>{t('qzbApprove')}</button>
      <button type="button" className="btn ghost" disabled={busy || !ids.length} onClick={() => act('reject')}>{t('qzbReject')}</button>
      <button type="button" className="btn ghost" disabled={busy || !ids.length} onClick={() => act('delete')}>{t('qzbDelete')}</button>
      {msg?.err && <p className="error" role="alert">{msg.err}</p>}
      {msg && !msg.err && (
        <div role="status" className="qz-batch-msg">
          <p>{fill(t('qzbDone'), { n: msg.done })}</p>
          {msg.skippedN > 0 && <><p className="meta">{fill(t('qzbSkipped'), { n: msg.skippedN })}</p><ul>{msg.skipped.map((x, i) => <li key={i} className="meta small">{x}</li>)}</ul></>}
        </div>
      )}
    </div>
  );
}
