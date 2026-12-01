// Mejliss Kids, étape 6 : le Jardin de la foi, accueil de l'espace enfant sur le téléphone (maquettes validées par Epok le 30/11).
// Quatre onglets en bas : Mon jardin, Activités, Histoires (écran existant), Famille. Aucun chiffre de points n'est montré.
// Le décor n'est jamais retourné en arabe ; les textes et la place des plantes s'inversent.
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { SITE_URL } from '@/lib/config';
import { KC, avatarEmoji } from '@/lib/kids';
import { STAGES, bgUrl, gardenLayout, gardenMessage, plantUrl, soilUrl, type Garden } from '@/lib/garden';
import { KButton, KScreen, KTxt } from '@/components/kids/KidUi';
import { KidPrayerPause } from '@/components/kids/KidPrayerPause';
import { barActive, bandScale } from '@/lib/kidNav';
import type { KidSummary } from '@/lib/types';

type Tab = 'mine' | 'acts' | 'family';
type T = (k: never, v?: Record<string, string | number>) => string;

function Plant({ style, stage, thirsty, size, label }: { style: string; stage: number; thirsty: boolean; size: number; label?: string }) {
  return (
    <View style={{ width: size, height: size }} accessible={!!label} accessibilityLabel={label}>
      <Image source={{ uri: soilUrl(SITE_URL, style) }} style={{ position: 'absolute', left: size * 0.15, top: size * 0.83, width: size * 0.7, height: size * 0.14 }} />
      {/* Plante qui a soif : en attendant ses images, le stade atteint un peu terni. */}
      <Image source={{ uri: plantUrl(SITE_URL, style, stage, thirsty) }} style={{ width: size, height: size, opacity: 1 }} />
    </View>
  );
}

export default function KidsGarden() {
  const { t: tt, isRTL, feat } = useSession();
  const t = tt as unknown as T;
  const { kid, kidApi, epoch } = useKid();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'acts' || params.tab === 'family' ? params.tab : 'mine');
  const [pause, setPause] = useState(false);
  // Les entrées de la barre et du menu rouvrent l'écran avec un autre onglet (Agir, Famille) : on suit le paramètre.
  useEffect(() => { setTab(params.tab === 'acts' || params.tab === 'family' ? params.tab : 'mine'); }, [params.tab]);
  const sum = useAsync(() => kidApi.get<KidSummary>('/kids/summary').catch(() => null), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const sc = bandScale(kid?.profile.band ?? '');
  const [sel, setSel] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const g = useAsync(() => kidApi.get<Garden>('/kids/garden'), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!kid) return <Redirect href="/kids" />;
  const st = (n: number) => t(`kgSt${Math.min(STAGES, Math.max(1, n))}` as never);
  const portrait = height >= width;
  const sceneW = width - 24;
  const sceneH = Math.round(Math.min(height * 0.55, sceneW * (portrait ? 1.35 : 0.56)));

  const scene = (body: React.ReactNode) => (
    <View style={{ marginHorizontal: 12, height: sceneH, borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: KC.line, backgroundColor: KC.bg }}>
      <Image source={{ uri: bgUrl(SITE_URL, g.data!.style, portrait) }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
      {body}
    </View>
  );

  const mine = () => {
    const d = g.data!;
    const msg = gardenMessage(d);
    const heroH = Math.round(Math.min(height * 0.46, sceneW * (portrait ? 1.1 : 0.5)));
    const size = Math.round(heroH * 0.72);
    const today: [string, string, string, () => void][] = [
      ...(feat('audyn') ? [['kdTodayStory', '🌙', 'stories', () => router.push('/kids/stories')] as [string, string, string, () => void]] : []),
      ['kdTodayQuiz', '🧠', 'quiz', () => router.push('/kids/quiz')],
      ['kdTodayAct', '🌱', 'acts', () => router.replace({ pathname: '/kids/garden', params: { tab: 'acts' } } as never)],
    ];
    return (
      <>
        {/* Accueil immersif : le décor du jardin en grand, le bonjour et le bouton doré par-dessus. */}
        <View style={{ marginHorizontal: 12, height: heroH, borderRadius: 28, overflow: 'hidden', borderWidth: 2, borderColor: KC.line, backgroundColor: KC.bg }}>
          <Image source={{ uri: bgUrl(SITE_URL, d.style, portrait) }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />
          <View style={{ position: 'absolute', left: (sceneW - size) / 2, top: heroH * 0.9 - size * 0.9 }}>
            <Plant style={d.style} stage={d.stage} thirsty={d.thirsty} size={size} label={t('kgAlt' as never, { s: st(d.stage) })} />
          </View>
          <View style={{ position: 'absolute', top: 0, start: 0, end: 0, padding: 16, backgroundColor: 'rgba(10,16,56,0.55)' }}>
            <KTxt weight="extrabold" size={Math.round(24 * sc.text)} accessibilityRole="header" numberOfLines={2}>{t('kdHello' as never, { name: kid!.profile.name })}</KTxt>
            <KTxt size={14} color={KC.text2} accessibilityLiveRegion="polite">{t(msg as never)}{msg === 'kgGrow' ? ` ${t('kgNext' as never, { s: st(d.stage + 1) })}` : ''}</KTxt>
          </View>
          <View style={{ position: 'absolute', bottom: 14, start: 14, end: 14 }}>
            <KButton label={t('kdHeroCta' as never)} icon={<Feather name="droplet" size={20} color={KC.onAccent} />} onPress={() => router.replace({ pathname: '/kids/garden', params: { tab: 'acts' } } as never)} />
          </View>
        </View>
        <View style={{ paddingHorizontal: 12, gap: 10 }}>
          <KTxt weight="extrabold" size={Math.round(20 * sc.text)} accessibilityRole="header">{t('kdToday' as never)}</KTxt>
          <View style={{ flexDirection: sc.compact ? 'column' : 'row', gap: 10 }}>
            {today.map(([k, emoji, , go]) => (
              <Pressable key={k} accessibilityRole="button" onPress={go}
                style={{ flex: 1, minHeight: sc.tile, borderRadius: 22, padding: 12, flexDirection: sc.compact ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
                <KTxt size={Math.round(34 * sc.text)} style={{ lineHeight: Math.round(44 * sc.text) }}>{emoji}</KTxt>
                <KTxt weight="extrabold" size={Math.round(15 * sc.text)} style={{ textAlign: 'center' }}>{t(k as never)}</KTxt>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ marginHorizontal: 12, padding: 16, gap: 12, borderRadius: 22, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
            <KTxt weight="extrabold" size={18}>{st(d.stage)}</KTxt>
            <KTxt size={14} color={KC.text2}>{t('kgOf' as never, { n: d.stage })}</KTxt>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={t('kgSteps' as never)}>
            {Array.from({ length: STAGES }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: i + 1 === d.stage ? KC.surface2 : 'rgba(10,16,56,0.5)' }}>
                <Image source={{ uri: plantUrl(SITE_URL, d.style, i + 1) }} style={{ width: 40, height: 40 }} accessibilityLabel={st(i + 1)} />
              </View>
            ))}
          </View>
        </View>
      </>
    );
  };

  const acts = () => {
    const items: [string, (() => void) | null][] = [
      ['video', () => router.push('/kids/home')], ['quiz', () => router.push('/kids/home')], ['tquiz', () => router.push('/kids/quiz')],
      ...(feat('audyn') ? [['story', () => router.push('/kids/stories')] as [string, () => void]] : []), ['action', () => router.push('/kids/home')],
      ['voyage', () => router.push('/kids/voyage')], ['defi', () => router.push('/kids/challenges')], ['jeu', () => router.push('/kids/games')], ['aventure', () => router.push('/kids/adventure')],
    ];
    return (
      <View style={{ paddingHorizontal: 12, gap: 10 }}>
        <KTxt color={KC.text2}>{t('kgActSub' as never)}</KTxt>
        {items.map(([k, go]) => (
          <Pressable key={k} accessibilityRole="button" disabled={!go} accessibilityState={{ disabled: !go }} onPress={go ?? undefined}
            style={{ minHeight: 64, padding: 12, borderRadius: 18, gap: 2, backgroundColor: KC.surface, borderWidth: 2, borderColor: go ? KC.line : KC.lineSoft, opacity: go ? 1 : 0.6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <KTxt weight="extrabold" size={16}>{t(`kgA_${k}` as never)}</KTxt>
              {!go ? <KTxt size={12} color={KC.text2}>{t('kgSoon' as never)}</KTxt> : null}
            </View>
            <KTxt size={13} color={KC.text2}>{t(`kgAd_${k}` as never)}</KTxt>
          </Pressable>
        ))}
      </View>
    );
  };

  const family = () => {
    const d = g.data!;
    const L = gardenLayout(d.family.length, { portrait, page });
    const pick = sel != null ? d.family[sel] : null;
    return (
      <>
        {scene(<>
          {L.slots.map((s) => {
            const k = d.family[s.index];
            const size = sceneH * s.h / 100;
            const cx = (isRTL ? 100 - s.x : s.x) * sceneW / 100;
            const foot = sceneH * s.y / 100;
            return (
              <View key={k.id} style={{ position: 'absolute', left: cx - size / 2, top: foot - size * 0.9, width: size, alignItems: 'center' }}>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: sel === s.index }}
                  accessibilityLabel={`${t('kgPlantOf' as never, { k: k.name })} : ${st(k.stage)}${k.thirsty ? ` (${t('kgThirstyShort' as never)})` : ''}`}
                  onPress={() => setSel(sel === s.index ? null : s.index)}
                  style={{ borderRadius: 16, backgroundColor: sel === s.index ? 'rgba(255,200,61,0.2)' : 'transparent' }}>
                  <Plant style={d.style} stage={k.stage} thirsty={k.thirsty} size={size} />
                </Pressable>
                <View style={{ marginTop: 2, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(10,16,56,0.88)' }}>
                  <KTxt size={12} weight="extrabold" numberOfLines={1}>{k.me ? t('kgMe' as never, { s: k.name }) : k.name}</KTxt>
                </View>
              </View>
            );
          })}
          {L.pages > 1 ? (
            <View style={{ position: 'absolute', top: 10, end: 10, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 4, borderRadius: 22, backgroundColor: 'rgba(10,16,56,0.88)' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('kgPrev' as never)} disabled={L.page === 0} onPress={() => { setPage(L.page - 1); setSel(null); }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface2, opacity: L.page === 0 ? 0.4 : 1 }}><Feather name={isRTL ? 'chevron-right' : 'chevron-left'} size={20} color={KC.text} /></Pressable>
              <KTxt size={13}>{L.page + 1} / {L.pages}</KTxt>
              <Pressable accessibilityRole="button" accessibilityLabel={t('kgNextPage' as never)} disabled={L.page >= L.pages - 1} onPress={() => { setPage(L.page + 1); setSel(null); }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface2, opacity: L.page >= L.pages - 1 ? 0.4 : 1 }}><Feather name={isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={KC.text} /></Pressable>
            </View>
          ) : null}
        </>)}
        <KTxt style={{ paddingHorizontal: 12 }} color={KC.text2}>{t('kgFamSub' as never)}</KTxt>
        {pick ? (
          <View accessibilityLiveRegion="polite" style={{ marginHorizontal: 12, padding: 14, gap: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
            <KTxt size={30} style={{ lineHeight: 38 }}>{avatarEmoji(pick.avatar)}</KTxt>
            <View><KTxt weight="extrabold" size={17}>{pick.name}</KTxt><KTxt color={KC.text2}>{st(pick.stage)}{pick.thirsty ? ` · ${t('kgThirstyShort' as never)}` : ''}</KTxt></View>
          </View>
        ) : null}
      </>
    );
  };

  return (
    <KScreen bar={barActive('garden', tab)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 }}>
        <View style={{ flex: 1 }}>
          <KTxt size={13} weight="extrabold" color={KC.accent}>{t('kgSpace' as never)}</KTxt>
          <KTxt size={24} weight="extrabold" accessibilityRole="header">{t((tab === 'family' ? 'kgFamTitle' : tab === 'acts' ? 'kgActTitle' : 'kgTitle') as never)}</KTxt>
        </View>
        {sum.data ? (
          <View accessibilityLabel={t('kdStarsTotal' as never, { n: sum.data.stars })} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: KC.surface2, borderWidth: 2, borderColor: KC.accent }}>
            <KTxt weight="extrabold" size={15} color={KC.accent}>⭐ {sum.data.stars}</KTxt>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t('kpzBtn' as never)} hitSlop={8} onPress={() => setPause(true)}
          style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
          <Feather name="moon" size={20} color={KC.text2} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        {g.loading && !g.data ? <KTxt style={{ paddingHorizontal: 16 }} color={KC.text2}>…</KTxt> : null}
        {g.error && !g.data ? <View style={{ paddingHorizontal: 16, gap: 12 }}><KTxt color={KC.text2}>{t('common.error' as never)}</KTxt><KButton label={t('common.retry' as never)} variant="soft" onPress={g.reload} /></View> : null}
        {g.data ? (tab === 'mine' ? mine() : tab === 'acts' ? acts() : family()) : null}
      </ScrollView>
      <KidPrayerPause visible={pause} onClose={() => setPause(false)} />
    </KScreen>
  );
}
