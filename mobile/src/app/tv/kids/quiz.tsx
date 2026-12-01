// Mejliss Kids, étape 7 : quiz thématiques sur la télé. Tout se fait à la télécommande : une liste de quiz, puis une question à la fois
// avec de grands boutons ; le serveur corrige chaque réponse. « Retour » revient à la liste, puis au Jardin.
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { KidEntryArt, KidQuizImage } from '@/components/kids/KidEntryArt';
import { KC, isTimeUp } from '@/lib/kids';
import { useTv } from '@/lib/tvTheme';
import { themeLangQuery, themeStars, type ThemeAnswer, type ThemeFinish, type ThemeQuizItem, type ThemeQuizPlay } from '@/lib/themeQuiz';
import { Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { starsText } from '@/components/kids/KidUi';
import { TvKidFrame } from '@/components/tv/TvKidFrame';

type T = (k: never, v?: Record<string, string | number>) => string;

export default function TvKidsQuiz() {
  const { t: tt, locale, dirStyle } = useSession();
  const t = tt as unknown as T;
  const { u } = useTv();
  const { kid, kidApi, epoch } = useKid();
  const acc = { accent: KC.accent, onAccent: KC.onAccent };
  const [items, setItems] = useState<ThemeQuizItem[] | null>(null);
  const [art, setArt] = useState('');
  const [q, setQ] = useState<ThemeQuizPlay | null | undefined>(null); // null : liste ; undefined : chargement ; objet : en jeu
  const [bad, setBad] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<{ questionId: string; i: number }[]>([]);
  const [fb, setFb] = useState<(ThemeAnswer & { chosen: number }) | null>(null);
  const [res, setRes] = useState<ThemeFinish | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useCallback(async () => {
    try { { const r = await kidApi.get<{ items: ThemeQuizItem[]; art?: string }>(`/kids/quizzes?lang=${themeLangQuery(locale)}`); setItems(r.items); setArt(r.art ?? ''); }; } catch { setItems([]); }
  }, [kidApi, locale]);
  useEffect(() => { if (kid) void list(); }, [list, kid, epoch]);
  const open = async (id: string) => {
    setQ(undefined); setStep(0); setPicks([]); setFb(null); setRes(null); setBad(false); setTimeUp(false);
    try { setQ(await kidApi.get<ThemeQuizPlay>(`/kids/quizzes/${id}?lang=${themeLangQuery(locale)}`)); }
    catch (e) { if (isTimeUp(e as { code?: string })) setTimeUp(true); setBad(true); setQ(undefined); }
  };
  const close = useCallback(() => { setQ(null); setBad(false); setTimeUp(false); void list(); }, [list]);
  const playing = q !== null || bad;
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (playing) close(); else if (router.canGoBack()) router.back(); else router.replace('/tv/kids/garden'); return true; });
    return () => s.remove();
  }, [playing, close]);
  if (!kid) return <Redirect href="/tv/kids" />;

  const pad = u(96);
  const frame = (body: React.ReactNode) => (
    <TvKidFrame active="quiz">
    <ScrollView style={[{ backgroundColor: KC.bg }, dirStyle]} contentContainerStyle={{ paddingTop: u(54), paddingBottom: u(80), paddingHorizontal: pad, gap: u(26), flexGrow: 1 }}>{body}</ScrollView>
    </TvKidFrame>
  );

  if (!playing) {
    return frame(<>
      <Txt weight="extrabold" size={u(56)} color={KC.text}>{t('kgA_tquiz' as never)}</Txt>
      <KidEntryArt art={art} name="quiz" height={u(220)} />
      <Txt size={u(26)} color={KC.text2}>{t('kqtIntro' as never)}</Txt>
      {items === null ? <Txt size={u(26)} color={KC.text2}>…</Txt> : items.length === 0 ? <Txt size={u(30)} color={KC.text}>{t('kqtEmpty' as never)}</Txt> : (
        <View style={{ gap: u(16), alignItems: 'flex-start' }}>
          {items.map((x, n) => (
            <TvButton key={x.id} first={n === 0} big label={`${x.title} · ${x.perfect ? '⭐' : x.done ? '✓' : t('kqtQuestions' as never, { n: x.count })}`} icon="help-circle" onPress={() => void open(x.id)} {...acc} />))}
        </View>)}
      <View style={{ flexDirection: 'row' }}><TvButton label={t('kqtBack' as never)} icon="arrow-left" onPress={() => router.replace('/tv/kids/garden')} {...acc} /></View>
    </>);
  }
  if (bad || !q) {
    return frame(<>
      <Txt weight="extrabold" size={u(40)} color={KC.text}>{bad ? t((timeUp ? 'kdTimeUpTitle' : 'kdQuizNone') as never) : '…'}</Txt>
      <View style={{ flexDirection: 'row' }}><TvButton first label={t('kqtBack' as never)} icon="arrow-left" onPress={close} {...acc} /></View>
    </>);
  }
  if (res) {
    const st = themeStars(res.score, res.total);
    return frame(<>
      <Txt weight="extrabold" size={u(56)} color={KC.text}>{t((st === 3 ? 'kdStars3' : st === 2 ? 'kdStars2' : 'kdStars1') as never)}</Txt>
      <Txt size={u(72)} accessibilityLabel={`${st} / 3`}>{starsText(st)}</Txt>
      <Txt size={u(30)} color={KC.text2}>{t('kdScore' as never, { n: res.score, t: res.total })}</Txt>
      <View style={{ flexDirection: 'row', gap: u(16) }}>
        <TvButton first label={t('kdReplay' as never)} icon="rotate-ccw" onPress={() => void open(q.id)} {...acc} />
        <TvButton label={t('kqtBack' as never)} icon="arrow-left" onPress={close} {...acc} />
      </View>
    </>);
  }

  const cur = q.questions[step];
  const last = step === q.questions.length - 1;
  const pick = async (i: number) => {
    if (fb || busy) return;
    setBusy(true);
    try {
      const r = await kidApi.post<ThemeAnswer>(`/kids/quizzes/${q.id}/answer`, { questionId: cur.id, i, lang: q.lang });
      setPicks((p) => [...p, { questionId: cur.id, i }]); setFb({ ...r, chosen: i });
    } catch { /* l'enfant peut réessayer */ } finally { setBusy(false); }
  };
  const next = async () => {
    if (!last) { setStep(step + 1); setFb(null); return; }
    setBusy(true);
    try { setRes(await kidApi.post<ThemeFinish>(`/kids/quizzes/${q.id}/finish`, { lang: q.lang, answers: picks })); } catch { /* réessayer */ } finally { setBusy(false); }
  };
  return frame(<>
    <Txt size={u(24)} color={KC.text2}>{q.title} · {t('kdQuestionOf' as never, { i: step + 1, n: q.questions.length })}{step === 0 && q.fallback ? ` · ${t('kdQuizOtherLang' as never, { l: t(`kdLang_${q.lang}` as never) })}` : ''}</Txt>
    {step === 0 && q.adultHelp ? <Txt size={u(24)} color={KC.text2}>{q.adultHelp}</Txt> : null}
    <Txt weight="extrabold" size={u(46)} color={KC.text} style={{ lineHeight: u(60) }}>{cur.question}</Txt>
    <View style={{ gap: u(16), alignItems: 'flex-start' }}>
      {cur.options.map((o, n) => (
        <View key={o.i} style={{ flexDirection: 'row', alignItems: 'center', gap: u(16) }}>
          {o.image ? <KidQuizImage rel={o.image} size={u(120)} /> : null}
          <TvButton first={n === 0 && !fb} big disabled={!!fb} label={`${fb?.correctIndex === o.i ? '✓ ' : ''}${o.text}`} onPress={() => void pick(o.i)} {...acc} />
        </View>))}
    </View>
    {fb ? (
      <View style={{ gap: u(8), maxWidth: u(1400) }}>
        <Txt weight="extrabold" size={u(34)} color={fb.correct ? KC.ok : KC.accent}>{fb.correct ? `✓ ${t('kdRight' as never)}` : t('kqtAlmost' as never)}</Txt>
        {fb.explanation ? <Txt size={u(28)} color={KC.text} style={{ lineHeight: u(40) }}>{fb.explanation}</Txt> : null}
        <View style={{ flexDirection: 'row', marginTop: u(12) }}><TvButton first big label={t((last ? 'kdSee' : 'kdQNext') as never)} icon="arrow-right" onPress={() => void next()} {...acc} /></View>
      </View>) : null}
  </>);
}
