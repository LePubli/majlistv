'use client';
// Défis du mois de l'espace enfant (étape 8) : le défi (titre, consigne, étapes) puis « J'ai relevé le défi » ;
// le parent valide ensuite la petite action (pastille et rapport du parent). Aucun chiffre de points.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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
  return (
    <KidPage className="kcd-page">
      <p><Link href="/kids" className="btn ghost">← {t('kqtBack')}</Link></p>
      <h1>{t('kchTitle')}</h1>
        {d && <KidEntryArt art={d.art} name="defis_du_mois" />}
      <p className="meta">{t('kcIntro')}</p>
      {!d ? <p className="meta">…</p> : d.items.length === 0 ? <p className="soon">{t('kchEmpty')}</p> : (
        <ul className="kcd-list">
          {d.items.map((x) => (
            <li key={x.id} className="kcd-card" lang={x.lang} dir="auto">
              <h2>{x.title}</h2>
              {x.fallback && <p className="meta small" role="note">{t('kdQuizOtherLang').replace('{l}', t(`kdLang_${x.lang}`))}</p>}
              <p>{x.instruction}</p>
              <h3>{t('kcSteps')}</h3>
              <ol>{x.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              {x.adultHelp && <p className="meta">{x.adultHelp}</p>}
              {x.state === 'todo' && <button type="button" className="btn" disabled={busy === x.id} onClick={() => claim(x)}>{t('kcDo')}</button>}
              {x.state === 'claimed' && <p className="kcd-wait" role="status">⏳ {t('kcWaiting')}</p>}
              {x.state === 'validated' && <p className="kcd-ok" role="status">⭐ {t('kcValidated')}</p>}
            </li>))}
        </ul>)}
    </KidPage>
  );
}
