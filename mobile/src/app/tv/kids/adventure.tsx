// Mejliss Kids, étape 11 : la grande aventure sur la télé (télécommande). Android TV / Google TV : WebView, flèches / OK / Retour envoyés au jeu par
// le système. Apple TV n'a pas de WebView : un message clair remplace le jeu (voir README, étape 11).
import React from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { AdventureHost } from '@/components/kids/AdventureHost';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { TvKidFrame } from '@/components/tv/TvKidFrame';

type T = (k: never, v?: Record<string, string | number>) => string;
/** Apple TV (tvOS) : react-native-webview n'y existe pas. */
const appleTv = Platform.OS === 'ios' && Boolean((Platform as unknown as { isTV?: boolean }).isTV);

export default function TvKidsAdventure() {
  const { t: tt, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { kid } = useKid();
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const back = () => router.replace('/tv/kids/garden');
  React.useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => s.remove();
  }, []);
  if (!kid) return <Redirect href="/tv/kids" />;
  if (appleTv) {
    return (
      <View style={[{ flex: 1, backgroundColor: KC.bg, padding: u(96), gap: u(24) }, dirStyle]}>
        <Txt weight="extrabold" size={u(56)} color={KC.text}>🌍 {t('kvaTitle' as never)}</Txt>
        <Txt size={u(32)} color={KC.text}>{t('kvaNoTv' as never)}</Txt>
        <View style={{ flexDirection: 'row' }}><TvButton first label={t('kqtBack' as never)} icon="arrow-left" onPress={back} {...acc} /></View>
      </View>);
  }
  return (
    <TvKidFrame active="aventure">
    <View style={[{ flex: 1, backgroundColor: KC.bg, paddingHorizontal: u(64), paddingVertical: u(36), gap: u(16) }, dirStyle]}>
      <Txt weight="extrabold" size={u(44)} color={KC.text}>🌍 {t('kvaTitle' as never)}</Txt>
      <AdventureHost onLeave={back}>
        {({ ctl, state, paused, ask, resume, restart, keep }) => (<>
          {state === 'loading' ? <Txt size={u(28)} color={KC.text2}>{t('kvaLoading' as never)}</Txt> : null}
          {state === 'soon' ? <Txt size={u(32)} color={KC.text}>{t('kvaSoon' as never)}</Txt> : null}
          {state === 'error' ? <Txt size={u(32)} color={KC.text}>{t('kvaError' as never)}</Txt> : null}
          {state === 'timeup' || paused === 'time' ? <Txt weight="extrabold" size={u(36)} color={KC.accent}>🌙 {t('kvaTimeUp' as never)}</Txt> : null}
          {ask ? <Txt weight="extrabold" size={u(32)} color={KC.text}>{t('kvaRestartAsk' as never)}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
            {ask ? (<>
              <TvButton first big label={t('kvaRestart' as never)} icon="refresh-cw" onPress={() => void restart()} {...acc} />
              <TvButton label={t('kvaKeep' as never)} icon="x" onPress={keep} {...acc} />
            </>) : paused === 'prayer' ? (
              <TvButton first big label={t('kvaResume' as never)} icon="play" onPress={resume} {...acc} />
            ) : (<>
              {state === 'play' && paused !== 'time' ? <TvButton first label={t('kvaPrayer' as never)} icon="moon" onPress={() => ctl.pause('prayer')} {...acc} /> : null}
              <TvButton first={state !== 'play' || paused === 'time'} label={t('kvaExit' as never)} icon="arrow-left" onPress={state === 'play' ? ctl.leave : back} {...acc} />
            </>)}
          </View>
        </>)}
      </AdventureHost>
    </View>
    </TvKidFrame>
  );
}
