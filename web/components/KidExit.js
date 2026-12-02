'use client';
// Mejliss Kids : écran « Quitter l'espace » (maquette Sortie). Un clavier de chiffres, 4 points, le parent tape son code.
// Même appel que l'ancienne fenêtre : POST /kids/exit ; le code parental reste le seul moyen de sortir.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from './Providers';
import KidPage from './KidPage';
import { KidIcon } from './KidTabs';
import { exitTarget } from '../lib/kidZones';

export default function KidExit() {
  const { t, call, login, kid } = useApp();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (c) => {
    setBusy(true); setErr('');
    const r = await call('/kids/exit', { method: 'POST', body: JSON.stringify({ code: c }) });
    setBusy(false);
    if (!r.ok) {
      setCode('');
      setErr(r.data?.code === 'locked' ? t('kdExitLocked').replace('{n}', (r.data.error.match(/\d+/) || ['10'])[0]) : r.data?.code === 'bad_pin' ? t('kdExitBad').replace('{n}', r.data.left ?? '') : (r.data?.error || t('kdExitBad').replace('{n}', '')));
      return;
    }
    login(r.data.token, r.data.user);
    router.push(exitTarget(window.location.search)); // ?to=profile : retour au choix des profils ; sinon retour au site
  };
  const press = (d) => { if (busy) return; const c = (code + d).slice(0, 6); setCode(c); if (c.length >= 4) setTimeout(() => send(c), 150); };
  if (!kid) return null;
  return (
    <KidPage title={t('ksTitle')} tabs={false} prayer={false} className="ks-page">
      <p className="ks-ico" aria-hidden="true"><KidIcon name="shield" size={40} /></p>
      <p className="ks-text">{t('ksText')}</p>
      <p className="ks-dots" aria-label={`${code.length} / 4`}>{[0, 1, 2, 3].map((i) => <span key={i} className={i < code.length ? 'on' : ''} />)}</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="ks-pad" role="group" aria-label={t('kdExitTitle')}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" onClick={() => press(d)}>{d}</button>)}
        <span aria-hidden="true" />
        <button type="button" onClick={() => press('0')}>0</button>
        <button type="button" aria-label={t('kdBack')} onClick={() => setCode(code.slice(0, -1))}><KidIcon name="back" size={20} /></button>
      </div>
      <p><button type="button" className="ks-stay" onClick={() => router.push('/kids')}>{t('ksStay')}</button></p>
    </KidPage>
  );
}
