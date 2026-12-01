// Mejliss Kids, étape 9 : jeux en famille sur la télé (télécommande). Liste → règles → cartes (réponse cachée) → « On a joué ! ».
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { buildDeck, type GameFull, type GameHead } from '@/lib/games';
import { themeLangQuery } from '@/lib/themeQuiz';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { TvKidFrame } from '@/components/tv/TvKidFrame';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function TvKidsGames() {
  const { t: tt, locale, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { kid, kidApi, epoch } = useKid();
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const [items, setItems] = useState<GameHead[] | null>(null);
  const [art, setArt] = useState('');
  const [g, setG] = useState<GameFull | null>(null);
  const [i, setI] = useState(-1);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  const lq = themeLangQuery(locale);
  const load = useCallback(async () => {
    try { { const r = await kidApi.get<{ items: GameHead[]; art?: string }>(`/kids/games?lang=${lq}`); setItems(r.items); setArt(r.art ?? ''); }; } catch { setItems([]); }
  }, [kidApi, lq]);
  useEffect(() => { if (kid) void load(); }, [load, kid, epoch]);
  const deck = useMemo(() => (g ? buildDeck(g.cards) : []), [g]);
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      if (g) { setG(null); void load(); } else if (router.canGoBack()) router.back(); else router.replace('/tv/kids/garden');
      return true;
    });
    return () => s.remove();
  }, [g, load]);
  if (!kid) return <Redirect href="/tv/kids" />;
  const open = async (id: string) => {
    try { setG(await kidApi.get<GameFull>(`/kids/games/${id}?lang=${lq}`)); setI(-1); setShown(false); setDone(false); } catch { /* indisponible */ }
  };
  const played = async () => {
    if (!g) return;
    try { await kidApi.post(`/kids/games/${g.id}/played`, { lang: g.lang }); } catch { /* déjà compté */ }
    setDone(true);
  };
  const lab = (k: string) => { const key = `kgmF_${k}`; const v = t(key as never); return v === key ? '' : v; };
  const c = i >= 0 ? deck[i] : null;
  return (
    <TvKidFrame active="jeux">
    <ScrollView style={[{ backgroundColor: KC.bg }, dirStyle]} contentContainerStyle={{ paddingTop: u(54), paddingBottom: u(80), paddingHorizontal: u(96), gap: u(22), flexGrow: 1 }}>
      {!g ? (<>
        <Txt weight="extrabold" size={u(56)} color={KC.text}>🎲 {t('kgmTitle' as never)}</Txt>
        <KidEntryArt art={art} name="jeux_en_famille" height={u(220)} />
        {items === null ? <Txt size={u(26)} color={KC.text2}>…</Txt> : items.length === 0 ? <Txt size={u(32)} color={KC.text}>{t('kgmEmpty' as never)}</Txt> : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
            {items.map((x, n) => <TvButton key={x.id} first={n === 0} label={`${x.played ? '✓ ' : ''}${x.title}`} icon="grid" onPress={() => void open(x.id)} {...acc} />)}
          </View>)}
        <View style={{ flexDirection: 'row' }}>
          <TvButton first={!items || items.length === 0} label={t('kqtBack' as never)} icon="arrow-left" onPress={() => router.replace('/tv/kids/garden')} {...acc} />
        </View>
      </>) : (<>
        <Txt weight="extrabold" size={u(52)} color={KC.accent}>{g.title}</Txt>
        <Txt size={u(24)} color={KC.text2}>{[g.players, g.duration].filter(Boolean).join(' · ')}</Txt>
        {!c ? (<View style={{ gap: u(10), maxWidth: u(1500) }}>
          <Txt weight="bold" size={u(30)} color={KC.text2}>{t('kgmRules' as never)}</Txt>
          {g.rules.map((r, k) => <Txt key={k} size={u(28)} color={KC.text} style={{ lineHeight: u(40) }}>{k + 1}. {r}</Txt>)}
          {g.materials.length ? <Txt size={u(24)} color={KC.text2}>{t('kgmWith' as never, { m: g.materials.join(', ') })}</Txt> : null}
        </View>) : (<View style={{ gap: u(12), maxWidth: u(1500) }}>
          <Txt size={u(24)} color={KC.text2}>{t('kgmOf' as never, { i: i + 1, n: deck.length })}</Txt>
          {c.title ? <Txt weight="extrabold" size={u(38)} color={KC.text}>{c.title}</Txt> : null}
          {c.front.map((l, k) => <Txt key={k} size={u(34)} color={KC.text} style={{ lineHeight: u(46) }}>{lab(l.k) ? `${lab(l.k)} : ` : c.title ? `${l.k}. ` : ''}{l.v}</Txt>)}
          {shown ? c.back.map((l, k) => <Txt key={`b${k}`} size={u(34)} color={KC.accent} style={{ lineHeight: u(46) }}>{lab(l.k) ? `${lab(l.k)} : ` : c.title ? `${l.k}. ` : ''}{l.v}</Txt>) : null}
          {done ? <Txt weight="extrabold" size={u(34)} color={KC.ok}>⭐ {t('kgmThanks' as never)}</Txt> : null}
        </View>)}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
          {!c ? <TvButton first big label={t('kgmDraw' as never)} icon="layers" onPress={() => { setI(0); setShown(false); }} {...acc} /> : null}
          {c && !shown && c.back.length > 0 ? <TvButton first big label={t('kgmAnswer' as never)} icon="eye" onPress={() => setShown(true)} {...acc} /> : null}
          {c && i < deck.length - 1 && (shown || c.back.length === 0) ? <TvButton first big label={t('kgmNext' as never)} icon="chevron-right" onPress={() => { setI(i + 1); setShown(false); }} {...acc} /> : null}
          {c && i === deck.length - 1 && !done && (shown || c.back.length === 0) ? <TvButton first big label={t('kgmDone' as never)} icon="check" onPress={() => void played()} {...acc} /> : null}
          <TvButton label={t('kgmBack' as never)} icon="arrow-left" onPress={() => { setG(null); void load(); }} {...acc} />
        </View>
      </>)}
    </ScrollView>
    </TvKidFrame>
  );
}
