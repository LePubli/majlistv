// Vignette d'une vidéo sur la télé : même carte que le site (thème Premium) ; barre de progression et temps restant pour « Continuer ».
import React from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import type { Card } from '@/lib/types';
import { thumbOf } from '@/lib/media';
import { useFormatName } from '@/lib/formats';
import { tvLeftMin } from '@/lib/tv';
import { tvc, tvGradient, useTv } from '@/lib/tvTheme';
import { Txt } from '@/components/ui';
import { Focusable } from './Focusable';

const FILL = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 } as const;

/** Carte « comme le site » : titre en majuscules posé sur l'image, étiquette en haut à gauche, rond de lecture en haut à droite.
 *  `tall` : affiche verticale 2:3 (une rangée sur deux). La carte choisie grandit avec un cadre blanc. */
export function TvCard({ talk, first, width, onFocusTalk, meta, tall }: { talk: Card; first?: boolean; width: number; onFocusTalk?: (t: Card) => void; meta?: string; tall?: boolean }) {
  const { t } = useSession();
  const { u } = useTv();
  const fmtName = useFormatName();
  const fmt = fmtName(talk.format);
  const pct = talk.positionMs && talk.durationMs ? Math.min(1, talk.positionMs / talk.durationMs) : 0;
  const left = pct ? tvLeftMin(talk.positionMs, talk.durationSeconds || (talk.durationMs ? talk.durationMs / 1000 : 0)) : 0;
  // Sous le titre : seulement ce qui sert à reprendre (temps restant) ou le texte imposé par l'écran appelant.
  const sub = meta ?? (left ? t('tv.leftMin', { n: left }) : '');
  const uri = thumbOf(talk);
  const g = tvGradient(talk.id);
  return (
    <Focusable first={first} ring={false} scale={1.08} radius={u(12)} accessibilityRole="button" accessibilityLabel={[talk.title, talk.speaker].filter(Boolean).join(', ')}
      onFocus={() => onFocusTalk?.(talk)} onPress={() => router.push({ pathname: '/tv/talk/[id]', params: { id: talk.id } })} style={{ width }}>
      {(on) => (
        <View style={{ width: '100%', aspectRatio: tall ? 2 / 3 : 16 / 9, borderRadius: u(12), overflow: 'hidden', backgroundColor: tvc.panel, borderWidth: on ? u(5) : 0, borderColor: tvc.text }}>
          <LinearGradient colors={g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={FILL} />
          {uri ? <Image source={{ uri }} style={FILL} contentFit="cover" transition={150} /> : null}
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(3,4,10,0.75)', 'rgba(3,4,10,0.96)']} style={{ position: 'absolute', start: 0, end: 0, bottom: 0, paddingTop: u(56), paddingHorizontal: u(16), paddingBottom: u(18), gap: u(4) }}>
            <Txt weight="extrabold" size={u(22)} color={tvc.text} numberOfLines={tall ? 3 : 2} style={{ textTransform: 'uppercase', lineHeight: u(27) }}>{talk.title}</Txt>
            {sub ? <Txt size={u(18)} color={tvc.text2} numberOfLines={1}>{sub}</Txt> : null}
          </LinearGradient>
          {fmt ? (
            <View style={{ position: 'absolute', start: u(12), top: u(12), paddingHorizontal: u(10), paddingVertical: u(3), borderRadius: u(3), backgroundColor: 'rgba(8,13,23,0.85)' }}>
              <Txt weight="bold" size={u(15)} style={{ textTransform: 'uppercase', letterSpacing: u(1) }}>{fmt}</Txt>
            </View>
          ) : null}
          <View style={{ position: 'absolute', end: u(12), top: u(12), width: u(46), height: u(46), borderRadius: u(23), alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)', backgroundColor: on ? tvc.text : 'rgba(3,4,10,0.5)' }}>
            <Feather name="play" size={u(20)} color={on ? tvc.onLight : tvc.text} />
          </View>
          {pct > 0 ? (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u(6), backgroundColor: 'rgba(255,255,255,0.22)' }}>
              <View style={{ width: `${pct * 100}%`, height: u(6), backgroundColor: tvc.accentLight }} />
            </View>
          ) : null}
        </View>
      )}
    </Focusable>
  );
}

/** Rangée horizontale de vignettes avec son titre (accueil, fiche). */
export function TvRow({ title, talks, first, cardW, onFocusTalk, padStart, tall }: { title: string; talks: Card[]; first?: boolean; cardW: number; onFocusTalk?: (t: Card) => void; padStart: number; tall?: boolean }) {
  const { u } = useTv();
  return (
    <View style={{ gap: u(14) }}>
      <Txt weight="bold" size={u(30)} color={tvc.muted} style={{ paddingHorizontal: padStart }}>{title}</Txt>
      <FlatList horizontal data={talks} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingStart: padStart, paddingEnd: u(96), gap: u(28), paddingVertical: u(14) }}
        renderItem={({ item, index }) => <TvCard talk={item} tall={tall} width={tall ? Math.round(cardW * 0.66) : cardW} first={first && index === 0} onFocusTalk={onFocusTalk} />} />
    </View>
  );
}
