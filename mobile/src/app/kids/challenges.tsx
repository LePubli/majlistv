// Mejliss Kids, étape 8 : défis du mois sur le téléphone. Le défi (consigne, étapes), puis « J'ai relevé le défi » : une petite action
// attend alors la validation du parent. Aucun chiffre de points.
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { challengeStateKey, type Challenge } from '@/lib/challenges';
import { themeLangQuery } from '@/lib/themeQuiz';
import { KButton, KScreen, KTxt } from '@/components/kids/KidUi';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function KidsChallenges() {
  const { t: tt, locale } = useSession();
  const t = tt as unknown as T;
  const { kid, kidApi, epoch } = useKid();
  const [items, setItems] = useState<Challenge[] | null>(null);
  const [art, setArt] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { { const r = await kidApi.get<{ items: Challenge[]; art?: string }>(`/kids/challenges?lang=${themeLangQuery(locale)}`); setItems(r.items); setArt(r.art ?? ''); }; } catch { setItems([]); }
  }, [kidApi, locale]);
  useEffect(() => { if (kid) void load(); }, [load, kid, epoch]);
  if (!kid) return <Redirect href="/kids" />;
  const claim = async (x: Challenge) => {
    setBusy(x.id);
    try { await kidApi.post(`/kids/challenges/${x.id}/claim`, { lang: x.lang }); } catch { /* déjà relevé */ }
    setBusy(''); void load();
  };
  return (
    <KScreen bar="act">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>
        <KTxt weight="extrabold" size={26} accessibilityRole="header">{t('kchTitle' as never)}</KTxt>
        <KidEntryArt art={art} name="defis_du_mois" height={150} />
        <KTxt color={KC.text2}>{t('kcIntro' as never)}</KTxt>
        {items === null ? <KTxt color={KC.text2}>…</KTxt> : items.length === 0 ? <KTxt>{t('kchEmpty' as never)}</KTxt> : items.map((x) => {
          const sk = challengeStateKey(x.state);
          return (
            <View key={x.id} style={{ padding: 16, gap: 8, borderRadius: 22, backgroundColor: KC.surface, borderWidth: 2, borderColor: x.state === 'validated' ? KC.ok : KC.line }}>
              <KTxt weight="extrabold" size={20}>{x.title}</KTxt>
              {x.fallback ? <KTxt size={13} color={KC.text2}>{t('kdQuizOtherLang' as never, { l: t(`kdLang_${x.lang}` as never) })}</KTxt> : null}
              <KTxt>{x.instruction}</KTxt>
              <KTxt weight="bold" color={KC.text2}>{t('kcSteps' as never)}</KTxt>
              {x.steps.map((s, i) => <KTxt key={i}>{i + 1}. {s}</KTxt>)}
              {x.adultHelp ? <KTxt size={13} color={KC.text2}>{x.adultHelp}</KTxt> : null}
              {sk ? <KTxt weight="extrabold" color={x.state === 'validated' ? KC.ok : KC.accent} accessibilityLiveRegion="polite">{x.state === 'validated' ? '⭐ ' : '⏳ '}{t(sk as never)}</KTxt>
                : <KButton label={t('kcDo' as never)} loading={busy === x.id} onPress={() => void claim(x)} />}
            </View>);
        })}
        <KButton label={t('kqtBack' as never)} variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/kids/garden'))} />
      </ScrollView>
    </KScreen>
  );
}
