// Mejliss Kids, application : navigation de l'espace enfant d'après les maquettes validées le 01/12 (barre du bas + menu plein écran).
// Logique pure (testée) : les écrans ne font que l'afficher.
export type BarKey = 'home' | 'watch' | 'learn' | 'act' | 'story';
export type NavTarget = { pathname: string; params?: Record<string, string> };

/** Les cinq entrées de la barre du bas (nouvelle base du 02/12) : [clé, clé du texte, icône Feather, destination]. */
export const KID_BAR: readonly (readonly [BarKey, string, string, NavTarget])[] = [
  ['home', 'kdMHome', 'home', { pathname: '/kids/zone' }],
  ['watch', 'kdMWatch', 'play-circle', { pathname: '/kids/zone', params: { z: 'watch' } }],
  ['learn', 'kdMLearn', 'book-open', { pathname: '/kids/zone', params: { z: 'learn' } }],
  ['act', 'kdMAct', 'zap', { pathname: '/kids/zone', params: { z: 'act' } }],
  ['story', 'kzStory', 'moon', { pathname: '/kids/stories' }],
];

/** Barre du bas filtrée : « Apprendre » seulement si la formule l'inclut, « Histoire du soir » seulement si la fonction est activée. */
export function kidBar(learning = true, feat: (id: string) => boolean = () => true) {
  return KID_BAR.filter((b) => (b[0] !== 'learn' || learning !== false) && (b[0] !== 'story' || feat('audyn')));
}

export type Zone = 'home' | 'watch' | 'learn' | 'act';
export const zoneOf = (z?: string): Zone => (z === 'watch' || z === 'learn' || z === 'act' ? z : 'home');
export type ZoneCard = { key: string; title: string; sub: string; art: string; to: NavTarget };

/** Cartes de l'accueil : une par ancienne rubrique (Regarder, Apprendre, Activités, Histoire du soir). */
export function zoneHomeCards(learning = true, feat: (id: string) => boolean = () => true): ZoneCard[] {
  return [
    { key: 'watch', title: 'kdMWatch', sub: 'kzHWatch', art: 'videos', to: { pathname: '/kids/zone', params: { z: 'watch' } } },
    ...(learning !== false ? [{ key: 'learn', title: 'kdMLearn', sub: 'kzHLearn', art: 'quiz', to: { pathname: '/kids/zone', params: { z: 'learn' } } }] : []),
    { key: 'act', title: 'kdMAct', sub: 'kzHAct', art: 'activites', to: { pathname: '/kids/zone', params: { z: 'act' } } },
    ...(feat('audyn') ? [{ key: 'story', title: 'kzStory', sub: 'kzHStory', art: 'histoires', to: { pathname: '/kids/stories' } }] : []),
  ];
}

/** Cartes d'une rubrique. Les contenus du catalogue, des badges et des quiz à revoir sont ceux de l'écran « Regarder » (paramètre v). */
export function zoneCards(zone: Zone, learning = true, feat: (id: string) => boolean = () => true): ZoneCard[] {
  const c = (key: string, title: string, sub: string, art: string, pathname: string, params?: Record<string, string>): ZoneCard => ({ key, title, sub, art, to: { pathname, params } });
  if (zone === 'watch') return [
    c('catalog', 'kzCatalog', 'kzCatalogSub', 'grand_voyage', '/kids/home'),
    ...(feat('shorts') ? [c('shorts', 'kzShorts', 'kzShortsSub', 'activites', '/kids/shorts')] : []),
  ];
  if (zone === 'learn') return [
    c('garden', 'krMyPlant', 'kzGardenSub', 'jardin', '/kids/garden'), c('family', 'kgFamTitle', 'kzFamSub', 'famille', '/kids/garden', { tab: 'family' }),
    c('due', 'kzDue', 'kzDueSub', 'quiz', '/kids/home', { v: 'due' }), c('badges', 'kdBadges', 'kzBadgesSub', 'defis_du_mois', '/kids/home', { v: 'badges' }),
  ];
  if (zone === 'act') return [
    ...(learning !== false ? [c('qvid', 'kzQuizVid', 'kzQuizVidSub', 'videos', '/kids/home', { v: 'due' }), c('qgarden', 'kzQuizGarden', 'kzQuizGardenSub', 'quiz', '/kids/quiz')] : []),
    c('games', 'kgA_jeu', 'kgAd_jeu', 'jeux_en_famille', '/kids/games'), c('defi', 'kgA_defi', 'kgAd_defi', 'defis_du_mois', '/kids/challenges'),
    c('voyage', 'kgA_voyage', 'kgAd_voyage', 'grand_voyage', '/kids/voyage'), c('aventure', 'kgA_aventure', 'kgAd_aventure', 'jardin', '/kids/adventure'),
    c('small', 'kzSmall', 'kzSmallSub', 'activites', '/kids/home', { v: 'small' }),
  ];
  return [];
}

export type MenuItem = { key: string; label: string; to: NavTarget };
export type MenuSection = { key: string; label: string; icon: string; items: MenuItem[] };

/** Rubriques du menu de gauche de la télé (même contenu que le menu du site). « Histoires du soir » seulement si la fonction est activée. */
export function kidMenuSections(feat: (id: string) => boolean = () => true): MenuSection[] {
  const it = (key: string, label: string, pathname: string, params?: Record<string, string>): MenuItem => ({ key, label, to: { pathname, params } });
  return [
    { key: 'home', label: 'kdMHome', icon: 'home', items: [it('home', 'kdMHome', '/kids/zone')] },
    { key: 'garden', label: 'krGarden', icon: 'sun', items: [it('garden', 'krMyPlant', '/kids/garden'), it('family', 'kgFamTitle', '/kids/garden', { tab: 'family' })] },
    { key: 'watch', label: 'kdMWatch', icon: 'play-circle', items: [it('videos', 'krVideos', '/kids/home'), ...(feat('audyn') ? [it('stories', 'awkNav', '/kids/stories')] : [])] },
    { key: 'learn', label: 'kdMLearn', icon: 'book-open', items: [it('quiz', 'kgA_tquiz', '/kids/quiz')] },
    { key: 'act', label: 'kdMAct', icon: 'zap', items: [
      it('act', 'kacTitle', '/kids/garden', { tab: 'acts' }), it('defis', 'kgA_defi', '/kids/challenges'), it('jeux', 'kgA_jeu', '/kids/games'),
      it('voyage', 'kgA_voyage', '/kids/voyage'), it('aventure', 'kgA_aventure', '/kids/adventure'),
    ] },
  ];
}

/** Entrée de la barre active selon l'écran (dernier segment de l'adresse) et le paramètre (rubrique `z` de l'écran zone, onglet du jardin). */
export function barActive(leaf: string, tab?: string): BarKey {
  if (leaf === 'zone') return zoneOf(tab) === 'home' ? 'home' : (zoneOf(tab) as BarKey);
  if (leaf === 'home' || leaf === 'watch' || leaf === 'shorts') return 'watch';
  if (leaf === 'stories' || leaf === 'story') return 'story';
  if (leaf === 'quiz' || leaf === 'challenges' || leaf === 'games' || leaf === 'voyage' || leaf === 'adventure') return 'act';
  if (leaf === 'garden') return tab === 'acts' ? 'act' : 'learn';
  return 'home';
}

/** Style selon la tranche d'âge (même idée que le site : 3–5 très grand, 6–8 par défaut, 9–15 plus sobre). */
export function bandScale(band: string): { text: number; tile: number; compact: boolean } {
  if (band === '3-5') return { text: 1.25, tile: 132, compact: false };
  if (band === '9-12' || band === '13-15') return { text: 0.95, tile: 84, compact: true };
  return { text: 1, tile: 104, compact: false };
}
