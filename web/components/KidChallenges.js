'use client';
// Défis du mois de l'espace enfant (étape 8) : le défi (titre, consigne, étapes) puis « J'ai relevé le défi » ;
// le parent valide ensuite la petite action (pastille et rapport du parent). Aucun chiffre de points.
import { useCallback, useEffect, useState } from 'react';
import { useApp } from './Providers';
import KidPage from './KidPage';
import KidEntryArt from './KidEntryArt';

const short = (l) => String(l || 'fr').slice(0, 2);

export default function KidChallenges() {
  const { t, call, kid, locale } = useApp();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => { if (kid) call(`/kids/challenges?lang=${short(locale)}`).then((r) => setD(r.ok ? r.data : { items: [], off: true })); }, [call, kid, locale]);
  useEffect(() => { load(); }, [load]);
  if (!kid) return null;
  const claim = async (x) => {
    setBusy(x.id);
    await call(`/kids/challenges/${x.id}/claim`, { method: 'POST', body: JSON.stringify({ lang: x.lang }) });
    setBusy(''); load();
  };
  const items = d?.items || [];
  const cur = items.find((x) => x.state === 'todo') || items.find((x) => x.state === 'claimed') || items[items.length - 1];
  const done = items.filter((x) => x.state === 'validated').length;
  return (
    <KidPage className="kcd-page" title={t('kchTitle')} backHref="/kids">
      {!d ? <p className="meta">…</p> : items.length === 0 ? <p className="soon">{t('kchEmpty')}</p> : (<>
        <article className="kcd-hero" lang={cur.lang} dir="auto">
          <KidEntryArt art={d.art} name="defis_du_mois" />
          <div className="kcd-body">
            <p className="kcd-kick">{t('kcDay').replace('{n}', items.indexOf(cur) + 1)}</p>
            <h2>{cur.title}</h2>
            {cur.fallback && <p className="meta small" role="note">{t('kdQuizOtherLang').replace('{l}', t(`kdLang_${cur.lang}`))}</p>}
            <p>{cur.instruction}</p>
            {cur.steps?.length > 0 && <ol className="kcd-steps">{cur.steps.map((st, i) => <li key={i}>{st}</li>)}</ol>}
            {cur.adultHelp && <p className="meta">{cur.adultHelp}</p>}
          </div>
        </article>
        <section className="kcd-month" aria-label={t('kcMonth')}>
          <p className="kcd-mhead"><b>{t('kcMonth')}</b><span>{t('kcOf').replace('{a}', done).replace('{b}', items.length)}</span></p>
          <ol className="kcd-dots">{items.map((x, i) => <li key={x.id} className={x.state === 'validated' ? 'ok' : x === cur ? 'cur' : ''} aria-current={x === cur ? 'step' : undefined}>{i + 1}</li>)}</ol>
        </section>
        {cur.state === 'todo' && <button type="button" className="kcd-go" disabled={busy === cur.id} onClick={() => claim(cur)}>{t('kcDone')}</button>}
        {cur.state === 'claimed' && <p className="kcd-wait" role="status">⏳ {t('kcWaiting')}</p>}
        {cur.state === 'validated' && <p className="kcd-ok" role="status">⭐ {t('kcValidated')}</p>}
      </>)}
    </KidPage>
  );
}
