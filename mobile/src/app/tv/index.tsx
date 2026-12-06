// Accueil TV (refonte TV-R) : image à la une en plein écran, texte à gauche, boutons « Regarder » et « Ma liste », puis les rangées
// (Continuer, puis les rangées de l'accueil du site). Quand on parcourt une rangée, l'image de fond suit la vignette choisie.
// La flèche haut / bas passe d'une rangée à l'autre, gauche / droite d'une vidéo à l'autre ; la liste défile toute seule.
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSession } from '@/lib/session';
import { useAsync } from '@/lib/useAsync';
import { tvRowCardWidth, tvRows } from '@/lib/tv';
import { tvc, useTv } from '@/lib/tvTheme';
import type { Card, CollectionItem, Home } from '@/lib/types';
import { Loading, Txt } from '@/components/ui';
import { TvShell } from '@/components/tv/TvShell';
import { TvRow } from '@/components/tv/TvCard';
import { TvCollectionRow } from '@/components/tv/TvCollectionCard';
import { TvHero } from '@/components/tv/TvHero';

export default function TvHome() {
  const { api, user, t, feat } = useSession();
  const { u, W } = useTv();
  const home = useAsync(() => api.get<Home>('/home'), [user?.id]);
  const cont = useAsync(async () => (user ? await api.get<Card[]>('/me/continue').catch(() => []) : []), [user?.id]);
  // Collections éditoriales (rangée sous « Continuer »), seulement si la fonction est activée.
  // Collections de l'accueil (mêmes que le site) : une rangée de vidéos par collection, après les rangées du catalogue.
  const colRows = useAsync(async () => { if (!feat('collections')) return [] as { id: string; title: string; talks: Card[] }[]; const r = await api.get<{ collections: { id: string; title: string; talks: Card[] }[] }>('/collections/home').catch(() => null); return Array.isArray(r?.collections) ? r!.collections.filter((c) => (c.talks || []).length > 0) : []; }, []);
  const cols = useAsync(async () => (feat('collections') ? await api.get<CollectionItem[]>('/collections').catch(() => [] as CollectionItem[]) : []), []);
  const rows = tvRows(home.data?.rows ?? []);
  const heroData = home.data?.hero;
  const featuredItems = heroData && heroData.mode === 'featured' ? heroData.items.slice(0, 5) : [];
  const featured = featuredItems.length > 0;
  const custom = heroData && heroData.mode === 'custom' && (heroData.imageUrl || heroData.title) ? { title: heroData.title, subtitle: heroData.subtitle, imageUrl: heroData.imageUrl } : null;
  // Sans vidéo à la une choisie dans l'admin : la première vidéo de la première rangée.
  const fallback = (rows[0]?.talks?.[0] as Card | undefined) ?? null;
  const heroItems: Card[] = featured ? featuredItems : custom ? [] : fallback ? [fallback] : [];
  const hasHero = heroItems.length > 0 || !!custom;
  const [bg, setBg] = useState<Card | null>(null);
  const pad = u(200);
  const cardW = tvRowCardWidth(W, pad, u(28), 4.3); // 4,3 vignettes par rangée : la cinquième dépasse pour montrer qu'on peut défiler
  const hasCont = !!cont.data && cont.data.length > 0;

  return (
    <TvShell overlay>
      {home.loading && !home.data ? <Loading /> : (
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ paddingBottom: u(80) }} showsVerticalScrollIndicator={false}>
            {hasHero ? (
              <TvHero items={heroItems} custom={custom} override={bg} onHeroFocus={() => setBg(null)} firstFocus={!hasCont && heroItems.length > 0} featured={featured} pad={pad} />
            ) : <View style={{ height: u(140) }} />}
            <View style={{ gap: u(36), marginTop: hasHero ? u(30) : 0 }}>
              {hasCont ? <TvRow title={t('tv.continue')} talks={cont.data!} cardW={cardW} padStart={pad} first onFocusTalk={setBg} /> : null}
              {(cols.data ?? []).length > 0 ? <TvCollectionRow title={t('colNav')} items={cols.data ?? []} cardW={cardW} padStart={pad} /> : null}
              {rows.map((r, i) => (
                <TvRow key={r.key} title={r.title || t('tv.featured')} talks={(r.talks ?? []) as Card[]} cardW={cardW} padStart={pad}
                  first={!hasHero && !hasCont && i === 0} onFocusTalk={setBg} />
              ))}
              {(colRows.data ?? []).map((c) => <TvRow key={`col-${c.id}`} title={c.title} talks={c.talks} cardW={cardW} padStart={pad} onFocusTalk={setBg} />)}
            </View>
            {!hasHero && rows.length === 0 ? <Txt size={u(26)} color={tvc.muted} style={{ paddingHorizontal: pad }}>{t('tv.empty')}</Txt> : null}
          </ScrollView>
        </View>
      )}
    </TvShell>
  );
}

