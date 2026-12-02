// Mejliss Kids sur la télé, nouvelle base (validée par Epok le 02/12) : accueil et rubriques en grandes cartes sur fond de jardin.
// Tout se commande à la télécommande (flèches, OK). « Retour » ne quitte pas l'espace : « Changer de profil » et « Quitter » demandent le code parent.
import React, { useEffect } from 'react';
import { BackHandler, Image, ScrollView, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { SITE_URL } from '@/lib/config';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { bgUrl, gardenMessage, type Garden } from '@/lib/garden';
import { Txt } from '@/components/ui';
import { Focusable } from '@/components/tv/Focusable';
import { kidBar, zoneCards, zoneHomeCards, zoneOf, type NavTarget, type ZoneCard } from '@/lib/kidNav';
import type { KidSummary } from '@/lib/types';

const GOLD = '#F5B63D'; const NAVY = '#0F2147';
type T = (k: never, v?: Record<string, string | number>) => string;

/** Adresse télé d'une destination : les écrans de la télé sont sous /tv/kids ; `family` ouvre la vue Famille du jardin. */
export function tvDest(to: NavTarget): { pathname: string; params?: Record<string, string> } {
  const pathname = to.pathname.replace(/^\/kids/, '/tv/kids');
  return to.params?.tab === 'family' ? { pathname, params: { view: 'family' } } : { pathname, params: to.params };
}
const go = (to: NavTarget) => router.push(tvDest(to) as never);

export default function TvKidsZone() {
  const { t: tt, feat, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const win = useWindowDimensions();
  const { kid, kidApi, epoch } = useKid();
  const { z } = useLocalSearchParams<{ z?: string }>();
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = useAsync(() => kidApi.get<Garden>('/kids/garden').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  // « Retour » : sur une rubrique, revient à l'accueil ; sur l'accueil, il est absorbé (on ne quitte pas l'espace).
  const zone = zoneOf(z);
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (zone !== 'home') router.replace('/tv/kids/zone'); return true; });
    return () => s.remove();
  }, [zone]);
  if (!kid) return <Redirect href="/tv/kids" />;
  const learning = sum.data?.learning !== false;
  const style = g.data?.style === 'realiste' ? 'realiste' : 'enfantin';
  const tvFeat = (id: string) => (id === 'shorts' ? false : feat(id)); // les shorts n'ont pas d'écran sur la télé
  const cards = zone === 'home' ? zoneHomeCards(learning, feat) : zoneCards(zone, learning, tvFeat);
  const pad = u(96); const gap = u(24);
  const cols = zone === 'home' ? cards.length + 2 : Math.min(4, Math.max(2, cards.length));
  const exit = (to: 'profile' | 'site') => router.push({ pathname: '/tv/kids/exit', params: to === 'profile' ? { to: 'profile' } : {} } as never);
  const msg = g.data ? gardenMessage(g.data) : null;
  const cardW = (win.width - 2 * pad - gap * (cols - 1)) / cols;
  const cardH = zone === 'home' ? u(440) : Math.min(u(400), (win.height - u(470)) / Math.ceil(cards.length / cols) - gap);

  const card = (c: ZoneCard, i: number) => {
    const uri = c.art === 'jardin' ? bgUrl(SITE_URL, style, false) : `${SITE_URL}/kids/img/${style}/entree-${c.art}.webp`;
    return (
      <Focusable key={c.key} first={i === 0} ring ringColor={GOLD} scale={1.04} radius={u(32)} accessibilityRole="button" accessibilityLabel={t(c.title as never)} onPress={() => go(c.to)} style={{ width: cardW, height: cardH }}>
        <View style={{ flex: 1, borderRadius: u(28), overflow: 'hidden', backgroundColor: '#fff' }}>
          <Image source={{ uri }} style={{ flex: 1, width: '100%' }} resizeMode="cover" />
          <View style={{ paddingHorizontal: u(22), paddingTop: u(14), paddingBottom: u(16) }}>
            <Txt weight="extrabold" size={u(32)} color={NAVY} numberOfLines={1}>{t(c.title as never)}</Txt>
            <Txt size={u(22)} color="#4A5B7C" numberOfLines={2}>{t(c.sub as never)}</Txt>
          </View>
        </View>
      </Focusable>
    );
  };
  const util = (key: string, icon: 'repeat' | 'lock', title: string, sub: string, gold: boolean, to: 'profile' | 'site') => (
    <Focusable key={key} ring ringColor={GOLD} scale={1.04} radius={u(32)} accessibilityRole="button" accessibilityLabel={title} onPress={() => exit(to)} style={{ width: cardW, height: cardH }}>
      <View style={{ flex: 1, borderRadius: u(28), overflow: 'hidden', backgroundColor: '#1B2F63', borderWidth: u(4), borderColor: gold ? GOLD : 'rgba(255,255,255,0.35)', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: u(150), height: u(150), borderRadius: u(75), backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' }}><Feather name={icon} size={u(72)} color={NAVY} /></View>
        </View>
        <View style={{ paddingHorizontal: u(22), paddingBottom: u(18) }}>
          <Txt weight="extrabold" size={u(30)} color="#fff" numberOfLines={2}>{title}</Txt>
          <Txt size={u(22)} color="#D7E2FF" numberOfLines={1}>{sub}</Txt>
        </View>
      </View>
    </Focusable>
  );
  const pill = (key: string, label: string, icon: string, on: boolean, onPress: () => void, gold = false) => (
    <Focusable key={key} ring={false} scale={1.06} radius={999} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress}>
      {(f) => (
        <View style={{ height: u(60), paddingHorizontal: u(26), borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: u(10), borderWidth: u(3),
          borderColor: f ? '#fff' : on || gold ? GOLD : 'rgba(255,255,255,0.4)', backgroundColor: f ? '#fff' : on || gold ? GOLD : 'rgba(15,33,71,0.55)' }}>
          <Feather name={icon as keyof typeof Feather.glyphMap} size={u(26)} color={f || on || gold ? NAVY : '#fff'} />
          <Txt weight="extrabold" size={u(26)} color={f || on || gold ? NAVY : '#fff'}>{label}</Txt>
        </View>
      )}
    </Focusable>
  );
  const titleKey = zone === 'watch' ? 'kdMWatch' : zone === 'learn' ? 'kdMLearn' : 'kdMAct';
  const subKey = zone === 'watch' ? 'kzWatchSub' : zone === 'learn' ? 'kzLearnSub' : 'kzActSub';
  return (
    <View style={[{ flex: 1, backgroundColor: NAVY }, dirStyle]}>
      <Image source={{ uri: bgUrl(SITE_URL, style, false) }} style={{ position: 'absolute', width: win.width, height: win.height }} resizeMode="cover" />
      <View style={{ position: 'absolute', width: win.width, height: win.height, backgroundColor: zone === 'home' ? 'rgba(15,33,71,0.45)' : 'rgba(15,33,71,0.82)' }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: pad, paddingTop: u(56), paddingBottom: u(40), gap: u(24) }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(18) }}>
          <Txt weight="extrabold" size={u(32)} color={GOLD} style={{ flex: 1, letterSpacing: u(4) }}>MEJLISS KIDS</Txt>
          <View style={{ width: u(64), height: u(64), borderRadius: u(32), backgroundColor: '#FFD27A', alignItems: 'center', justifyContent: 'center' }}><Txt weight="extrabold" size={u(30)} color={NAVY}>{kid.profile.name.slice(0, 1).toUpperCase()}</Txt></View>
          <Txt weight="extrabold" size={u(30)} color="#fff">{kid.profile.name}</Txt>
          {sum.data ? <View accessibilityLabel={t('kdStarsTotal' as never, { n: sum.data.stars })} style={{ height: u(56), paddingHorizontal: u(20), borderRadius: u(28), backgroundColor: GOLD, justifyContent: 'center' }}><Txt weight="extrabold" size={u(30)} color={NAVY}>⭐ {sum.data.stars}</Txt></View> : null}
          {zone !== 'home' ? <>{pill('swap', t('kzSwap' as never), 'repeat', false, () => exit('profile'))}{pill('quit', t('kzQuit' as never), 'lock', false, () => exit('site'), true)}</> : null}
        </View>
        {zone === 'home' ? (
          <View style={{ gap: u(10), paddingTop: u(30), paddingBottom: u(60) }}>
            <Txt weight="extrabold" size={u(76)} color="#fff" accessibilityRole="header">{t('kdHello' as never, { name: kid.profile.name })}</Txt>
            {msg ? <Txt size={u(34)} color="#D7E2FF">{t(msg as never)}</Txt> : null}
            <View style={{ flexDirection: 'row', marginTop: u(14) }}>
              <Focusable ring={false} scale={1.05} radius={u(30)} accessibilityRole="button" accessibilityLabel={t('kdHeroCta' as never)} onPress={() => router.push('/tv/kids/garden' as never)}>
                {(f) => (
                  <View style={{ height: u(84), width: u(520), borderRadius: u(30), backgroundColor: GOLD, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: u(12), borderWidth: u(5), borderColor: f ? '#fff' : GOLD }}>
                    <Feather name="droplet" size={u(32)} color={NAVY} /><Txt weight="extrabold" size={u(32)} color={NAVY}>{t('kdHeroCta' as never)}</Txt>
                  </View>
                )}
              </Focusable>
            </View>
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: u(14), flexWrap: 'wrap' }}>
              {kidBar(learning, feat).map(([k, label, icon, to]) => pill(k, t(label as never), icon, k === zone, () => (k === 'home' ? router.replace('/tv/kids/zone') : k === 'story' ? go(to) : router.replace(tvDest(to) as never))))}
            </View>
            <View style={{ gap: u(6) }}>
              <Txt weight="extrabold" size={u(68)} color="#fff" accessibilityRole="header">{t(titleKey as never)}</Txt>
              <Txt size={u(30)} color="#D7E2FF">{t(subKey as never)}</Txt>
            </View>
          </>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {cards.map(card)}
          {zone === 'home' ? <>{util('swap', 'repeat', t('kzSwap' as never), t('kzSwapSub' as never), false, 'profile')}{util('quit', 'lock', t('kzQuit' as never), t('kzQuitSub' as never), true, 'site')}</> : null}
        </View>
        {zone === 'home' ? <View style={{ flexDirection: 'row', gap: u(36) }}><Txt size={u(26)} color="#D7E2FF">←↑↓→ {t('kdMenu' as never)}</Txt></View> : null}
      </ScrollView>
    </View>
  );
}
