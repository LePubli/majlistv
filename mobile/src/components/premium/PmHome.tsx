// Sections de l'accueil « Premium » qui n'existaient pas dans l'application (mêmes contenus et même ordre que le site) :
// la une, la rangée des Shorts, le bandeau « Mon espace Apprendre » et « La découverte continue ».
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, FlatList, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useAsync } from '@/lib/useAsync';
import { useFormatName } from '@/lib/formats';
import type { Card } from '@/lib/types';
import { colors, gradientFor, veil } from '@/lib/theme';
import { minutesLabel, thumbOf } from '@/lib/media';
import { playableList } from '@/lib/shorts';
import { Txt } from '../ui';
import { GUTTER } from '../Rail';
import { OverlayTitle, PlayDot, Tag } from './OverlayTitle';

const CTA_BG = '#E9ECEF';
const CTA_FG = '#0A0C14';

/** La une : grande image, catégorie, titre en majuscules, intervenant, format et durée, deux boutons, points. */
export function PmHero({ items }: { items: Card[] }) {
  const { t, user, feat, favs, toggleFav } = useSession();
  const fmtName = useFormatName();
  const { width, height } = useWindowDimensions();
  const ref = useRef<FlatList<Card>>(null);
  const [i, setI] = useState(0);
  const [reduced, setReduced] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {}); }, []);
  useEffect(() => {
    if (reduced || items.length < 2) return undefined;
    const id = setTimeout(() => { const n = (i + 1) % items.length; ref.current?.scrollToIndex({ index: n, animated: true }); setI(n); }, 8000);
    return () => clearTimeout(id);
  }, [i, reduced, items.length]);
  const h = Math.round(Math.max(430, Math.min(width * 1.55, height * 0.74, 640)));
  const listOn = feat('favorites');
  return (
    <View>
      <FlatList
        ref={ref} horizontal pagingEnabled data={items} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
        renderItem={({ item: x }) => {
          const uri = thumbOf(x);
          const meta = [fmtName(x.format), minutesLabel(x.durationSeconds, t)].filter(Boolean).join('  •  ');
          const mine = favs.has(x.id);
          const open = () => router.push({ pathname: '/talk/[id]', params: { id: x.id } });
          return (
            <View style={{ width, height: h, justifyContent: 'flex-end' }}>
              <LinearGradient colors={gradientFor(x.id)} style={{ position: 'absolute', inset: 0 }} />
              {uri ? <Image source={{ uri }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={200} /> : null}
              <LinearGradient colors={[veil(0.05), veil(0.35), veil(0.88), colors.bg]} locations={[0, 0.45, 0.76, 1]} style={{ position: 'absolute', inset: 0 }} />
              <View style={{ paddingHorizontal: GUTTER, paddingBottom: 40, gap: 9 }}>
                {x.category ? (
                  <View style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(11,33,57,0.72)' }}>
                    <Txt weight="extrabold" size={11} color="#fff" style={{ textTransform: 'uppercase' }}>{x.category}</Txt>
                  </View>
                ) : null}
                <Txt size={26} color="#fff" numberOfLines={3} accessibilityRole="header" style={{ textTransform: 'uppercase', lineHeight: 31 }}>{x.title}</Txt>
                {x.speaker ? <Txt size={20} color="#fff" numberOfLines={1}>{x.speaker}</Txt> : null}
                {meta ? <Txt size={12} color={colors.text2}>{meta}</Txt> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                  <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 6, justifyContent: 'center', backgroundColor: CTA_BG, opacity: pressed ? 0.85 : 1 })}>
                    <Txt weight="bold" size={14} color={CTA_FG}>{`▶  ${t('watchNow')}`}</Txt>
                  </Pressable>
                  {listOn ? (
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: mine }} onPress={() => (user ? void toggleFav(x.id) : router.push({ pathname: '/login', params: { mode: 'register' } }))}
                      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 6, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(10,28,49,0.55)', opacity: pressed ? 0.85 : 1 })}>
                      <Txt weight="bold" size={14} color="#fff">{`${mine ? '✓' : '+'}  ${t('lbMyList')}`}</Txt>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          );
        }}
      />
      {items.length > 1 ? (
        <View accessibilityRole="tablist" style={{ position: 'absolute', bottom: 14, start: 0, end: 0, flexDirection: 'row', justifyContent: 'center', gap: 9 }}>
          {items.map((x, k) => (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityLabel={t('heroGoTo', { n: k + 1 })} accessibilityState={{ selected: k === i }} hitSlop={8}
              onPress={() => { ref.current?.scrollToIndex({ index: k, animated: true }); setI(k); }}
              style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: k === i ? colors.goldLight : 'rgba(255,255,255,0.4)' }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Derniers Shorts : cartes verticales ; un appui ouvre le fil sur le Short choisi. */
export function PmShorts() {
  const { api, t, config, feat } = useSession();
  const { width } = useWindowDimensions();
  const on = feat('shorts');
  const list = useAsync(async () => (on ? playableList(await api.get<unknown>('/shorts', { limit: 10 }).catch(() => [])) : []), [on]);
  const items = list.data ?? [];
  if (!on || !items.length) return null;
  const w = Math.round(Math.min(220, Math.max(130, width * 0.385)));
  const brand = (config?.appName ?? 'Mejliss TV').replace(/\s*TV$/i, '');
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: GUTTER }}>
        <Txt weight="bold" size={16} color={colors.muted} accessibilityRole="header" style={{ flexShrink: 1 }}>{brand} <Txt weight="bold" size={16} color={colors.goldLight}>{t('shrTitle')}</Txt> · {t('pmShortsSub')}</Txt>
        <Pressable accessibilityRole="link" onPress={() => router.push('/shorts')} hitSlop={10}>
          <Txt weight="bold" size={12} color={colors.text2}>{t('pmShortsAll')} ›</Txt>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
        {items.map((s) => (
          <Pressable key={s.id} accessibilityRole="link" accessibilityLabel={s.title} onPress={() => router.push({ pathname: '/shorts', params: { id: s.id } })}
            style={({ pressed }) => ({ width: w, aspectRatio: 9 / 16, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.panel, opacity: pressed ? 0.85 : 1 })}>
            <LinearGradient colors={gradientFor(s.id)} style={{ position: 'absolute', inset: 0 }} />
            {s.posterUrl ? <Image source={{ uri: s.posterUrl }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} /> : null}
            <OverlayTitle title={s.title} />
            <Tag label={t('pmShortTag')} />
            <PlayDot />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** Bandeau « Mon espace Apprendre ». */
export function PmLearnBanner() {
  const { t } = useSession();
  return (
    <LinearGradient colors={['#0E2A55', '#08152E', '#05070D']} style={{ marginHorizontal: GUTTER, borderRadius: 16, borderWidth: 1, borderColor: colors.borderStrong, padding: 20, gap: 12 }}>
      <Txt size={30} color="#fff" accessibilityRole="header" style={{ lineHeight: 34 }}>{t('pmLearnTitle')}</Txt>
      <Txt size={15} color={colors.text2} style={{ lineHeight: 22 }}>{t('pmLearnSub')}</Txt>
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/learn')} style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 46, paddingHorizontal: 22, borderRadius: 10, justifyContent: 'center', backgroundColor: colors.gold, opacity: pressed ? 0.85 : 1 })}>
        <Txt weight="bold" size={15} color="#fff">{`▶  ${t('pmLearnResume')}`}</Txt>
      </Pressable>
    </LinearGradient>
  );
}

/** Fin de page : « La découverte continue. » */
export function PmDiscover() {
  const { t } = useSession();
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingVertical: 12 }}>
      <Txt size={26} color="#fff" accessibilityRole="header" style={{ textAlign: 'center', lineHeight: 32 }}>{t('pmDiscoverTitle')}</Txt>
      <Txt size={14} color={colors.muted} style={{ textAlign: 'center' }}>{t('pmDiscoverSub')}</Txt>
      <Pressable accessibilityRole="link" onPress={() => router.navigate('/talks')} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 22, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
        <Txt weight="bold" size={14} color="#fff">{`${t('pmDiscoverCta')}  →`}</Txt>
      </Pressable>
    </View>
  );
}
