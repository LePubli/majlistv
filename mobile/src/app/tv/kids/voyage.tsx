// Mejliss Kids, étape 10 : Le Grand Voyage sur la télé (télécommande). Étapes → lecture page par page → « J'ai fini cette étape ».
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { pagesOf, splitTag, type VoyageStep, type VoyageStory } from '@/lib/voyage';
import { themeLangQuery } from '@/lib/themeQuiz';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { TvKidFrame } from '@/components/tv/TvKidFrame';

type T = (k: never, v?: Record<string, string | number>) => string;
type Fb = { correct: boolean; correctIndex: number; explanation: string };

export default function TvKidsVoyage() {
  const { t: tt, locale, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { kid, kidApi, epoch } = useKid();
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const [stories, setStories] = useState<VoyageStory[] | null>(null);
  const [art, setArt] = useState('');
  const [s, setS] = useState<VoyageStep | null>(null);
  const [n, setN] = useState(0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [fb, setFb] = useState<Fb | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const lq = themeLangQuery(locale);
  const load = useCallback(async () => {
    try { { const r = await kidApi.get<{ stories: VoyageStory[]; art?: string }>(`/kids/voyage?lang=${lq}`); setStories(r.stories); setArt(r.art ?? ''); }; } catch { setStories([]); }
  }, [kidApi, lq]);
  useEffect(() => { if (kid) void load(); }, [load, kid, epoch]);
  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (s) { setS(null); void load(); } else if (router.canGoBack()) router.back(); else router.replace('/tv/kids/garden');
      return true;
    });
    return () => h.remove();
  }, [s, load]);
  const pages = useMemo(() => (s ? pagesOf(s) : []), [s]);
  if (!kid) return <Redirect href="/tv/kids" />;
  const open = async (id: string) => {
    try { setS(await kidApi.get<VoyageStep>(`/kids/voyage/${id}?lang=${lq}`)); setN(0); setPicks({}); setFb(null); setDone(false); } catch { /* indisponible */ }
  };
  const pg = s ? pages[n] : null;
  const q = s && pg?.k === 'q' ? s.questions[pg.i ?? 0] : null;
  const last = !!s && n === pages.length - 1;
  const pick = async (i: number) => {
    if (!s || !q || fb || busy) return; setBusy(true);
    try {
      const r = await kidApi.post<Fb>(`/kids/voyage/${s.id}/answer`, { questionId: q.id, i, lang: s.lang });
      setPicks((p) => ({ ...p, [q.id]: i })); setFb(r);
    } catch { /* réessayer */ }
    setBusy(false);
  };
  const arrive = async () => {
    if (!s) return; setBusy(true);
    try { await kidApi.post(`/kids/voyage/${s.id}/arrive`, { lang: s.lang, answers: Object.entries(picks).map(([questionId, i]) => ({ questionId, i })) }); setDone(true); } catch { /* réessayer */ }
    setBusy(false);
  };
  const body = (text: string) => { const { kind, body: b } = splitTag(text); return (<View style={{ gap: u(8), maxWidth: u(1500) }}>
    {kind ? <Txt weight="bold" size={u(24)} color={KC.text2}>{t(kind === 'fiction' ? 'kvyFiction' as never : 'kvyParaphrase' as never)}</Txt> : null}
    <Txt size={u(32)} color={KC.text} style={{ lineHeight: u(46) }}>{b}</Txt></View>); };
  return (
    <TvKidFrame active="voyage">
    <ScrollView style={[{ backgroundColor: KC.bg }, dirStyle]} contentContainerStyle={{ paddingTop: u(54), paddingBottom: u(80), paddingHorizontal: u(96), gap: u(22), flexGrow: 1 }}>
      {!s ? (<>
        <Txt weight="extrabold" size={u(56)} color={KC.text}>🧭 {t('kvyTitle' as never)}</Txt>
        <KidEntryArt art={art} name="grand_voyage" height={u(220)} />
        {stories === null ? <Txt size={u(26)} color={KC.text2}>…</Txt> : stories.length === 0 ? <Txt size={u(32)} color={KC.text}>{t('kvyEmpty' as never)}</Txt> : stories.map((st, a) => (
          <View key={st.story} style={{ gap: u(12) }}>
            <Txt weight="extrabold" size={u(38)} color={KC.accent}>{st.title}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
              {st.steps.map((x, b) => <TvButton key={x.id} first={a === 0 && b === 0} label={`${x.done ? '✓ ' : ''}${t('kvyStep' as never, { n: x.n })}`} icon="compass" onPress={() => void open(x.id)} {...acc} />)}
            </View>
          </View>))}
        <View style={{ flexDirection: 'row' }}><TvButton first={!stories || stories.length === 0} label={t('kqtBack' as never)} icon="arrow-left" onPress={() => router.replace('/tv/kids/garden')} {...acc} /></View>
      </>) : (<>
        <Txt size={u(24)} color={KC.text2}>{s.story} · {t('kvyStep' as never, { n: s.n })}</Txt>
        <Txt weight="extrabold" size={u(46)} color={KC.accent}>{s.title}</Txt>
        {pg?.k === 'open' ? body(s.opening) : null}
        {pg?.k === 'account' ? (<>{body(s.account)}
          {s.reading ? <Txt size={u(32)} color={KC.text} style={{ lineHeight: u(46), maxWidth: u(1500) }}>{s.reading}</Txt> : null}
          {s.geography ? <Txt size={u(24)} color={KC.text2} style={{ maxWidth: u(1500) }}>{t('kvyGeo' as never)} : {s.geography}</Txt> : null}</>) : null}
        {pg?.k === 'cites' ? s.citations.filter((c) => c.arabic || c.translation).map((c, i) => (
          <View key={i} style={{ gap: u(8), maxWidth: u(1500) }}>
            <Txt weight="bold" size={u(24)} color={KC.text2}>{t('kvyCite' as never, { s: c.surah, v: c.verse })}</Txt>
            {c.arabic ? <Txt size={u(44)} color={KC.text} style={{ writingDirection: 'rtl', textAlign: 'right' }}>{c.arabic}</Txt> : null}
            {c.translation ? <Txt size={u(30)} color={KC.text}>{c.translation}</Txt> : null}
          </View>)) : null}
        {pg?.k === 'together' ? (<View style={{ gap: u(10), maxWidth: u(1500) }}>
          <Txt weight="bold" size={u(26)} color={KC.text2}>{t('kvyTogether' as never)}</Txt>
          {s.tasks.map((x, i) => <Txt key={`t${i}`} size={u(30)} color={KC.text}>• {x}</Txt>)}
          {s.activity ? <Txt size={u(30)} color={KC.text}>• {s.activity}</Txt> : null}
          {s.talk.map((x, i) => <Txt key={`k${i}`} size={u(30)} color={KC.text}>• {x}</Txt>)}
        </View>) : null}
        {q ? (<>
          <Txt size={u(24)} color={KC.text2}>{t('kvyQuestion' as never, { i: (pg?.i ?? 0) + 1, n: s.questions.length })}</Txt>
          <Txt weight="extrabold" size={u(38)} color={KC.text} style={{ maxWidth: u(1500) }}>{q.question}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
            {q.choices.map((o, k) => <TvButton key={o.i} first={k === 0 && !fb} label={`${fb && fb.correctIndex === o.i ? '✓ ' : ''}${o.text}`} disabled={!!fb || busy} onPress={() => void pick(o.i)} {...acc} />)}
          </View>
          {fb ? <Txt size={u(30)} color={fb.correct ? KC.ok : KC.accent} style={{ maxWidth: u(1500) }}>{fb.correct ? `✓ ${t('kdRight' as never)} ` : `${t('kqtAlmost' as never)} `}{fb.explanation}</Txt> : null}
        </>) : null}
        {pg?.k === 'close' ? (<>{body(s.closing)}{done ? <Txt weight="extrabold" size={u(34)} color={KC.ok}>⭐ {t('kvyThanks' as never)}</Txt> : null}</>) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: u(16) }}>
          {!last && (!q || fb) ? <TvButton first big label={t('kvyNext' as never)} icon="chevron-right" onPress={() => { setN(n + 1); setFb(null); }} {...acc} /> : null}
          {last && !done ? <TvButton first big label={t('kvyFinish' as never)} icon="check" disabled={busy} onPress={() => void arrive()} {...acc} /> : null}
          <TvButton label={t('kvyBack' as never)} icon="arrow-left" onPress={() => { setS(null); void load(); }} {...acc} />
        </View>
      </>)}
    </ScrollView>
    </TvKidFrame>
  );
}
