// Grande affiche de l'accueil TV, comme le bandeau du site : jusqu'à 5 vidéos « à la une » en très grande image, qui défilent
// seules (toutes les 9 s) ; les flèches ‹ › à côté de « Regarder » changent d'affiche à la télécommande. Une bannière
// personnalisée de l'administration (image + titre) est affichée de la même façon, sans boutons de lecture.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import { minutesLabel } from '@/lib/media';
import { useFormatName } from '@/lib/formats';
import { tvc, useTv } from '@/lib/tvTheme';
import type { Card } from '@/lib/types';
import { Txt } from '@/components/ui';
import { TvBackdrop } from './TvBackdrop';
import { TvButton } from './TvButton';

export const TV_HERO_MS = 9000;      // durée d'une affiche
export const TV_HERO_PAUSE_MS = 20000; // pause du défilement après un choix manuel

export type TvCustomHero = { title: string; subtitle: string; imageUrl: string | null };

type Props = {
  items: Card[];
  custom?: TvCustomHero | null;
  /** Vignette d'une rangée actuellement choisie : son image remplace celle de l'affiche. */
  override?: Card | null;
  onHeroFocus?: () => void;
  firstFocus?: boolean;
  featured: boolean;
  pad: number;
};

export function TvHero({ items, custom, override, onHeroFocus, firstFocus, featured, pad }: Props) {
  const { t, user, feat, inMyList, toggleMyList, isRTL } = useSession();
  const { u } = useTv();
  const fmtName = useFormatName();
  const [i, setI] = useState(0);
  const lastManual = useRef(0);
  const n = items.length;
  useEffect(() => {
    if (n < 2) return undefined;
    const h = setInterval(() => { if (Date.now() - lastManual.current > TV_HERO_PAUSE_MS) setI((v) => (v + 1) % n); }, TV_HERO_MS);
    return () => clearInterval(h);
  }, [n]);
  const go = (d: number) => { lastManual.current = Date.now(); onHeroFocus?.(); setI((v) => (v + d + n) % n); };
  const hero = n ? items[Math.min(i, n - 1)] : null;
  const canList = feat('favorites') || feat('watchlater');
  const mine = hero ? inMyList(hero.id) : false;
  const meta = hero ? [fmtName(hero.format), minutesLabel(hero.durationSeconds, t)].filter(Boolean).join('  •  ') : '';

  return (
    <View>
      <TvBackdrop talk={override ?? hero} uri={!override && !hero ? custom?.imageUrl : undefined} side={0.7} style={{ top: 0, left: 0, right: 0, height: u(960) }} />
      <View style={{ paddingTop: u(170), paddingStart: pad, width: pad + u(1000), minHeight: u(760), gap: u(24) }}>
        {hero ? (
          <>
            <View style={{ alignSelf: 'flex-start', paddingHorizontal: u(24), paddingVertical: u(8), borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(11,33,57,0.72)' }}>
              <Txt weight="bold" size={u(20)} style={{ textTransform: 'uppercase' }}>{hero.category || (featured ? t('tv.featured') : t('tv.latest'))}</Txt>
            </View>
            <Txt size={u(66)} numberOfLines={3} style={{ lineHeight: u(76), textTransform: 'uppercase' }}>{hero.title}</Txt>
            {hero.speaker ? <Txt size={u(38)} numberOfLines={1}>{hero.speaker}</Txt> : null}
            {meta ? <Txt size={u(24)} color={tvc.text2} numberOfLines={1}>{meta}</Txt> : null}
            {hero.summary ? <Txt size={u(28)} color={tvc.text2} numberOfLines={3} style={{ lineHeight: u(40), maxWidth: u(860) }}>{hero.summary}</Txt> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(20), marginTop: u(14) }}>
              <TvButton first={firstFocus} light label={t('watchNow')} icon="play" onFocus={onHeroFocus} onPress={() => router.push({ pathname: '/tv/talk/[id]', params: { id: hero.id } })} />
              {canList ? (
                <TvButton label={mine ? t('tv.inMyList') : t('tv.myList')} icon={mine ? 'check' : 'plus'} onFocus={onHeroFocus}
                  onPress={() => { if (!user) router.push('/tv/account'); else void toggleMyList(hero.id); }} />
              ) : null}
              {n > 1 ? <TvButton circle icon={isRTL ? 'chevron-right' : 'chevron-left'} label={t('tv.heroPrev')} onFocus={onHeroFocus} onPress={() => go(-1)} /> : null}
              {n > 1 ? <TvButton circle icon={isRTL ? 'chevron-left' : 'chevron-right'} label={t('tv.heroNext')} onFocus={onHeroFocus} onPress={() => go(1)} /> : null}
            </View>
            {n > 1 ? (
              <View pointerEvents="none" style={{ flexDirection: 'row', gap: u(12), marginTop: u(8) }}>
                {items.map((x, k) => <View key={x.id} style={{ width: u(k === i ? 54 : 22), height: u(8), borderRadius: u(4), backgroundColor: k === i ? tvc.text : 'rgba(255,255,255,0.35)' }} />)}
              </View>
            ) : null}
          </>
        ) : custom ? (
          <>
            <Txt size={u(66)} numberOfLines={3} style={{ lineHeight: u(76), textTransform: 'uppercase' }}>{custom.title}</Txt>
            {custom.subtitle ? <Txt size={u(30)} color={tvc.text2} numberOfLines={3} style={{ lineHeight: u(42), maxWidth: u(860) }}>{custom.subtitle}</Txt> : null}
          </>
        ) : null}
      </View>
    </View>
  );
}
