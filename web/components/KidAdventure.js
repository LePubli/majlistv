'use client';
// La grande aventure de l'espace enfant (étape 11) : la page Mejliss (l'hôte) affiche le jeu (dossier statique /aventure/…) dans un cadre
// et relaie ses messages (protocole v1, lib/adventureProtocol.js). Le jeu ne connaît ni le compte, ni le jeton, ni l'API : la sauvegarde
// est sur le serveur (une par enfant), « Recommencer » ne fait jamais reculer la plante, la limite de temps du parent met le jeu en pause.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useApp } from './Providers';
import KidPage from './KidPage';
import { useKidTime } from '../lib/kidTime';
import { hostMessage, initMessage, parseGameMessage, pauseMessage } from '../lib/adventureProtocol';

const short = (l) => String(l || 'fr').slice(0, 2);

export default function KidAdventure() {
  const { t, call, kid, locale } = useApp();
  const router = useRouter();
  const time = useKidTime(call, kid);
  const [a, setA] = useState(undefined);       // undefined : chargement ; { available, … } ; { error }
  const [ask, setAsk] = useState(false);       // « Recommencer ? »
  const [paused, setPaused] = useState('');    // '' | 'time' | 'prayer'
  const frame = useRef(null);
  const state = useRef({ a: null });
  const ackWait = useRef(null);
  const leaving = useRef(false);

  useEffect(() => {
    if (!kid) return;
    call('/kids/adventure').then((r) => {
      if (r.ok) { setA(r.data); state.current.a = r.data; } else setA({ error: r.data?.code || 'error' });
    });
  }, [call, kid]);

  const send = useCallback((m) => { frame.current?.contentWindow?.postMessage(m, window.location.origin); }, []);
  const lang = short(locale);
  const leave = useCallback(() => {
    // Laisse au jeu le temps de sauvegarder (pause_ack), puis quitte ; au plus 1,5 s.
    leaving.current = true;
    send(pauseMessage('exit'));
    ackWait.current = setTimeout(() => router.push('/kids'), 1500);
  }, [send, router]);

  useEffect(() => {
    const onMsg = async (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const m = parseGameMessage(e.data);
      if (!m) return;
      const cur = state.current.a;
      if (m.type === 'ready') send(initMessage({ lang, dir: lang === 'ar' ? 'rtl' : 'ltr', save: cur?.save, milestones: cur?.milestones }));
      else if (m.type === 'save') {
        const r = await call('/kids/adventure/save', { method: 'PUT', body: JSON.stringify({ version: m.version, data: m.data }) });
        if (r.ok) { state.current.a = { ...cur, save: { version: m.version, data: m.data } }; send(hostMessage('saved')); } else send(hostMessage('save_error', { reason: r.data?.code || 'error' }));
      } else if (m.type === 'milestone') {
        const r = await call('/kids/adventure/milestone', { method: 'POST', body: JSON.stringify({ id: m.id }) });
        if (r.ok && cur && !cur.milestones.includes(m.id)) state.current.a = { ...cur, milestones: [...cur.milestones, m.id] };
      } else if (m.type === 'restart') setAsk(true);
      else if (m.type === 'exit') leave();
      else if (m.type === 'pause_ack' && leaving.current) { clearTimeout(ackWait.current); router.push('/kids'); }
    };
    window.addEventListener('message', onMsg);
    return () => { window.removeEventListener('message', onMsg); clearTimeout(ackWait.current); };
  }, [call, send, lang, leave, router]);

  // Temps écoulé (mesuré par le serveur) : le jeu est mis en pause et ne reprend pas.
  useEffect(() => { if (time?.timeUp && paused !== 'time') { send(pauseMessage('time')); setPaused('time'); } }, [time, paused, send]);

  const restart = async () => {
    setAsk(false);
    const r = await call('/kids/adventure/restart', { method: 'POST' });
    if (r.ok) { state.current.a = { ...state.current.a, save: null }; send(hostMessage('restarted')); }
  };
  const doPause = (why) => { send(pauseMessage(why)); setPaused(why); };
  const resume = () => { if (paused === 'time') return; send(hostMessage('resume')); setPaused(''); };

  if (!kid) return null;
  return (
    <KidPage className="kva-page" prayer={false} tabs={!a?.available}>
      <p><Link href="/kids" className="btn ghost" onClick={(e) => { e.preventDefault(); leave(); }}>← {t('kvaExit')}</Link></p>
      <h1>{t('kvaTitle')}</h1>
      {a === undefined && <p className="meta">{t('kvaLoading')}</p>}
      {a?.error === 'kid_time_up' && <section className="kd-timeup" role="status"><p className="kd-moon" aria-hidden="true">🌙</p><h2>{t('kvaTimeUp')}</h2></section>}
      {a?.error && a.error !== 'kid_time_up' && <p className="soon">{t('kvaError')}</p>}
      {a && !a.error && !a.available && <p className="soon">{t('kvaSoon')}</p>}
      {a?.available && (<>
        <div className="kva-stage">
          <iframe ref={frame} title={t('kvaTitle')} src={a.url} className="kva-frame" allow="fullscreen" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" />
          {(paused || ask) && (
            <div className="kva-over" role="dialog" aria-modal="true" aria-labelledby="kva-ot">
              {ask ? (<>
                <h2 id="kva-ot">{t('kvaRestartAsk')}</h2>
                <div className="panel-actions"><button type="button" className="btn" onClick={restart}>{t('kvaRestart')}</button><button type="button" className="btn ghost" onClick={() => setAsk(false)}>{t('kvaKeep')}</button></div>
              </>) : paused === 'time' ? (<><h2 id="kva-ot">🌙 {t('kvaTimeUp')}</h2><p><Link href="/kids" className="btn">{t('kvaExit')}</Link></p></>) : (<>
                <h2 id="kva-ot">🕌 {t('kvaPause')}</h2>
                <div className="panel-actions"><button type="button" className="btn" onClick={resume}>{t('kvaResume')}</button></div>
              </>)}
            </div>)}
        </div>
        <p><button type="button" className="btn ghost" onClick={() => doPause('prayer')}>🕌 {t('kvaPrayer')}</button></p>
      </>)}
    </KidPage>
  );
}
