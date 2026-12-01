// Mejliss Kids, étape 8 : défis du mois sur la télé (télécommande). Un défi à la fois : consigne, étapes, « J'ai relevé le défi ».
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { challengeStateKey, type Challenge } from '@/lib/challenges';
import { themeLangQuery } from '@/lib/themeQuiz';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { TvKidFrame } from '@/components/tv/TvKidFrame';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function TvKidsChallenges() {
  const { t: tt, locale, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { kid, kidApi, epoch } = useKid();
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const [items, setItems] = useState<Challenge[] | null>(null);
  const [art, setArt] = useState('');
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { { const r = await kidApi.get<{ items: Challenge[]; art?: string }>(`/kids/challenges?lang=${themeLangQuery(locale)}`); setItems(r.items); setArt(r.art ?? ''); }; } catch { setItems([]); }
  }, [kidApi, locale]);
  useEffect(() => { if (kid) void load(); }, [load, kid, epoch]);
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (router.canGoBack()) router.back(); else router.replace('/tv/kids/garden'); return true; });
    return () => s.remove();
  }, []);
  if (!kid) return <Redirect href="/tv/kids" />;
  const x = items?.[Math.min(n, Math.max(0, (items?.length ?? 1) - 1))];
  const claim = async () => {
    if (!x) return; setBusy(true);
    try { await kidApi.post(`/kids/challenges/${x.id}/claim`, { lang: x.lang }); } catch { /* déjà relevé */ }
    setBusy(false); void load();
  };
  const sk = x ? challengeStateKey(x.state) : '';
  return (
    <TvKidFrame active="defis">
    <ScrollView style={[{ backgroundColor: KC.bg }, dirStyle]} contentContainerStyle={{ paddingTop: u(54), paddingBottom: u(80), paddingHorizontal: u(96), gap: u(24), flexGrow: 1 }}>
      <Txt weight="extrabold" size={u(56)} color={KC.text}>{t('kchTitle' as never)}</Txt>
      <KidEntryArt art={art} name="defis_du_mois" height={u(220)} />
      {items === null ? <Txt size={u(26)} color={KC.text2}>…</Txt> : !x ? <Txt size={u(32)} color={KC.text}>{t('kchEmpty' as never)}</Txt> : (<>
        <Txt weight="extrabold" size={u(42)} color={KC.accent}>{x.title}</Txt>
        <Txt size={u(30)} color={KC.text} style={{ lineHeight: u(42), maxWidth: u(1500) }}>{x.instruction}</Txt>
        <View style={{ gap: u(8), maxWidth: u(1500) }}>
          <Txt weight="bold" size={u(26)} color={KC.text2}>{t('kcSteps' as never)}</Txt>
          {x.steps.map((s, i) => <Txt key={i} size={u(28)} color={KC.text} style={{ lineHeight: u(40) }}>{i + 1}. {s}</Txt>)}
        </View>
        {x.adultHelp ? <Txt size={u(24)} color={KC.text2} style={{ maxWidth: u(1500) }}>{x.adultHelp}</Txt> : null}
        {sk ? <Txt weight="extrabold" size={u(34)} color={x.state === 'validated' ? KC.ok : KC.accent}>{x.state === 'validated' ? '⭐ ' : '⏳ '}{t(sk as never)}</Txt> : null}
      </>)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
        {x && !sk ? <TvButton first big label={t('kcDo' as never)} icon="check" disabled={busy} onPress={() => void claim()} {...acc} /> : null}
        {items && items.length > 1 ? <TvButton first={!!sk} label={`${n + 1} / ${items.length}`} icon="chevron-right" onPress={() => setN((n + 1) % items.length)} {...acc} /> : null}
        <TvButton first={!x || (!!sk && !(items && items.length > 1))} label={t('kqtBack' as never)} icon="arrow-left" onPress={() => router.replace('/tv/kids/garden')} {...acc} />
      </View>
    </ScrollView>
    </TvKidFrame>
  );
}
