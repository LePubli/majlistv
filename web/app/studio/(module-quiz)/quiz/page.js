'use client';
// Studio → file de relecture : toutes les questions de quiz en attente de validation, toutes vidéos confondues.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Page as BmPage, Metrics as BmMetrics, Panel as BmPanel } from '../../../../components/backoffice/Kit';
import { useApp } from '../../../../components/Providers';
import QuizQuestion from '../../../../components/QuizQuestion';
import { BatchGenerate, SelectionBar } from '../../../../components/QuizBatch';

export default function ReviewQueue() {
  const { t, call, skin } = useApp();
  const [qs, setQs] = useState(null);
  const [sel, setSel] = useState(new Set()); // questions cochées pour une action en lot
  const load = useCallback(() => call('/studio/quiz/review').then((r) => r.ok && setQs(r.data.questions)), [call]);
  useEffect(() => { load(); }, [load]);

  // Question validée / refusée / supprimée : elle quitte la file ; modifiée restée brouillon : on la met à jour sur place.
  const update = (id, next) => setQs((list) => list.flatMap((q) => (q.id !== id ? [q] : next && next.status === 'draft' ? [{ ...next, talkTitle: q.talkTitle }] : [])));
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ids = [...sel];
  // Après une action en lot : les questions traitées quittent la file (sauf validées-signalées, rechargées) ; les refusées par une règle restent cochées.
  const applied = (done) => { setQs((l) => l.filter((q) => !done.includes(q.id))); setSel((s) => new Set([...s].filter((x) => !done.includes(x)))); load(); };
  // Une question cochée : case à gauche de la carte.
  const row = (q) => (
    <div key={q.id} className="qz-pick">
      <input type="checkbox" checked={sel.has(q.id)} onChange={() => toggle(q.id)} aria-label={q.question} />
      <div style={{ flex: 1, minWidth: 0 }}><QuizQuestion q={q} t={t} call={call} onChange={(n) => update(q.id, n)} /></div>
    </div>
  );
  const groups = [];
  for (const q of qs || []) {
    const g = groups.find((x) => x.talkId === q.talkId);
    if (g) g.items.push(q); else groups.push({ talkId: q.talkId, title: q.talkTitle, items: [q] });
  }

  if (skin === 'premium') {
    return (
      <main className="studio-page">
        <BmPage title={t('qzReviewTitle')} sub={t('qzReviewIntro')}>
          {qs !== null && <BmMetrics cols="three" items={[
            { icon: 'clipboard', tone: 'amber', label: t('qzReviewTitle'), value: qs.length },
            { icon: 'video', label: t('colTalk'), value: groups.length },
          ]} />}
          <BatchGenerate t={t} call={call} onQueued={load} />
          {qs && qs.length > 0 && <SelectionBar t={t} call={call} ids={ids} total={qs.length} onSelectAll={() => setSel(new Set(qs.map((q) => q.id)))} onClear={() => setSel(new Set())} onApplied={applied} />}
          {qs === null && <p className="meta">…</p>}
          {qs && qs.length === 0 && <BmPanel title={t('qzReviewTitle')}><p className="meta" style={{ padding: '0 18px 18px' }}>{t('qzReviewEmpty')}</p></BmPanel>}
          {groups.map((g) => (
            <BmPanel key={g.talkId} title={g.title} extra={<Link href={`/studio/${g.talkId}/content?tab=quiz`}>{t('qzOpenQuiz')}</Link>}>
              <div className="bm-form" style={{ padding: '0 18px 18px', display: 'grid', gap: 12 }}>
                {g.items.map(row)}
              </div>
            </BmPanel>
          ))}
        </BmPage>
      </main>
    );
  }
  return (
    <main className="studio-page studio-narrow">
      <h1 className="studio-title">{t('qzReviewTitle')}</h1>
      <p className="meta">{t('qzReviewIntro')}</p>
      <BatchGenerate t={t} call={call} onQueued={load} />
      {qs && qs.length > 0 && <SelectionBar t={t} call={call} ids={ids} total={qs.length} onSelectAll={() => setSel(new Set(qs.map((q) => q.id)))} onClear={() => setSel(new Set())} onApplied={applied} />}
      {qs === null && <p className="meta">…</p>}
      {qs && qs.length === 0 && <p className="soon">{t('qzReviewEmpty')}</p>}
      {groups.map((g) => (
        <section key={g.talkId} className="qz-list">
          <div className="qz-list-head">
            <h2 className="panel-title">{g.title} <span className="meta">({g.items.length})</span></h2>
            <Link className="link u" href={`/studio/${g.talkId}/content?tab=quiz`}>{t('qzOpenQuiz')}</Link>
          </div>
          {g.items.map(row)}
        </section>
      ))}
    </main>
  );
}
