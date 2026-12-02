// Mejliss Kids, nouvelle base (validée par Epok le 02/12) : accueil et rubriques (Regarder, Apprendre, Activités) en grandes cartes sur fond de jardin.
// Même format que le site et la télévision. Les cartes ouvrent les écrans existants ; « Changer de profil » et « Quitter » demandent le code parent.
import React from 'react';
import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { SITE_URL } from '@/lib/config';
import { KC } from '@/lib/kids';
import { bgUrl, gardenMessage, type Garden } from '@/lib/garden';
import { KTxt, KScreen } from '@/components/kids/KidUi';
import { KidPrayerPause } from '@/components/kids/KidPrayerPause';
import { bandScale, barActive, zoneCards, zoneHomeCards, zoneOf, type NavTarget, type ZoneCard } from '@/lib/kidNav';
import type { KidSummary } from '@/lib/types';

const GOLD = '#F5B63D'; const NAVY = '#0F2147';
const go = (to: NavTarget) => router.push({ pathname: to.pathname as never, params: to.params } as never);

function Card({ c, style, t, h, onPress }: { c: ZoneCard; style: string; t: (k: never) => string; h: number; onPress: () => void }) {
  const uri = c.art === 'jardin' ? bgUrl(SITE_URL, style, false) : `${SITE_URL}/kids/img/${style}/entree-${c.art}.webp`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t(c.title as never)} onPress={onPress}
      style={{ flex: 1, height: h, borderRadius: 24, overflow: 'hidden', backgroundColor: '#fff', elevation: 4 }}>
      <Image source={{ uri }} style={{ flex: 1, width: '100%' }} resizeMode="cover" accessible={false} />
      <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, minHeight: 74 }}>
        <KTxt weight="extrabold" size={16} color={NAVY} numberOfLines={2}>{t(c.title as never)}</KTxt>
        <KTxt size={13} color="#4A5B7C" numberOfLines={2}>{t(c.sub as never)}</KTxt>
      </View>
    </Pressable>
  );
}

function Util({ icon, title, sub, gold, h, onPress }: { icon: 'repeat' | 'lock'; title: string; sub: string; gold?: boolean; h: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
      style={{ flex: 1, height: h, borderRadius: 24, overflow: 'hidden', backgroundColor: '#1B2F63', borderWidth: 3, borderColor: gold ? GOLD : 'rgba(255,255,255,0.35)', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' }}><Feather name={icon} size={30} color={NAVY} /></View>
      </View>
      <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
        <KTxt weight="extrabold" size={16} numberOfLines={2}>{title}</KTxt>
        <KTxt size={13} color="#D7E2FF" numberOfLines={2}>{sub}</KTxt>
      </View>
    </Pressable>
  );
}

export default function KidsZone() {
  const { t: tt, feat } = useSession();
  const t = tt as unknown as (k: never, v?: Record<string, string | number>) => string;
  const { kid, kidApi, epoch } = useKid();
  const { z } = useLocalSearchParams<{ z?: string }>();
  const { width } = useWindowDimensions();
  const [pause, setPause] = React.useState(false);
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = useAsync(() => kidApi.get<Garden>('/kids/garden').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!kid) return <Redirect href="/kids" />;
  const zone = zoneOf(z);
  const learning = sum.data?.learning !== false;
  const style = g.data?.style === 'realiste' ? 'realiste' : 'enfantin';
  const sc = bandScale(kid.profile.band);
  const cols = width >= 900 ? 4 : 2;
  const gap = 12;
  const cardH = Math.round(210 * sc.text);
  const cards = zone === 'home' ? zoneHomeCards(learning, feat) : zoneCards(zone, learning, feat);
  const exit = (to: 'profile' | 'site') => router.push({ pathname: '/kids/exit', params: to === 'profile' ? { to: 'profile' } : {} } as never);
  const msg = g.data ? gardenMessage(g.data) : null;
  const tools = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Pressable accessibilityRole="button" onPress={() => exit('profile')} style={{ flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', backgroundColor: 'rgba(255,255,255,0.14)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 }}>
        <Feather name="repeat" size={18} color="#fff" /><KTxt weight="extrabold" size={14} numberOfLines={1}>{t('kzSwap' as never)}</KTxt>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => exit('site')} style={{ flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: GOLD, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 }}>
        <Feather name="lock" size={18} color={NAVY} /><KTxt weight="extrabold" size={14} color={NAVY} numberOfLines={1}>{t('kzQuit' as never)}</KTxt>
      </Pressable>
    </View>
  );
  const rows: React.ReactNode[] = [];
  const items: React.ReactNode[] = cards.map((c) => <Card key={c.key} c={c} style={style} t={t as never} h={cardH} onPress={() => go(c.to)} />);
  if (zone === 'home') {
    items.push(<Util key="swap" icon="repeat" title={t('kzSwap' as never)} sub={t('kzSwapSub' as never)} h={cardH} onPress={() => exit('profile')} />);
    items.push(<Util key="quit" icon="lock" gold title={t('kzQuit' as never)} sub={t('kzQuitSub' as never)} h={cardH} onPress={() => exit('site')} />);
  }
  for (let i = 0; i < items.length; i += cols) {
    const row = items.slice(i, i + cols);
    while (row.length < cols) row.push(<View key={`s${i}${row.length}`} style={{ flex: 1 }} />);
    rows.push(<View key={i} style={{ flexDirection: 'row', gap }}>{row}</View>);
  }
  const titleKey = zone === 'watch' ? 'kdMWatch' : zone === 'learn' ? 'kdMLearn' : 'kdMAct';
  const subKey = zone === 'watch' ? 'kzWatchSub' : zone === 'learn' ? 'kzLearnSub' : 'kzActSub';
  return (
    <KScreen bar={barActive('zone', zone)}>
      <Image source={{ uri: bgUrl(SITE_URL, style, true) }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" accessible={false} />
      <View style={{ position: 'absolute', width: '100%', height: '100%', backgroundColor: zone === 'home' ? 'rgba(15,33,71,0.45)' : 'rgba(15,33,71,0.82)' }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 }}>
          <KTxt weight="extrabold" size={18} color={GOLD} style={{ flex: 1, letterSpacing: 2 }}>MEJLISS KIDS</KTxt>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFD27A', alignItems: 'center', justifyContent: 'center' }}><KTxt weight="extrabold" color={NAVY}>{kid.profile.name.slice(0, 1).toUpperCase()}</KTxt></View>
          {sum.data ? <View accessibilityLabel={t('kdStarsTotal' as never, { n: sum.data.stars })} style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 20, justifyContent: 'center', backgroundColor: GOLD }}><KTxt weight="extrabold" size={15} color={NAVY}>⭐ {sum.data.stars}</KTxt></View> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('kpzBtn' as never)} hitSlop={6} onPress={() => setPause(true)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', backgroundColor: 'rgba(255,255,255,0.14)' }}>
            <Feather name="moon" size={20} color="#fff" />
          </Pressable>
        </View>
        {zone === 'home' ? (
          <View style={{ gap: 6, paddingTop: 10 }}>
            <KTxt weight="extrabold" size={Math.round(34 * sc.text)} accessibilityRole="header" style={{ lineHeight: Math.round(40 * sc.text) }}>{t('kdHello' as never, { name: kid.profile.name })}</KTxt>
            {msg ? <KTxt size={16} color="#D7E2FF" accessibilityLiveRegion="polite">{t(msg as never)}</KTxt> : null}
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/kids/garden' } as never)} style={{ marginTop: 8, minHeight: 56, borderRadius: 22, backgroundColor: GOLD, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Feather name="droplet" size={22} color={NAVY} /><KTxt weight="extrabold" size={19} color={NAVY}>{t('kdHeroCta' as never)}</KTxt>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 12, paddingTop: 4 }}>
            {tools}
            <View style={{ gap: 4 }}>
              <KTxt weight="extrabold" size={Math.round(34 * sc.text)} accessibilityRole="header">{t(titleKey as never)}</KTxt>
              <KTxt size={15} color="#D7E2FF">{t(subKey as never)}</KTxt>
            </View>
          </View>
        )}
        <View style={{ gap }}>{rows}</View>
      </ScrollView>
      <KidPrayerPause visible={pause} onClose={() => setPause(false)} />
    </KScreen>
  );
}
