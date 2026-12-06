// Lecteur YouTube / Vimeo / Dailymotion intégré à la fiche : page minimale dans une WebView, pilotée par messages.
import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { SITE_URL } from '@/lib/config';
import { EmbedCommand, EmbedKind, EmbedMessage, allowEmbedNavigation, buildEmbedHtml, commandScript, parseEmbedMessage } from '@/lib/embed';

// Les types de react-native-webview ne s'accordent pas avec ceux de React 19 : on type la frontière à la main.
const WebView = RNWebView as unknown as React.ComponentType<Record<string, unknown>>;
type WebEvent = { nativeEvent: { data: string } };

export type PlayerHandle = { seek: (s: number) => void; play: () => void; pause: () => void; rate: (r: number) => void };

type Props = {
  kind: EmbedKind; id: string; playerId?: string; startSeconds: number; limitSeconds: number;
  onMessage: (m: EmbedMessage) => void;
  noFocus?: boolean; // télé : la page du lecteur ne prend pas le focus de la télécommande (sinon les boutons ne répondent plus)
  noCaptions?: boolean; // espace enfant : sous-titres de la plateforme coupés, voile sur le lecteur, navigation limitée au lecteur
};

export const ExternalVideo = forwardRef<PlayerHandle, Props>(function ExternalVideo({ kind, id, playerId, startSeconds, limitSeconds, onMessage, noCaptions, noFocus }, ref) {
  const web = useRef<{ injectJavaScript: (s: string) => void } | null>(null);
  // La page n'est construite qu'une fois : changer de position ne doit pas recharger le lecteur.
  const html = useMemo(
    () => buildEmbedHtml(kind, id, { start: startSeconds, limit: limitSeconds, auto: true, origin: SITE_URL, playerId, noCaptions }),
    [kind, id], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const send = (c: EmbedCommand) => web.current?.injectJavaScript(commandScript(c));
  useImperativeHandle(ref, () => ({
    seek: (s) => send({ c: 'seek', v: s }), play: () => send({ c: 'play' }), pause: () => send({ c: 'pause' }), rate: (r) => send({ c: 'rate', v: r }),
  }));
  const handle = (e: WebEvent) => { const m = parseEmbedMessage(e.nativeEvent.data); if (m) onMessage(m); };
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} focusable={!noFocus}>
      <WebView
        ref={web}
        focusable={!noFocus}
        source={{ html, baseUrl: SITE_URL }}
        originWhitelist={['https://*', 'about:*']}
        onShouldStartLoadWithRequest={(r: { url: string }) => allowEmbedNavigation(r.url, SITE_URL, !!noCaptions)}
        onOpenWindow={() => { /* fenêtre demandée par le lecteur (lien vers la plateforme) : refusée */ }}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        onMessage={handle}
        onError={() => onMessage({ t: 'error', code: 'web' })}
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: '#000' }}
      />
    </View>
  );
});
