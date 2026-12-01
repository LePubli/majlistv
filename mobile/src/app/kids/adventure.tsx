// Mejliss Kids, étape 11 : la grande aventure sur le téléphone. Le jeu (dossier /aventure/ du site) tourne dans une WebView ; cet écran garde le
// code parental, la limite de temps, la sauvegarde sur le serveur, « Recommencer » (sans recul de la plante) et la pause prière.
import React from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KC } from '@/lib/kids';
import { AdventureHost } from '@/components/kids/AdventureHost';
import { KButton, KScreen, KTxt } from '@/components/kids/KidUi';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function KidsAdventure() {
  const { t: tt } = useSession();
  const t = tt as unknown as T;
  const { kid } = useKid();
  if (!kid) return <Redirect href="/kids" />;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/kids/garden'));
  return (
    <KScreen bar="act">
      <View style={{ flex: 1, padding: 16, gap: 10 }}>
        <KTxt weight="extrabold" size={22} accessibilityRole="header">🌍 {t('kvaTitle' as never)}</KTxt>
        <AdventureHost onLeave={back}>
          {({ ctl, state, paused, ask, resume, restart, keep }) => (<>
            {state === 'loading' ? <KTxt color={KC.text2}>{t('kvaLoading' as never)}</KTxt> : null}
            {state === 'soon' ? <KTxt>{t('kvaSoon' as never)}</KTxt> : null}
            {state === 'error' ? <KTxt>{t('kvaError' as never)}</KTxt> : null}
            {state === 'timeup' ? <KTxt weight="extrabold" accessibilityLiveRegion="polite">🌙 {t('kvaTimeUp' as never)}</KTxt> : null}
            {paused === 'time' ? <KTxt weight="extrabold" accessibilityLiveRegion="polite">🌙 {t('kvaTimeUp' as never)}</KTxt> : null}
            {paused === 'prayer' ? <KButton label={`🕌 ${t('kvaResume' as never)}`} onPress={resume} /> : null}
            {ask ? (
              <View style={{ gap: 8 }}>
                <KTxt weight="extrabold">{t('kvaRestartAsk' as never)}</KTxt>
                <KButton label={t('kvaRestart' as never)} onPress={() => void restart()} />
                <KButton label={t('kvaKeep' as never)} variant="soft" onPress={keep} />
              </View>) : null}
            {state === 'play' && !paused && !ask ? <KButton label={`🕌 ${t('kvaPrayer' as never)}`} variant="soft" onPress={() => ctl.pause('prayer')} /> : null}
            <KButton label={t('kvaExit' as never)} variant="soft" onPress={state === 'play' ? ctl.leave : back} />
          </>)}
        </AdventureHost>
      </View>
    </KScreen>
  );
}
