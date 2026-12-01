'use client';
// Histoires du soir (espace Kids) : les histoires à écouter avant de dormir. Illimitées (hors limite quotidienne) ; le parent règle le minuteur.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '../../../../components/Providers';
import KidPage from '../../../../components/KidPage';
import { fmtLong } from '../../../../lib/audyn';

export default function KidsStories() {
  const { t, call, kid, feat } = useApp();
  const [d, setD] = useState(null);
  useEffect(() => { if (kid) call('/kids/stories').then((r) => setD(r.ok ? r.data : { items: [], off: true })); }, [call, kid]);
  if (!kid) return null;
  if (!feat('audyn')) return <main className="page kd-page"><p className="soon">{t('awOff')}</p></main>;
  return (
    <KidPage className="aw-page aw-night-page" night title={t('awkTitle')} backHref="/kids">
      {!d ? <p className="meta">…</p> : d.items.length === 0 ? <p className="soon">{t('awkEmpty')}</p> : (<>
        <Link href={`/kids/histoires/${d.items[0].id}`} className="awn-hero">
          {d.items[0].coverUrl ? <img src={d.items[0].coverUrl} alt="" /> : <span className="awn-ph" aria-hidden="true" />}
          <span className="awn-cap"><strong>{d.items[0].title}</strong><span>{fmtLong(d.items[0].durationSeconds)} · {t('awListen')}</span></span>
        </Link>
        <Link href={`/kids/histoires/${d.items[0].id}`} className="kcd-go awn-go">▶ {t('awListen')}</Link>
        {d.items.length > 1 && <h2 className="awn-h">{t('awnOthers')}</h2>}
        <ul className="awn-list">
          {d.items.slice(1).map((b) => (
            <li key={b.id}>
              <Link href={`/kids/histoires/${b.id}`} className="awn-row">
                {b.coverUrl ? <img src={b.coverUrl} alt="" width="64" height="64" loading="lazy" /> : <span className="awn-th" aria-hidden="true" />}
                <span className="awn-info"><strong>{b.title}</strong><span>{fmtLong(b.durationSeconds)}</span></span>
                <span className="awn-play" aria-hidden="true">▶</span>
              </Link>
            </li>
          ))}
        </ul>
      </>)}
    </KidPage>
  );
}
