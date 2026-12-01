// Mejliss Kids, étape 9 : jeux en famille sur le téléphone. Liste → règles et matériel → cartes à tirer (réponse cachée) → « On a joué ! ».
// Pas de score. « On a joué ! » fait pousser la plante (une fois par jeu).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { buildDeck, type GameFull, type GameHead } from '@/lib/games';
import { themeLangQuery } from '@/lib/themeQuiz';
import { KButton, KScreen, KTxt } from '@/components/kids/KidUi';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function KidsGames() {
  const { t: tt, locale } = useSession();
  const t = tt as unknown as T;
  const { kid, kidApi, epoch } = useKid();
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
  if (!kid) return <Redirect href="/kids" />;
  const open = async (id: string) => {
    try { setG(await kidApi.get<GameFull>(`/kids/games/${id}?lang=${lq}`)); setI(-1); setShown(false); setDone(false); } catch { /* jeu indisponible */ }
  };
  const close = () => { setG(null); void load(); };
  const played = async () => {
    if (!g) return;
    try { await kidApi.post(`/kids/games/${g.id}/played`, { lang: g.lang }); } catch { /* déjà compté */ }
    setDone(true);
  };
  const lab = (k: string) => { const key = `kgmF_${k}`; const v = t(key as never); return v === key ? '' : v; };
  const u = i >= 0 ? deck[i] : null;
  return (
    <KScreen bar="act">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>
        {!g ? (<>
          <KTxt weight="extrabold" size={26} accessibilityRole="header">🎲 {t('kgmTitle' as never)}</KTxt>
          <KidEntryArt art={art} name="jeux_en_famille" height={150} />
          <KTxt color={KC.text2}>{t('kgmIntro' as never)}</KTxt>
          {items === null ? <KTxt color={KC.text2}>…</KTxt> : items.length === 0 ? <KTxt>{t('kgmEmpty' as never)}</KTxt> : items.map((x) => (
            <View key={x.id} style={{ padding: 16, gap: 6, borderRadius: 22, backgroundColor: KC.surface, borderWidth: 2, borderColor: x.played ? KC.ok : KC.line }}>
              <KTxt weight="extrabold" size={20}>{x.title}</KTxt>
              <KTxt color={KC.text2}>{[x.players, x.duration].filter(Boolean).join(' · ')}</KTxt>
              <KTxt weight="bold" color={x.played ? KC.ok : KC.text2}>{x.played ? `✓ ${t('kgmPlayed' as never)}` : t('kgmCards' as never, { n: x.cards ?? 0 })}</KTxt>
              <KButton label={t('kgmDraw' as never)} onPress={() => void open(x.id)} />
            </View>))}
          <KButton label={t('kqtBack' as never)} variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/kids/garden'))} />
        </>) : (<>
          <KTxt weight="extrabold" size={26} accessibilityRole="header">{g.title}</KTxt>
          {g.fallback ? <KTxt size={13} color={KC.text2}>{t('kdQuizOtherLang' as never, { l: t(`kdLang_${g.lang}` as never) })}</KTxt> : null}
          <KTxt color={KC.text2}>{[g.players, g.duration].filter(Boolean).join(' · ')}</KTxt>
          {!u ? (<>
            <KTxt weight="bold">{t('kgmRules' as never)}</KTxt>
            {g.rules.map((r, k) => <KTxt key={k}>{k + 1}. {r}</KTxt>)}
            {g.materials.length ? <KTxt color={KC.text2}>{t('kgmWith' as never, { m: g.materials.join(', ') })}</KTxt> : null}
            <KButton label={t('kgmDraw' as never)} onPress={() => { setI(0); setShown(false); }} />
          </>) : (<>
            <KTxt color={KC.text2}>{t('kgmOf' as never, { i: i + 1, n: deck.length })}</KTxt>
            <View style={{ padding: 18, gap: 8, borderRadius: 24, borderWidth: 2, borderColor: KC.accent, backgroundColor: KC.surface }} accessibilityLiveRegion="polite">
              {u.title ? <KTxt weight="extrabold" size={20}>{u.title}</KTxt> : null}
              {u.front.map((l, k) => <KTxt key={k} size={18}>{lab(l.k) ? `${lab(l.k)} : ` : u.title ? `${l.k}. ` : ''}{l.v}</KTxt>)}
              {shown ? (
                <View style={{ gap: 6, marginTop: 8, paddingTop: 10, borderTopWidth: 2, borderColor: KC.line }}>
                  {u.title ? <KTxt weight="bold">{t('kgmF_back' as never)}</KTxt> : null}
                  {u.back.map((l, k) => <KTxt key={k} size={18}>{lab(l.k) ? `${lab(l.k)} : ` : u.title ? `${l.k}. ` : ''}{l.v}</KTxt>)}
                </View>) : null}
            </View>
            {!shown && u.back.length > 0 ? <KButton label={t('kgmAnswer' as never)} onPress={() => setShown(true)} /> : null}
            {i < deck.length - 1 && (shown || u.back.length === 0) ? <KButton label={t('kgmNext' as never)} onPress={() => { setI(i + 1); setShown(false); }} /> : null}
            {i === deck.length - 1 && !done ? <KButton label={t('kgmDone' as never)} onPress={() => void played()} /> : null}
            {done ? <KTxt weight="extrabold" color={KC.ok} accessibilityLiveRegion="polite">⭐ {t('kgmThanks' as never)}</KTxt> : null}
          </>)}
          <KButton label={t('kgmBack' as never)} variant="soft" onPress={close} />
        </>)}
      </ScrollView>
    </KScreen>
  );
}
