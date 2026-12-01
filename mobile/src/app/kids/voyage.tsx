// Mejliss Kids, étape 10 : Le Grand Voyage sur le téléphone. Histoires (Youssouf, puis Adam) → étapes → lecture page par page → « J'ai fini cette étape ».
// La fiction de Jeddi, le récit en mots simples et le texte coranique (s'il est livré) restent clairement séparés. Aucun chiffre de points.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt } from '@/components/kids/KidEntryArt';
import { KC } from '@/lib/kids';
import { pagesOf, splitTag, type VoyageStep, type VoyageStory } from '@/lib/voyage';
import { themeLangQuery } from '@/lib/themeQuiz';
import { KButton, KScreen, KTxt } from '@/components/kids/KidUi';

type T = (k: never, v?: Record<string, string | number>) => string;
type Fb = { correct: boolean; correctIndex: number; explanation: string; chosen: number };

export default function KidsVoyage() {
  const { t: tt, locale } = useSession();
  const t = tt as unknown as T;
  const { kid, kidApi, epoch } = useKid();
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
  const pages = useMemo(() => (s ? pagesOf(s) : []), [s]);
  if (!kid) return <Redirect href="/kids" />;
  const open = async (id: string) => {
    try { setS(await kidApi.get<VoyageStep>(`/kids/voyage/${id}?lang=${lq}`)); setN(0); setPicks({}); setFb(null); setDone(false); } catch { /* indisponible */ }
  };
  const close = () => { setS(null); void load(); };
  const Tagged = ({ text }: { text: string }) => {
    const { kind, body } = splitTag(text);
    return (
      <View style={{ padding: 14, gap: 6, borderRadius: 20, borderWidth: 2, borderColor: kind === 'paraphrase' ? KC.accent : KC.line, borderStyle: kind === 'fiction' ? 'dashed' : 'solid', backgroundColor: KC.surface }}>
        {kind ? <KTxt weight="extrabold" size={13} color={KC.text2}>{t(kind === 'fiction' ? 'kvyFiction' as never : 'kvyParaphrase' as never)}</KTxt> : null}
        <KTxt size={18}>{body}</KTxt>
      </View>);
  };
  const pg = s ? pages[n] : null;
  const q = s && pg?.k === 'q' ? s.questions[pg.i ?? 0] : null;
  const last = !!s && n === pages.length - 1;
  const pick = async (i: number) => {
    if (!s || !q || fb || busy) return;
    setBusy(true);
    try {
      const r = await kidApi.post<{ correct: boolean; correctIndex: number; explanation: string }>(`/kids/voyage/${s.id}/answer`, { questionId: q.id, i, lang: s.lang });
      setPicks((p) => ({ ...p, [q.id]: i })); setFb({ ...r, chosen: i });
    } catch { /* réessayer */ }
    setBusy(false);
  };
  const arrive = async () => {
    if (!s) return; setBusy(true);
    try { await kidApi.post(`/kids/voyage/${s.id}/arrive`, { lang: s.lang, answers: Object.entries(picks).map(([questionId, i]) => ({ questionId, i })) }); setDone(true); } catch { /* réessayer */ }
    setBusy(false);
  };
  return (
    <KScreen bar="act">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>
        {!s ? (<>
          <KTxt weight="extrabold" size={26} accessibilityRole="header">🧭 {t('kvyTitle' as never)}</KTxt>
          <KidEntryArt art={art} name="grand_voyage" height={150} />
          <KTxt color={KC.text2}>{t('kvyIntro' as never)}</KTxt>
          {stories === null ? <KTxt color={KC.text2}>…</KTxt> : stories.length === 0 ? <KTxt>{t('kvyEmpty' as never)}</KTxt> : stories.map((st) => (
            <View key={st.story} style={{ gap: 10 }}>
              <KTxt weight="extrabold" size={22}>{st.title}</KTxt>
              {st.steps.map((x) => (
                <View key={x.id} style={{ padding: 14, gap: 6, borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: x.done ? KC.ok : KC.line }}>
                  <KTxt weight="extrabold" size={18}>{t('kvyStep' as never, { n: x.n })} · {x.title}</KTxt>
                  {x.subtitle ? <KTxt color={KC.text2}>{x.subtitle}</KTxt> : null}
                  <KButton label={x.done ? `✓ ${t('kvyArrived' as never)}` : t('kvyStart' as never)} onPress={() => void open(x.id)} />
                </View>))}
            </View>))}
          <KButton label={t('kqtBack' as never)} variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/kids/garden'))} />
        </>) : (<>
          <KTxt color={KC.text2}>{s.story} · {t('kvyStep' as never, { n: s.n })}</KTxt>
          <KTxt weight="extrabold" size={24} accessibilityRole="header">{s.title}</KTxt>
          {s.fallback && n === 0 ? <KTxt size={13} color={KC.text2}>{t('kvyOther' as never, { l: t(`kdLang_${s.lang}` as never) })}</KTxt> : null}
          {pg?.k === 'open' ? <Tagged text={s.opening} /> : null}
          {pg?.k === 'account' ? (<>
            <Tagged text={s.account} />
            {s.reading ? <View style={{ padding: 14, gap: 6, borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}><KTxt weight="extrabold" size={13} color={KC.text2}>{t('kvyRead' as never)}</KTxt><KTxt size={18}>{s.reading}</KTxt></View> : null}
            {s.geography ? <KTxt color={KC.text2}>{t('kvyGeo' as never)} : {s.geography}</KTxt> : null}
          </>) : null}
          {pg?.k === 'cites' ? s.citations.filter((c) => c.arabic || c.translation).map((c, i) => (
            <View key={i} style={{ padding: 14, gap: 8, borderRadius: 20, borderWidth: 3, borderColor: KC.accent, backgroundColor: KC.surface }}>
              <KTxt weight="extrabold" size={13} color={KC.text2}>{t('kvyCite' as never, { s: c.surah, v: c.verse })}</KTxt>
              {c.arabic ? <KTxt size={26} style={{ writingDirection: 'rtl', textAlign: 'right' }}>{c.arabic}</KTxt> : null}
              {c.translation ? <KTxt size={18}>{c.translation}</KTxt> : null}
            </View>)) : null}
          {pg?.k === 'together' ? (
            <View style={{ padding: 14, gap: 6, borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
              <KTxt weight="extrabold" size={13} color={KC.text2}>{t('kvyTogether' as never)}</KTxt>
              {s.tasks.map((x, i) => <KTxt key={`t${i}`} size={18}>• {x}</KTxt>)}
              {s.activity ? <KTxt size={18}>• {s.activity}</KTxt> : null}
              {s.talk.length ? <KTxt weight="bold">{t('kvyTalk' as never)}</KTxt> : null}
              {s.talk.map((x, i) => <KTxt key={`k${i}`} size={18}>• {x}</KTxt>)}
            </View>) : null}
          {q ? (<>
            <KTxt color={KC.text2}>{t('kvyQuestion' as never, { i: (pg?.i ?? 0) + 1, n: s.questions.length })}</KTxt>
            <KTxt weight="extrabold" size={20}>{q.question}</KTxt>
            {q.choices.map((o) => (
              <KButton key={o.i} label={`${fb && fb.correctIndex === o.i ? '✓ ' : ''}${o.text}`} variant={fb && fb.correctIndex === o.i ? 'accent' : 'soft'} disabled={!!fb || busy} onPress={() => void pick(o.i)} />))}
            {fb ? <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
              <KTxt weight="extrabold" color={fb.correct ? KC.ok : KC.accent}>{fb.correct ? `✓ ${t('kdRight' as never)}` : t('kqtAlmost' as never)}</KTxt>
              {fb.explanation ? <KTxt>{fb.explanation}</KTxt> : null}
            </View> : null}
          </>) : null}
          {pg?.k === 'close' ? (<>
            <Tagged text={s.closing} />
            {done ? <KTxt weight="extrabold" color={KC.ok} accessibilityLiveRegion="polite">⭐ {t('kvyThanks' as never)}</KTxt> : null}
          </>) : null}
          {!last && (!q || fb) ? <KButton label={t('kvyNext' as never)} onPress={() => { setN(n + 1); setFb(null); }} /> : null}
          {last && !done ? <KButton label={t('kvyFinish' as never)} loading={busy} onPress={() => void arrive()} /> : null}
          <KButton label={t('kvyBack' as never)} variant="soft" onPress={close} />
        </>)}
      </ScrollView>
    </KScreen>
  );
}
