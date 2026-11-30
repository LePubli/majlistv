'use client';
// Studio : prévient l'organisateur que certains de SES contenus Kids attendent la validation d'un administrateur
// (cachés aux enfants en attendant). Sur la fiche d'une vidéo ou d'une série, seul ce contenu est annoncé.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { langName } from './Transcript';

const SHOWN = 6;
// Pages du Studio où le message est utile ; ailleurs, rien n'est demandé au serveur.
export function waitingScope(path) {
  if (path === '/studio' || path === '/studio/contents' || path === '/studio/series' || path === '/studio/collections') return { id: null };
  const m = path.match(/^\/studio\/(?:series\/)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i);
  return m ? { id: m[1] } : null;
}

export default function KidsWaiting({ path }) {
  const { t, call, locale, user, feat } = useApp();
  const scope = waitingScope(path);
  const key = scope ? scope.id || 'all' : null;
  const [d, setD] = useState(null);
  const allowed = ['organizer', 'admin'].includes(user?.role) && feat('kids');
  useEffect(() => {
    setD(null);
    if (!allowed || !key) return undefined;
    let alive = true;
    const load = () => call(`/studio/kids/waiting${key === 'all' ? '' : `?id=${key}`}`).then((r) => { if (alive && r.ok) setD(r.data); });
    load();
    const timer = setInterval(load, 30000);
    return () => { alive = false; clearInterval(timer); };
  }, [allowed, key, call, path]);
  if (!d?.total) return null;
  const title = key !== 'all' ? t('kdwTitleOne') : t('kdwTitle').replace('{n}', d.total);
  return (
    <aside className="kdw" role="status" data-testid="kids-waiting">
      <p className="kdw-title">{title}</p>
      <p className="meta">{t('kdwHelp')}</p>
      <ul>
        {d.items.slice(0, SHOWN).map((it) => (
          <li key={`${it.kind}:${it.id}:${it.lang}`}>
            <bdi>{it.title}</bdi> <span className="meta">· {t(`kvrK_${it.kind}`)}{it.lang ? ` (${langName(it.lang, locale)})` : ''} · {t(`kvrR_${it.reason}`)}</span>
          </li>))}
        {d.total > SHOWN && <li className="meta">{t('kdwMore').replace('{n}', d.total - SHOWN)}</li>}
      </ul>
      {user.role === 'admin' && <Link className="btn ghost" href="/admin?tab=kids&view=validation">{t('kdwOpen')}</Link>}
    </aside>
  );
}
