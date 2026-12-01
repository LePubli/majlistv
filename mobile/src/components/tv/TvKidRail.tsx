// Mejliss Kids sur la télé : menu de gauche bleu nuit (maquette « Accueil TV » validée le 01/12). Rubriques et entrées atteignables à la télécommande,
// « Pause prière » et « Quitter l'espace » (code parental) en bas. Même contenu que le menu du site et de l'application.
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import type { KidSummary } from '@/lib/types';
import { KC, avatarEmoji } from '@/lib/kids';
import { kidMenuSections } from '@/lib/kidNav';
import { useTv } from '@/lib/tvTheme';
import { Txt } from '@/components/ui';
import { Focusable } from '@/components/tv/Focusable';
import { KidPrayerPause } from '@/components/kids/KidPrayerPause';

/** Adresse télé d'une entrée du menu (les écrans de la télé sont sous /tv/kids). `family` ouvre la vue Famille du jardin. */
export function tvTarget(pathname: string, tab?: string): { pathname: string; params?: Record<string, string> } {
  const p = pathname.replace(/^\/kids/, '/tv/kids');
  return tab === 'family' ? { pathname: p, params: { view: 'family' } } : { pathname: p };
}

export const TV_RAIL_W = 400;

/** `focusFirst` : la télécommande démarre sur l'entrée active du menu (faux quand l'écran a un bouton principal à atteindre en premier). */
export function TvKidRail({ active, focusFirst = true }: { active: string; focusFirst?: boolean }) {
  const { t, feat } = useSession();
  const { kid, kidApi, epoch } = useKid();
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const { u } = useTv();
  const [pause, setPause] = useState(false);
  const sections = kidMenuSections(feat).filter((s) => s.key !== 'learn' || sum.data?.learning !== false);
  const row = (key: string, label: string, onPress: () => void, opts: { first?: boolean; icon?: string; gold?: boolean } = {}) => (
    <Focusable key={key} first={opts.first} ring={false} scale={1.04} radius={u(22)} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {(on) => (
        <View style={{ minHeight: u(64), paddingHorizontal: u(22), borderRadius: u(22), flexDirection: 'row', alignItems: 'center', gap: u(14),
          backgroundColor: on ? KC.accent : opts.gold ? KC.accent : active === key ? KC.surface2 : 'transparent', borderWidth: u(3), borderColor: on ? 'rgba(255,255,255,0.5)' : 'transparent' }}>
          {opts.icon ? <Feather name={opts.icon as keyof typeof Feather.glyphMap} size={u(26)} color={on || opts.gold ? KC.onAccent : KC.text} /> : null}
          <Txt weight={active === key || on ? 'extrabold' : 'bold'} size={u(26)} color={on || opts.gold ? KC.onAccent : KC.text} numberOfLines={1} style={{ flex: 1 }}>{label}</Txt>
        </View>
      )}
    </Focusable>
  );
  return (
    <View style={{ width: u(TV_RAIL_W), backgroundColor: '#0B1240', borderEndWidth: u(3), borderColor: KC.line, paddingTop: u(40), paddingBottom: u(28), paddingHorizontal: u(22), gap: u(14) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(12), paddingHorizontal: u(8) }}>
        <Txt size={u(40)} style={{ lineHeight: u(48) }}>🌙</Txt>
        <Txt weight="extrabold" size={u(32)} color={KC.accent}>Mejliss Kids</Txt>
      </View>
      {kid ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(14), padding: u(12), borderRadius: u(22), backgroundColor: KC.surface, borderWidth: u(2), borderColor: KC.line }}>
          <View style={{ width: u(64), height: u(64), borderRadius: u(32), alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface2 }}>
            <Txt size={u(34)} style={{ lineHeight: u(42) }}>{avatarEmoji(kid.profile.avatar)}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="extrabold" size={u(26)} color={KC.text} numberOfLines={1}>{kid.profile.name}</Txt>
            <Txt size={u(20)} color={KC.text2}>{kid.profile.band.replace('-', '–')} {t('krYears' as never)}</Txt>
          </View>
        </View>
      ) : null}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: u(6), paddingBottom: u(10) }}>
        {sections.map((s) => (
          <View key={s.key} style={{ gap: u(4) }}>
            {s.items.length > 1 || s.key !== 'home' ? <Txt weight="extrabold" size={u(20)} color={KC.accent} style={{ paddingHorizontal: u(8), paddingTop: u(8), letterSpacing: u(1) }}>{t(s.label as never).toUpperCase()}</Txt> : null}
            {s.items.map((i) => row(i.key, t(i.label as never), () => router.replace(tvTarget(i.to.pathname, i.to.params?.tab) as never), { first: focusFirst && i.key === active }))}
          </View>
        ))}
      </ScrollView>
      {row('pause', t('kpzBtn' as never), () => setPause(true), { icon: 'moon' })}
      {row('quit', t('krQuit' as never), () => router.push('/tv/kids/exit'), { icon: 'lock', gold: true })}
      <KidPrayerPause visible={pause} onClose={() => setPause(false)} />
    </View>
  );
}
