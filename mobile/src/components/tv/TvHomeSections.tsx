// Accueil TV « comme le site » : grande « Sélection » d'une collection et rangée des Shorts.
import React from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSession } from '@/lib/session';
import { useAsync } from '@/lib/useAsync';
import { playableList, youtubeShortId } from '@/lib/shorts';
import type { Card, Short } from '@/lib/types';
import { tvc, tvGradient, tvVeil, useTv } from '@/lib/tvTheme';
import { thumbOf } from '@/lib/media';
import { Txt } from '@/components/ui';
import { TvCard } from './TvCard';
import { Focusable } from './Focusable';

const FILL = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 } as const;

export function TvSpot({ c, cardW, pad, onFocusTalk }: { c: { id: string; title: string; description?: string; talks: Card[] }; cardW: number; pad: number; onFocusTalk?: (t: Card) => void }) {
  const { t, config } = useSession();
  const { u } = useTv();
  const uri = thumbOf(c.talks[0]);
  return (
    <View style={{ backgroundColor: tvc.bg }}>
      {uri ? <Image source={{ uri }} style={[FILL, { opacity: 0.45 }]} contentFit="cover" /> : null}
      <LinearGradient colors={[tvc.bg, tvVeil(0.5), tvc.bg]} locations={[0, 0.4, 1]} style={FILL} />
      <View style={{ paddingStart: pad, paddingVertical: u(48), gap: u(16) }}>
        <Txt weight="bold" size={u(20)} color={tvc.text2} style={{ letterSpacing: u(3), textTransform: 'uppercase' }}>{t('pmSelection', { name: config?.appName ?? 'Mejliss TV' })}</Txt>
        <Txt weight="extrabold" size={u(52)} numberOfLines={2} style={{ textTransform: 'uppercase', maxWidth: u(1100) }}>{c.title}</Txt>
        {c.description ? <Txt size={u(26)} color={tvc.text2} numberOfLines={2} style={{ maxWidth: u(900) }}>{c.description}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: u(28), paddingVertical: u(14) }}>
          {c.talks.slice(0, 4).map((x) => <TvCard key={x.id} talk={x} tall width={Math.round(cardW * 0.66)} onFocusTalk={onFocusTalk} />)}
        </View>
      </View>
    </View>
  );
}

/** Shorts : la télé lit ceux publiés chez YouTube (lecteur intégré) ; les fichiers verticaux envoyés chez nous restent sur téléphone et site. */
export function TvShortsRow({ cardW, pad }: { cardW: number; pad: number }) {
  const { api, t, feat } = useSession();
  const { u } = useTv();
  const on = feat('shorts');
  const list = useAsync(async () => (on ? playableList(await api.get<unknown>('/shorts', { limit: 12 }).catch(() => [])).filter((s) => !!youtubeShortId(s)) : ([] as Short[])), [on]);
  const items = list.data ?? [];
  if (!on || !items.length) return null;
  const w = Math.round(cardW * 0.62);
  const open = (s: Short) => {
    void api.post(`/shorts/${s.id}/view`).catch(() => {});
    router.push({ pathname: '/tv/embed', params: { kind: 'youtube', id: youtubeShortId(s) as string, title: s.title } });
  };
  return (
    <View style={{ gap: u(14) }}>
      <Txt weight="bold" size={u(30)} color={tvc.muted} style={{ paddingHorizontal: pad }}>{t('shrTitle')} · {t('pmShortsSub')}</Txt>
      <FlatList horizontal data={items} keyExtractor={(s) => s.id} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingStart: pad, paddingEnd: u(96), gap: u(28), paddingVertical: u(14) }}
        renderItem={({ item: s }) => (
          <Focusable ring={false} scale={1.08} radius={u(20)} accessibilityRole="button" accessibilityLabel={s.title} onPress={() => open(s)} style={{ width: w }}>
            {(focus) => (
              <View style={{ width: '100%', aspectRatio: 9 / 16, borderRadius: u(20), overflow: 'hidden', backgroundColor: tvc.panel, borderWidth: focus ? u(5) : 0, borderColor: tvc.text }}>
                <LinearGradient colors={tvGradient(s.id)} style={FILL} />
                {s.posterUrl ? <Image source={{ uri: s.posterUrl }} style={FILL} contentFit="cover" transition={150} /> : null}
                <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(3,4,10,0.96)']} style={{ position: 'absolute', start: 0, end: 0, bottom: 0, paddingTop: u(70), paddingHorizontal: u(14), paddingBottom: u(16) }}>
                  <Txt weight="extrabold" size={u(20)} numberOfLines={3} style={{ textTransform: 'uppercase', lineHeight: u(25) }}>{s.title}</Txt>
                </LinearGradient>
              </View>
            )}
          </Focusable>
        )} />
    </View>
  );
}
