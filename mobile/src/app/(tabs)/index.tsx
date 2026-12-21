// Accueil : comme celui du site. Bannière, « À réviser » / « Quiz à rattraper » / « Continuer à regarder », explorer par format,
// rangées du catalogue (séries comprises), bande Kids, citation du jour. Visiteur : même accueil avec invitation à créer un compte.
// Étape M1 : bloc « Aujourd'hui » sous la bannière et rangée « À regarder plus tard » (comme sur le site).
// Étape M3 : bandeaux de saison et du vendredi. Étape M6 : « Par quoi commencer ? » et visite guidée.
// Étape N7 (comme le site N3 et N6) : une carte « À faire aujourd'hui » (avec les quiz à passer) au lieu des rangées « À réviser »
// et « Quiz à rattraper », une seule bande de saison (sinon le vendredi), plus de tuiles de formats (onglets du Catalogue),
// rangée « Ma liste » (favoris + plus tard) au lieu de « À regarder plus tard ».
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSession } from '@/lib/session';
import { useAsync } from '@/lib/useAsync';
import { useDownloads } from '@/lib/downloadStore';
import { progressOf } from '@/lib/media';
import type { Card, Citation, Home, KidsHome } from '@/lib/types';
import { mergeMyList } from '@/lib/mylist';
import { colors, currentSkin } from '@/lib/theme';
import { homeFeed, isTallRow, type Insert } from '@/lib/homeLayout';
import type { HomeRow } from '@/lib/types';
import { PmDiscover, PmHero, PmLearnBanner, PmShorts } from '@/components/premium/PmHome';
import { Button, ErrorBox, Loading, Panel, Txt, screenStyle } from '@/components/ui';
import { Hero } from '@/components/Hero';
import { Rail } from '@/components/Rail';
import { HomeSpot, splitHomeCollections, type HomeCollection } from '@/components/HomeSpot';
import { openCollection } from '@/components/CollectionCard';
import { SeriesCard } from '@/components/SeriesCard';
import { TalkCard } from '@/components/TalkCard';
import { CitationCard } from '@/components/CitationCard';
import { EventsBand, KidsBand } from '@/components/HomeBands';
import { TodayBlock } from '@/components/TodayBlock';
import { SeasonBands } from '@/components/SeasonBands';
import { StartCards, TourModal } from '@/components/Onboarding';

export default function HomeScreen() {
  const { api, user, t, config, feat, dirStyle } = useSession();
  const dls = useDownloads();
  // Étape M6 : visite guidée (bouton « Par quoi commencer ? », menu ☰ → « Visite guidée », lien /?tour=1).
  const params = useLocalSearchParams<{ tour?: string }>();
  const [tour, setTour] = useState(false);
  useEffect(() => { if (params.tour === '1' && feat('onboarding')) { setTour(true); router.setParams({ tour: undefined }); } }, [params.tour]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = useAsync(() => api.get<Home>('/home'), [user?.id]);
  const cont = useAsync(async () => (user ? await api.get<Card[]>('/me/continue').catch(() => []) : []), [user?.id]);
  const listOn = feat('watchlater') || feat('favorites');
  // Collections éditoriales (rangée de l'accueil, comme sur le site) : seulement si la fonction est activée.
  const cols = useAsync(async () => { if (!feat('collections')) return [] as HomeCollection[]; const r = await api.get<{ collections: HomeCollection[] }>('/collections/home').catch(() => null); return Array.isArray(r?.collections) ? r!.collections : []; }, [user?.id]);
  const myList = useAsync(async () => {
    if (!user || !listOn) return [];
    const [l, f] = await Promise.all([
      feat('watchlater') ? api.get<Card[]>('/me/watchlater').catch(() => [] as Card[]) : Promise.resolve([] as Card[]),
      feat('favorites') ? api.get<Card[]>('/me/favorites').catch(() => [] as Card[]) : Promise.resolve([] as Card[]),
    ]);
    return mergeMyList(l, f).slice(0, 16);
  }, [user?.id, listOn]);
  const kids = useAsync(async () => (feat('kids') ? await api.get<KidsHome>('/home/kids', undefined, false).catch(() => null) : null), [feat('kids')]); // eslint-disable-line react-hooks/exhaustive-deps
  const cit = useAsync(async () => (feat('citations') ? await api.get<Citation>('/citation/today', undefined, false).catch(() => null) : null), [feat('citations')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [refreshing, setRefreshing] = useState(false);

  // Au retour sur l'accueil (après avoir regardé), « Continuer à regarder » se met à jour.
  useFocusEffect(useCallback(() => { void cont.reload(); void myList.reload(); }, [user?.id])); // eslint-disable-line react-hooks/exhaustive-deps

  if (home.loading && !home.data) return <SafeAreaView style={[screenStyle, dirStyle]} edges={[]}><Loading /></SafeAreaView>;
  if (!home.data) {
    // Hors connexion : l'accueil ne peut pas se charger, mais les téléchargements restent accessibles (22b-6).
    return (
      <SafeAreaView style={[screenStyle, dirStyle]}>
        <ErrorBox onRetry={home.reload} />
        {dls.records.length ? <View style={{ padding: 18 }}><Button label={t('dl.open')} onPress={() => router.push('/downloads')} /></View> : null}
      </SafeAreaView>
    );
  }
  const rows = home.data.rows ?? [];
  const trial = config?.trialDays ?? 0;
  const { spots, rest } = splitHomeCollections(cols.data ?? []);
  const premium = currentSkin() === 'premium';

  const rowRail = (r: HomeRow, i: number) => (r.key === 'series' ? (
    <Rail title={t('rowSeries')} items={r.series ?? []} onSeeAll={() => router.navigate('/series')} size={premium && isTallRow(i) ? 'tall' : 'wide'}
      render={(x, w, sz) => <SeriesCard series={x} width={w} tall={sz === 'tall'} />} />
  ) : (
    <Rail
      title={r.key === 'new' ? t('rowNew') : r.key === 'foryou' ? t('forYou') : r.key === 'beginner' ? t('rowBeginner') : (r.title ?? '')}
      badge={r.forYou ? `★ ${t('forYou')}` : null}
      items={r.talks ?? []}
      onSeeAll={r.categoryId && (r.total ?? 0) > (r.talks?.length ?? 0) ? () => router.navigate({ pathname: '/talks', params: { cat: String(r.categoryId) } }) : undefined}
      seeAllLabel={t('rowSeeAll')}
      size={isTallRow(i) ? 'tall' : 'wide'}
      render={(x, w, sz) => <TalkCard talk={x} width={w} variant={sz} />}
    />
  ));
  const otherCollections = rest.map((c, k) => (
    <Rail key={c.id} title={c.title} items={c.talks ?? []} size={isTallRow(k) ? 'tall' : 'wide'}
      onSeeAll={c.mode === 'personal' ? undefined : () => openCollection(c.id)} seeAllLabel={t('rowSeeAll')}
      render={(x, w, sz) => <TalkCard talk={x} width={w} variant={sz} />} />
  ));
  // La une « Premium » : les vidéos mises en avant, sinon les dernières (comme le site).
  const hero = home.data.hero;
  const heroItems = hero?.mode === 'featured' && hero.items?.length ? hero.items : (rows.find((r) => r.talks)?.talks ?? []).slice(0, 5);
  const inserts: Insert[] = [...(spots[0] ? ['spot1' as const] : []), 'shorts', ...(spots[1] ? ['spot2' as const] : [])];

  return (
    <View style={[screenStyle, dirStyle]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40, gap: 22 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.gold} onRefresh={async () => { setRefreshing(true); await Promise.all([home.reload(), cont.reload(), myList.reload(), cols.reload()]); setRefreshing(false); }} />}
      >
        {premium && hero?.mode !== 'custom' && heroItems.length ? <PmHero items={heroItems} /> : <Hero hero={hero} />}

        {/* Invitations et rappels propres à l'application : sous la une ; en « Premium » après les rangées de reprise, comme le site. */}
        {premium ? null : <><StartCards onTour={() => setTour(true)} /><TodayBlock home /><SeasonBands /></>}

        {(cont.data ?? []).length > 0 ? <Rail title={t('continueWatching')} items={cont.data ?? []} onSeeAll={() => router.navigate('/library')} seeAllLabel={t('library')} render={(x, w) => <TalkCard talk={x} width={w} progress={progressOf(x)} />} /> : null}

        {(myList.data ?? []).length > 0 ? <Rail title={t('lbMyList')} items={myList.data ?? []} onSeeAll={() => router.navigate({ pathname: '/library', params: { tab: 'list' } })} seeAllLabel={t('rowSeeAll')} render={(x, w) => <TalkCard talk={x} width={w} progress={progressOf(x)} />} /> : null}

        {premium ? <><TodayBlock home /><SeasonBands /><StartCards onTour={() => setTour(true)} /></> : null}

        <EventsBand />

        {rows.length === 0 ? <Txt color={colors.muted} style={{ paddingHorizontal: 16 }}>{t('noTalks')}</Txt> : null}
        {premium ? (
          <>
            {homeFeed(rows, inserts).map((f) => (f.kind === 'row'
              ? <React.Fragment key={f.row.key}>{rowRail(f.row, f.index)}</React.Fragment>
              : f.insert === 'shorts' ? <PmShorts key="shorts" /> : <HomeSpot key={f.insert} c={spots[f.insert === 'spot1' ? 0 : 1]} />))}
            {otherCollections}
            <KidsBand data={kids.data} />
            <PmLearnBanner />
          </>
        ) : (
          <>
            {rows.map((r, i) => (
              <React.Fragment key={r.key}>
                {rowRail(r, i)}
                {i >= 3 && (i - 3) % 3 === 0 && spots[Math.floor((i - 3) / 3)] ? <HomeSpot c={spots[Math.floor((i - 3) / 3)]} /> : null}
                {i === 0 ? <KidsBand data={kids.data} /> : null}
              </React.Fragment>
            ))}
            {rows.length === 0 ? <KidsBand data={kids.data} /> : null}
            {/* Sélections non encore posées (moins de 4 rangées), puis les autres collections en rangées, comme le site */}
            {spots.slice(Math.max(0, Math.floor((rows.length - 1 - 3) / 3) + 1)).map((c) => <HomeSpot key={c.id} c={c} />)}
            {otherCollections}
          </>
        )}

        <CitationCard c={cit.data} />

        {!user ? (
          <Panel style={{ marginHorizontal: 16, gap: 12 }}>
            <Txt weight="bold" size={16}>{t('heroEyebrow')}</Txt>
            <Button label={trial > 0 ? t('heroCta') : t('register')} onPress={() => router.push({ pathname: '/login', params: { mode: 'register' } })} />
            {trial > 0 ? <Txt size={12} color={colors.muted}>{t('heroNote', { n: trial })}</Txt> : null}
          </Panel>
        ) : null}
        {premium ? <PmDiscover /> : null}
      </ScrollView>
      <TourModal visible={tour} onClose={() => setTour(false)} />
    </View>
  );
}
