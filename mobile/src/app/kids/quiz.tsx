// Mejliss Kids, étape 7 : quiz thématiques sur le téléphone. Liste des quiz de la tranche d'âge, puis une question à la fois ;
// le serveur corrige chaque réponse (la bonne réponse n'est jamais envoyée avant), les choix arrivent déjà mélangés.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt, KidQuizImage } from '@/components/kids/KidEntryArt';
import { KC, isTimeUp } from '@/lib/kids';
import { themeLangQuery, themeStars, type ThemeAnswer, type ThemeFinish, type ThemeQuizItem, type ThemeQuizPlay } from '@/lib/themeQuiz';
import { KButton, KScreen, KTxt, starsText } from '@/components/kids/KidUi';

type T = (k: never, v?: Record<string, string | number>) => string;

function Play({ id, onClose }: { id: string; onClose: () => void }) {
  const { t: tt, locale } = useSession();
  const t = tt as unknown as T;
  const { kidApi } = useKid();
  const [q, setQ] = useState<ThemeQuizPlay | null | undefined>(undefined);
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<{ questionId: string; i: number }[]>([]);
  const [fb, setFb] = useState<(ThemeAnswer & { chosen: number }) | null>(null);
  const [res, setRes] = useState<ThemeFinish | null>(null);
  const [busy, setBusy] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const load = useCallback(async () => {
    setQ(undefined); setStep(0); setPicks([]); setFb(null); setRes(null); setTimeUp(false);
    try { setQ(await kidApi.get<ThemeQuizPlay>(`/kids/quizzes/${id}?lang=${themeLangQuery(locale)}`)); }
    catch (e) { if (isTimeUp(e as { code?: string })) setTimeUp(true); setQ(null); }
  }, [kidApi, id, locale]);
  useEffect(() => { void load(); }, [load]);

  if (q === undefined) return <KTxt color={KC.text2}>…</KTxt>;
  if (q === null) {
    return (<>
      <KTxt weight="extrabold" size={20} style={{ textAlign: 'center' }}>{timeUp ? t('kdTimeUpTitle' as never) : t('kdQuizNone' as never)}</KTxt>
      <KButton label={t('kqtBack' as never)} variant="soft" onPress={onClose} />
    </>);
  }
  const cur = q.questions[step];
  const last = step === q.questions.length - 1;
  const pick = async (i: number) => {
    if (fb || busy) return;
    setBusy(true);
    try {
      const r = await kidApi.post<ThemeAnswer>(`/kids/quizzes/${id}/answer`, { questionId: cur.id, i, lang: q.lang });
      setPicks((p) => [...p, { questionId: cur.id, i }]); setFb({ ...r, chosen: i });
    } catch { /* l'enfant peut retoucher */ } finally { setBusy(false); }
  };
  const next = async () => {
    if (!last) { setStep(step + 1); setFb(null); return; }
    setBusy(true);
    try { setRes(await kidApi.post<ThemeFinish>(`/kids/quizzes/${id}/finish`, { lang: q.lang, answers: picks })); } catch { /* réessayer */ } finally { setBusy(false); }
  };

  if (res) {
    const st = themeStars(res.score, res.total);
    return (<>
      <KTxt weight="extrabold" size={26} style={{ textAlign: 'center' }} accessibilityRole="header">{t((st === 3 ? 'kdStars3' : st === 2 ? 'kdStars2' : 'kdStars1') as never)}</KTxt>
      <KTxt size={44} style={{ textAlign: 'center', lineHeight: 56 }} accessibilityLabel={`${st} / 3`}>{starsText(st)}</KTxt>
      <KTxt style={{ textAlign: 'center' }} color={KC.text2}>{t('kdScore' as never, { n: res.score, t: res.total })}</KTxt>
      <KButton label={t('kdReplay' as never)} onPress={() => void load()} />
      <KButton label={t('kqtBack' as never)} variant="soft" onPress={onClose} />
    </>);
  }
  return (<>
    <KTxt size={13} color={KC.text2}>{q.title} · {t('kdQuestionOf' as never, { i: step + 1, n: q.questions.length })}</KTxt>
    {step === 0 && q.fallback ? <KTxt size={13} color={KC.text2}>{t('kdQuizOtherLang' as never, { l: t(`kdLang_${q.lang}` as never) })}</KTxt> : null}
    {step === 0 && q.adultHelp ? <KTxt size={13} color={KC.text2}>{q.adultHelp}</KTxt> : null}
    <KTxt weight="extrabold" size={22} accessibilityRole="header">{cur.question}</KTxt>
    <View style={{ gap: 12 }}>
      {cur.options.map((o) => {
        const chosen = fb?.chosen === o.i, good = fb?.correctIndex === o.i;
        return (
          <Pressable key={o.i} accessibilityRole="button" accessibilityState={{ selected: chosen, disabled: !!fb }} disabled={!!fb || busy} onPress={() => void pick(o.i)}
            style={{ minHeight: 60, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 22, backgroundColor: chosen ? KC.accent : KC.surface, borderWidth: 2, borderColor: good ? KC.ok : chosen ? KC.accent : KC.line }}>
            {o.image ? <View style={{ alignItems: 'center', marginBottom: 6 }}><KidQuizImage rel={o.image} size={120} /></View> : null}
            <KTxt weight="extrabold" size={17} color={chosen ? KC.onAccent : KC.text}>{good ? '✓ ' : ''}{o.text}</KTxt>
          </Pressable>
        );
      })}
    </View>
    {fb ? (
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <KTxt weight="extrabold" color={fb.correct ? KC.ok : KC.accent}>{fb.correct ? `✓ ${t('kdRight' as never)}` : t('kqtAlmost' as never)}</KTxt>
        {fb.explanation ? <KTxt size={14} color={KC.text2}>{fb.explanation}</KTxt> : null}
      </View>) : null}
    <View style={{ gap: 10 }}>
      {fb ? <KButton label={t((last ? 'kdSee' : 'kdQNext') as never)} loading={busy} onPress={() => void next()} /> : null}
      <KButton label={t('kqtBack' as never)} variant="soft" onPress={onClose} />
    </View>
  </>);
}

export default function KidsThemeQuiz() {
  const { t: tt, locale } = useSession();
  const t = tt as unknown as T;
  const { kid, kidApi, epoch } = useKid();
  const [items, setItems] = useState<ThemeQuizItem[] | null>(null);
  const [art, setArt] = useState('');
  const [play, setPlay] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { { const r = await kidApi.get<{ items: ThemeQuizItem[]; art?: string }>(`/kids/quizzes?lang=${themeLangQuery(locale)}`); setItems(r.items); setArt(r.art ?? ''); }; } catch { setItems([]); }
  }, [kidApi, locale]);
  useEffect(() => { if (kid) void load(); }, [load, kid, epoch]);
  if (!kid) return <Redirect href="/kids" />;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/kids/garden'));
  return (
    <KScreen bar="learn">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>
        {play ? <Play id={play} onClose={() => { setPlay(null); void load(); }} /> : (<>
          <KTxt weight="extrabold" size={26} accessibilityRole="header">{t('kgA_tquiz' as never)}</KTxt>
          <KidEntryArt art={art} name="quiz" height={150} />
          <KTxt color={KC.text2}>{t('kqtIntro' as never)}</KTxt>
          {items === null ? <KTxt color={KC.text2}>…</KTxt> : items.length === 0 ? <KTxt>{t('kqtEmpty' as never)}</KTxt> : items.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" onPress={() => setPlay(x.id)}
              style={{ minHeight: 84, padding: 16, gap: 4, borderRadius: 20, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.line }}>
              {x.cover ? <KidQuizImage rel={x.cover} size={96} /> : null}
              <KTxt weight="extrabold" size={18}>{x.title}</KTxt>
              {x.intro ? <KTxt size={14} color={KC.text2}>{x.intro}</KTxt> : null}
              <KTxt size={13} weight="bold" color={KC.accent}>{x.perfect ? `⭐ ${t('kqtPerfect' as never)}` : x.done ? `✓ ${t('kqtDone' as never)}` : t('kqtQuestions' as never, { n: x.count })}</KTxt>
            </Pressable>))}
          <KButton label={t('kqtBack' as never)} variant="soft" onPress={leave} />
        </>)}
      </ScrollView>
    </KScreen>
  );
}
