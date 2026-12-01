// Mejliss Kids, application : navigation de l'espace enfant d'après les maquettes validées le 01/12 (barre du bas + menu plein écran).
// Logique pure (testée) : les écrans ne font que l'afficher.
export type BarKey = 'home' | 'watch' | 'learn' | 'act' | 'menu';
export type NavTarget = { pathname: string; params?: Record<string, string> };

/** Les cinq entrées de la barre du bas : [clé, clé du texte, icône Feather, destination]. */
export const KID_BAR: readonly (readonly [BarKey, string, string, NavTarget])[] = [
  ['home', 'kdMHome', 'home', { pathname: '/kids/garden' }],
  ['watch', 'kdMWatch', 'play-circle', { pathname: '/kids/home' }],
  ['learn', 'kdMLearn', 'book-open', { pathname: '/kids/quiz' }],
  ['act', 'kdMAct', 'zap', { pathname: '/kids/garden', params: { tab: 'acts' } }],
  ['menu', 'krMenu', 'menu', { pathname: '/kids/menu' }],
];

export type MenuItem = { key: string; label: string; to: NavTarget };
export type MenuSection = { key: string; label: string; icon: string; items: MenuItem[] };

/** Rubriques du menu plein écran (mêmes que le menu de gauche du site). « Histoires du soir » seulement si la fonction est activée. */
export function kidMenuSections(feat: (id: string) => boolean = () => true): MenuSection[] {
  const it = (key: string, label: string, pathname: string, params?: Record<string, string>): MenuItem => ({ key, label, to: { pathname, params } });
  return [
    { key: 'home', label: 'kdMHome', icon: 'home', items: [it('home', 'kdMHome', '/kids/garden')] },
    { key: 'garden', label: 'krGarden', icon: 'sun', items: [it('garden', 'krMyPlant', '/kids/garden'), it('family', 'kgFamTitle', '/kids/garden', { tab: 'family' })] },
    { key: 'watch', label: 'kdMWatch', icon: 'play-circle', items: [it('videos', 'krVideos', '/kids/home'), ...(feat('audyn') ? [it('stories', 'awkNav', '/kids/stories')] : [])] },
    { key: 'learn', label: 'kdMLearn', icon: 'book-open', items: [it('quiz', 'kgA_tquiz', '/kids/quiz')] },
    { key: 'act', label: 'kdMAct', icon: 'zap', items: [
      it('act', 'kacTitle', '/kids/garden', { tab: 'acts' }), it('defis', 'kgA_defi', '/kids/challenges'), it('jeux', 'kgA_jeu', '/kids/games'),
      it('voyage', 'kgA_voyage', '/kids/voyage'), it('aventure', 'kgA_aventure', '/kids/adventure'),
    ] },
  ];
}

/** Entrée de la barre active selon l'écran (dernier segment de l'adresse) et l'onglet du jardin. */
export function barActive(leaf: string, tab?: string): BarKey {
  if (leaf === 'menu') return 'menu';
  if (leaf === 'home' || leaf === 'watch' || leaf === 'shorts' || leaf === 'stories' || leaf === 'story') return 'watch';
  if (leaf === 'quiz') return 'learn';
  if (leaf === 'challenges' || leaf === 'games' || leaf === 'voyage' || leaf === 'adventure') return 'act';
  if (leaf === 'garden') return tab === 'acts' ? 'act' : 'home';
  return 'home';
}

/** Style selon la tranche d'âge (même idée que le site : 3–5 très grand, 6–8 par défaut, 9–15 plus sobre). */
export function bandScale(band: string): { text: number; tile: number; compact: boolean } {
  if (band === '3-5') return { text: 1.25, tile: 132, compact: false };
  if (band === '9-12' || band === '13-15') return { text: 0.95, tile: 84, compact: true };
  return { text: 1, tile: 104, compact: false };
}
