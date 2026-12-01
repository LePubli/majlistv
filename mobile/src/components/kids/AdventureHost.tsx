// La grande aventure (Kids, étape 11) : l'application affiche le jeu (dossier /aventure/ du site) dans une WebView et relaie ses messages
// (protocole v1). Le jeu ne connaît ni le compte, ni le jeton, ni l'API ; sauvegarde sur le serveur ; la limite de temps le met en pause.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { SITE_URL } from '@/lib/config';
import { KC } from '@/lib/kids';
import { themeLangQuery } from '@/lib/themeQuiz';
import { BRIDGE_JS, allowAdventureNavigation, hostMessage, initMessage, parseGameMessage, pauseMessage, toGameScript, type AdventureState } from '@/lib/adventure';

const WebView = RNWebView as unknown as React.ComponentType<Record<string, unknown>>;
type Ctl = { pause: (why: 'prayer') => void; leave: () => void };

type Props = {
  onLeave: () => void;
  /** Rend l'interface de l'écran (boutons « pause prière », « quitter », questions) : reçoit les commandes et l'état. */
  children: (c: { ctl: Ctl; state: 'loading' | 'soon' | 'error' | 'timeup' | 'play'; paused: '' | 'time' | 'prayer'; ask: boolean; resume: () => void; restart: () => void; keep: () => void }) => React.ReactNode;
};

export function AdventureHost({ onLeave, children }: Props) {
  const { locale } = useSession();
  const { kid, kidApi, time } = useKid();
  const [a, setA] = useState<AdventureState | null | 'error' | 'timeup'>(null);
  const [paused, setPaused] = useState<'' | 'time' | 'prayer'>('');
  const [ask, setAsk] = useState(false);
  const web = useRef<{ injectJavaScript: (s: string) => void } | null>(null);
  const cur = useRef<AdventureState | null>(null);
  const leaving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lang = themeLangQuery(locale);
  const send = useCallback((m: object) => web.current?.injectJavaScript(toGameScript(m)), []);

  useEffect(() => {
    if (!kid) return;
    kidApi.get<AdventureState>('/kids/adventure').then((r) => { cur.current = r; setA(r); })
      .catch((e: { code?: string }) => setA(e?.code === 'kid_time_up' ? 'timeup' : 'error'));
  }, [kid, kidApi]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { if (time?.timeUp && paused !== 'time') { send(pauseMessage('time')); setPaused('time'); } }, [time, paused, send]);

  const leave = useCallback(() => {
    leaving.current = true; send(pauseMessage('exit'));
    timer.current = setTimeout(onLeave, 1500);     // au plus 1,5 s pour laisser le jeu sauvegarder
  }, [send, onLeave]);

  const onMessage = async (e: { nativeEvent: { data: string } }) => {
    const m = parseGameMessage(e.nativeEvent.data);
    if (!m) return;
    const c = cur.current;
    if (m.type === 'ready') send(initMessage({ lang, save: c?.save, milestones: c?.milestones }));
    else if (m.type === 'save') {
      try { await kidApi.put('/kids/adventure/save', { version: m.version, data: m.data }); if (c) cur.current = { ...c, save: { version: m.version, data: m.data } }; send(hostMessage('saved')); }
      catch { send(hostMessage('save_error', { reason: 'error' })); }
    } else if (m.type === 'milestone') {
      try { await kidApi.post('/kids/adventure/milestone', { id: m.id }); if (c && !(c.milestones ?? []).includes(m.id)) cur.current = { ...c, milestones: [...(c.milestones ?? []), m.id] }; } catch { /* réessayé à la prochaine fois */ }
    } else if (m.type === 'restart') setAsk(true);
    else if (m.type === 'exit') leave();
    else if (m.type === 'pause_ack' && leaving.current) { if (timer.current) clearTimeout(timer.current); onLeave(); }
  };
  const restart = async () => {
    setAsk(false);
    try { await kidApi.post('/kids/adventure/restart', {}); if (cur.current) cur.current = { ...cur.current, save: null }; send(hostMessage('restarted')); } catch { /* inchangé */ }
  };
  const resume = () => { if (paused === 'time') return; send(hostMessage('resume')); setPaused(''); };
  const ctl: Ctl = { pause: (why) => { send(pauseMessage(why)); setPaused(why); }, leave };
  const state = a === null ? 'loading' : a === 'error' ? 'error' : a === 'timeup' ? 'timeup' : a.available ? 'play' : 'soon';
  const game = a && a !== 'error' && a !== 'timeup' && a.available && a.url ? (
    <View style={{ flex: 1, minHeight: 260, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000', borderWidth: 2, borderColor: KC.accent }}>
      <WebView
        ref={web}
        source={{ uri: `${SITE_URL}${a.url}` }}
        originWhitelist={[`${SITE_URL}*`]}
        onShouldStartLoadWithRequest={(r: { url: string }) => allowAdventureNavigation(r.url, SITE_URL)}
        onOpenWindow={() => { /* le jeu ne peut ouvrir aucune fenêtre */ }}
        setSupportMultipleWindows={false}
        injectedJavaScriptBeforeContentLoaded={BRIDGE_JS}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    </View>) : null;
  return (
    <View style={{ flex: 1, gap: 12 }}>
      {game}
      {children({ ctl, state, paused, ask, resume, restart, keep: () => setAsk(false) })}
    </View>
  );
}
