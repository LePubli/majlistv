// Mejliss Kids : barre du bas bleu nuit (Accueil, Regarder, Apprendre, Agir, Menu), maquettes validées le 01/12.
// Présente sur tous les écrans de l'espace enfant sauf la sortie et le code parental.
import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { KC } from '@/lib/kids';
import type { KidSummary } from '@/lib/types';
import { KID_BAR, bandScale, type BarKey } from '@/lib/kidNav';
import { Txt } from '@/components/ui';

export function KidBar({ active }: { active: BarKey }) {
  const { t } = useSession();
  const { kid, kidApi, epoch } = useKid();
  // « Apprendre » n'existe que si la formule de la famille l'inclut (même règle que le site).
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const sc = bandScale(kid?.profile.band ?? '');
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#0B1240', borderTopWidth: 2, borderColor: KC.line }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 4 }}>
        {KID_BAR.filter((b) => b[0] !== 'learn' || sum.data?.learning !== false).map(([key, label, icon, to]) => {
          const on = key === active;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t(label as never)}
              onPress={() => { if (!on) router.replace({ pathname: to.pathname as never, params: to.params } as never); }}
              style={{ flex: 1, minHeight: Math.round(60 * sc.text), borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? KC.surface2 : 'transparent' }}>
              <Feather name={icon as keyof typeof Feather.glyphMap} size={Math.round(24 * sc.text)} color={on ? KC.accent : KC.text2} />
              <Txt size={Math.round(12 * sc.text)} weight="extrabold" color={on ? KC.accent : KC.text2} numberOfLines={1}>{t(label as never)}</Txt>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
