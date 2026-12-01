// Mejliss Kids : menu plein écran (maquette M3 validée le 01/12). Rubriques avec leurs entrées, « Pause prière » et « Quitter l'espace » (code parental).
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { KC, avatarEmoji } from '@/lib/kids';
import { kidMenuSections } from '@/lib/kidNav';
import type { KidSummary } from '@/lib/types';
import { KScreen, KTxt } from '@/components/kids/KidUi';
import { KidPrayerPause } from '@/components/kids/KidPrayerPause';

export default function KidsMenu() {
  const { t, feat, isRTL } = useSession();
  const { kid, kidApi, epoch } = useKid();
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pause, setPause] = useState(false);
  if (!kid) return <Redirect href="/kids" />;
  const sections = kidMenuSections(feat).filter((s) => s.key !== 'learn' || sum.data?.learning !== false);
  const go = (to: { pathname: string; params?: Record<string, string> }) => router.replace({ pathname: to.pathname as never, params: to.params } as never);
  return (
    <KScreen bar="menu">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <KTxt size={26}>🌙</KTxt>
          <KTxt weight="extrabold" size={22} color={KC.accent} accessibilityRole="header">Mejliss Kids</KTxt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/kids/garden'))}
          style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
          <Feather name="x" size={22} color={KC.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 18, paddingBottom: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface2 }}>
            <KTxt size={28} style={{ lineHeight: 36 }}>{avatarEmoji(kid.profile.avatar)}</KTxt>
          </View>
          <View style={{ flex: 1 }}>
            <KTxt weight="extrabold" size={18} numberOfLines={1}>{kid.profile.name}</KTxt>
            <KTxt size={13} color={KC.text2}>{kid.profile.band.replace('-', '–')} {t('krYears' as never)}</KTxt>
          </View>
          {sum.data ? <KTxt weight="extrabold" size={16} color={KC.accent} accessibilityLabel={t('kdStarsTotal', { n: sum.data.stars })}>⭐ {sum.data.stars}</KTxt> : null}
        </View>
        {sections.map((s) => (
          <View key={s.key} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
              <Feather name={s.icon as keyof typeof Feather.glyphMap} size={18} color={KC.accent} />
              <KTxt weight="extrabold" size={16} color={KC.accent}>{t(s.label as never)}</KTxt>
            </View>
            {s.items.map((i) => (
              <Pressable key={i.key} accessibilityRole="button" onPress={() => go(i.to)}
                style={{ minHeight: 52, paddingHorizontal: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.lineSoft }}>
                <KTxt weight="bold" size={16}>{t(i.label as never)}</KTxt>
                <Feather name={isRTL ? 'chevron-left' : 'chevron-right'} size={18} color={KC.muted} />
              </Pressable>
            ))}
          </View>
        ))}
        <Pressable accessibilityRole="button" onPress={() => setPause(true)}
          style={{ minHeight: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: KC.surface2, borderWidth: 2, borderColor: KC.line }}>
          <Feather name="moon" size={20} color={KC.text} />
          <KTxt weight="extrabold" size={16}>{t('kpzBtn' as never)}</KTxt>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/kids/exit')}
          style={{ minHeight: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: KC.accent }}>
          <Feather name="lock" size={20} color={KC.onAccent} />
          <KTxt weight="extrabold" size={16} color={KC.onAccent}>{t('krQuit' as never)}</KTxt>
        </Pressable>
      </ScrollView>
      <KidPrayerPause visible={pause} onClose={() => setPause(false)} />
    </KScreen>
  );
}
