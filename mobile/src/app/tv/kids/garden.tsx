// Mejliss Kids, étape 6 : le Jardin de la foi sur la télé (accueil de l'enfant, maquette « ordinateur et télévision » validée le 30/11).
// Mon jardin (plante, six étapes, message) et Famille (jardin de la fratrie, 12 plantes par vue puis des pages).
// Tout se commande à la télécommande ; « Retour » ne quitte pas l'espace (sortie : code parental). Aucun chiffre de points.
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { SITE_URL } from '@/lib/config';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { STAGES, bgUrl, gardenLayout, gardenMessage, plantUrl, soilUrl, type Garden } from '@/lib/garden';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';

type T = (k: never, v?: Record<string, string | number>) => string;

function Plant({ style, stage, thirsty, size }: { style: string; stage: number; thirsty: boolean; size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Image source={{ uri: soilUrl(SITE_URL, style) }} style={{ position: 'absolute', left: size * 0.15, top: size * 0.83, width: size * 0.7, height: size * 0.14 }} />
      <Image source={{ uri: plantUrl(SITE_URL, style, stage, thirsty) }} style={{ width: size, height: size, opacity: thirsty ? 0.7 : 1 }} />
    </View>
  );
}

export default function TvKidsGarden() {
  const { t: tt, feat, dirStyle, isRTL } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { width, height } = useWindowDimensions();
  const { kid, kidApi, epoch } = useKid();
  const [view, setView] = useState<'mine' | 'family'>('mine');
  const [page, setPage] = useState(0);
  const g = useAsync(() => kidApi.get<Garden>('/kids/garden'), [kid?.profile.id, epoch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (view === 'family') { setView('mine'); } return true; });
    return () => s.remove();
  }, [view]);
  if (!kid) return <Redirect href="/tv/kids" />;
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const st = (n: number) => t(`kgSt${Math.min(STAGES, Math.max(1, n))}` as never);
  const d = g.data;
  const pad = u(64);
  return (
    <View style={[{ flex: 1, backgroundColor: KC.bg }, dirStyle]}>
      {d ? <Image source={{ uri: bgUrl(SITE_URL, d.style, false) }} style={{ position: 'absolute', width, height }} resizeMode="cover" /> : null}
      <View style={{ position: 'absolute', top: 0, start: 0, end: 0, height: u(200), backgroundColor: 'rgba(10,16,56,0.55)' }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(16), paddingHorizontal: pad, paddingTop: u(40) }}>
        <View style={{ flex: 1 }}>
          <Txt weight="extrabold" size={u(24)} color={KC.accent}>{t('kgSpace' as never)}</Txt>
          <Txt weight="extrabold" size={u(52)} color={KC.text}>{t((view === 'family' ? 'kgFamTitle' : 'kgTitle') as never)}</Txt>
        </View>
        <TvButton first={view === 'mine'} label={t('kgTMine' as never)} icon="sun" onPress={() => setView('mine')} {...acc} />
        <TvButton label={t('kgTFamily' as never)} icon="users" onPress={() => { setView('family'); setPage(0); }} {...acc} />
        <TvButton label={t('kgA_tquiz' as never)} icon="help-circle" onPress={() => router.push('/tv/kids/quiz')} {...acc} />
        <TvButton label={t('kgA_defi' as never)} icon="target" onPress={() => router.push('/tv/kids/challenges')} {...acc} />
        <TvButton label={t('kgA_jeu' as never)} icon="grid" onPress={() => router.push('/tv/kids/games')} {...acc} />
        <TvButton label={t('kgA_voyage' as never)} icon="compass" onPress={() => router.push('/tv/kids/voyage')} {...acc} />
        <TvButton label={t('kgA_aventure' as never)} icon="globe" onPress={() => router.push('/tv/kids/adventure')} {...acc} />
        <TvButton label={t('kdMWatch' as never)} icon="play" onPress={() => router.push('/tv/kids/home')} {...acc} />
        {feat('audyn') ? <TvButton label={t('kgTStories' as never)} icon="moon" onPress={() => router.push('/tv/kids/stories')} {...acc} /> : null}
        <TvButton label={t('kdLeave' as never)} icon="lock" onPress={() => router.push('/tv/kids/exit')} {...acc} />
      </View>
      {g.loading && !d ? <Txt size={u(28)} color={KC.text2} style={{ paddingHorizontal: pad }}>…</Txt> : null}
      {g.error && !d ? <View style={{ paddingHorizontal: pad, flexDirection: 'row' }}><TvButton first label={t('common.retry' as never)} icon="refresh-cw" onPress={g.reload} {...acc} /></View> : null}
      {d && view === 'mine' ? (
        <>
          <View style={{ position: 'absolute', left: (width - height * 0.55) / 2, top: height * 0.72 - height * 0.55 * 0.9 }} accessible accessibilityLabel={t('kgAlt' as never, { s: st(d.stage) })}>
            <Plant style={d.style} stage={d.stage} thirsty={d.thirsty} size={height * 0.55} />
          </View>
          <View style={{ position: 'absolute', bottom: u(40), alignSelf: 'center', width: Math.min(width - 2 * pad, u(1300)), flexDirection: 'row', alignItems: 'center', gap: u(28), padding: u(24), borderRadius: u(32), backgroundColor: 'rgba(10,16,56,0.92)', borderWidth: 2, borderColor: KC.line }}>
            <View style={{ width: u(380), gap: u(6) }}>
              <Txt size={u(22)} color={KC.text2}>{t('kgOf' as never, { n: d.stage })}</Txt>
              <Txt weight="extrabold" size={u(34)} color={KC.text}>{st(d.stage)}</Txt>
              <Txt size={u(22)} color={KC.text} style={{ lineHeight: u(30) }}>{t(gardenMessage(d) as never)}</Txt>
            </View>
            <View style={{ flex: 1, flexDirection: 'row', gap: u(12) }}>
              {Array.from({ length: STAGES }, (_, i) => (
                <View key={i} style={{ flex: 1, height: u(110), borderRadius: u(20), alignItems: 'center', justifyContent: 'center', backgroundColor: i + 1 === d.stage ? KC.surface2 : 'rgba(22,33,95,0.6)', borderWidth: i + 1 === d.stage ? 4 : 2, borderColor: i + 1 === d.stage ? KC.accent : KC.line, opacity: i + 1 <= d.stage ? 1 : 0.45 }}>
                  <Image source={{ uri: plantUrl(SITE_URL, d.style, i + 1) }} style={{ width: u(84), height: u(84) }} />
                </View>
              ))}
            </View>
          </View>
        </>
      ) : null}
      {d && view === 'family' ? (() => {
        const L = gardenLayout(d.family.length, { portrait: false, page });
        return (
          <>
            {L.slots.map((s) => {
              const k = d.family[s.index];
              const size = height * s.h / 100;
              const cx = (isRTL ? 100 - s.x : s.x) * width / 100;
              return (
                <View key={k.id} style={{ position: 'absolute', left: cx - size / 2, top: height * s.y / 100 - size * 0.9, width: size, alignItems: 'center' }}
                  accessible accessibilityLabel={`${t('kgPlantOf' as never, { k: k.name })} : ${st(k.stage)}${k.thirsty ? ` (${t('kgThirstyShort' as never)})` : ''}`}>
                  <Plant style={d.style} stage={k.stage} thirsty={k.thirsty} size={size} />
                  <View style={{ paddingHorizontal: u(14), borderRadius: u(14), backgroundColor: 'rgba(10,16,56,0.88)' }}>
                    <Txt weight="extrabold" size={u(22)} color={KC.text} numberOfLines={1}>{k.me ? t('kgMe' as never, { s: k.name }) : k.name} · {st(k.stage)}</Txt>
                  </View>
                </View>
              );
            })}
            {L.pages > 1 ? (
              <View style={{ position: 'absolute', bottom: u(40), end: pad, flexDirection: 'row', gap: u(12) }}>
                <TvButton label={t('kgPrev' as never)} icon={isRTL ? 'chevron-right' : 'chevron-left'} onPress={() => setPage(Math.max(0, L.page - 1))} {...acc} />
                <TvButton label={t('kgNextPage' as never)} icon={isRTL ? 'chevron-left' : 'chevron-right'} onPress={() => setPage(Math.min(L.pages - 1, L.page + 1))} {...acc} />
              </View>
            ) : null}
          </>
        );
      })() : null}
    </View>
  );
}
