// Mejliss Kids, nouvelle base (validée par Epok le 02/12) : accueil et 4 grandes rubriques (Regarder, Apprendre, Activités, Histoire du soir)
// en grandes cartes, identiques sur le site, le téléphone et la télévision. Logique pure, partagée avec les tests.

/** Rubriques de navigation : [clé, clé du texte, adresse, icône]. « Apprendre » n'existe que si la formule l'inclut ; « Histoire du soir » seulement si la fonction est active. */
export function zoneNav(learning = true, feat = () => true) {
  return [
    ['home', 'kdMHome', '/kids', 'home'],
    ['watch', 'kdMWatch', '/kids?tab=watch', 'watch'],
    ...(learning !== false ? [['learn', 'kdMLearn', '/kids?tab=learn', 'learn']] : []),
    ['act', 'kdMAct', '/kids?tab=act', 'act'],
    ...(feat('audyn') ? [['story', 'kzStory', '/kids/histoires', 'moon']] : []),
  ];
}

/** Cartes de l'accueil : [clé, titre, sous-titre, adresse, image]. */
export function zoneHomeCards(learning = true, feat = () => true) {
  return [
    ['watch', 'kdMWatch', 'kzHWatch', '/kids?tab=watch', 'videos'],
    ...(learning !== false ? [['learn', 'kdMLearn', 'kzHLearn', '/kids?tab=learn', 'quiz']] : []),
    ['act', 'kdMAct', 'kzHAct', '/kids?tab=act', 'activites'],
    ...(feat('audyn') ? [['story', 'kzStory', 'kzHStory', '/kids/histoires', 'histoires']] : []),
  ];
}

/** Cartes de chaque rubrique : [clé, titre, sous-titre, adresse, image]. Les vues internes passent par ?v=… */
export function zoneCards(section, learning = true, feat = () => true) {
  if (section === 'watch') return [
    ['resume', 'kzResume', 'kzResumeSub', '/kids?tab=watch&v=resume', 'videos'],
    ['shorts', 'kzShorts', 'kzShortsSub', '/kids/shorts', 'activites'],
    ['series', 'kzSeries', 'kzSeriesSub', '/kids?tab=watch&v=series', 'histoires'],
    ['catalog', 'kzCatalog', 'kzCatalogSub', '/kids?tab=watch&v=catalog', 'grand_voyage'],
  ];
  if (section === 'learn') return [
    ['garden', 'krMyPlant', 'kzGardenSub', '/kids?tab=garden', 'jardin'],
    ['family', 'kgFamTitle', 'kzFamSub', '/kids?tab=garden&view=family', 'famille'],
    ['due', 'kzDue', 'kzDueSub', '/kids?tab=learn&v=due', 'quiz'],
    ['badges', 'kdBadges', 'kzBadgesSub', '/kids?tab=learn&v=badges', 'defis_du_mois'],
  ];
  if (section === 'act') return [
    ['qvid', 'kzQuizVid', 'kzQuizVidSub', '/kids?tab=learn&v=due', 'videos'],
    ['qgarden', 'kzQuizGarden', 'kzQuizGardenSub', '/kids/quiz', 'quiz'],
    ['games', 'kgA_jeu', 'kgAd_jeu', '/kids/jeux', 'jeux_en_famille'],
    ['defi', 'kgA_defi', 'kgAd_defi', '/kids/defis', 'defis_du_mois'],
    ['voyage', 'kgA_voyage', 'kgAd_voyage', '/kids/voyage', 'grand_voyage'],
    ['aventure', 'kgA_aventure', 'kgAd_aventure', '/kids/aventure', 'jardin'],
    ['small', 'kzSmall', 'kzSmallSub', '/kids?tab=act&v=small', 'activites'],
  ].filter(([k]) => !(k === 'qvid' && learning === false) && !(k === 'qgarden' && learning === false));
  return [];
}

/** Vues internes autorisées pour chaque rubrique (paramètre ?v=). */
export const ZONE_VIEWS = { watch: ['resume', 'series', 'catalog'], learn: ['due', 'badges'], act: ['small'] };
export const zoneView = (tab, v) => (ZONE_VIEWS[tab] || []).includes(v) ? v : null;

/** Rubrique active selon l'adresse et l'onglet. */
export function zoneActive(pathname, tab) {
  const p = pathname || '';
  if (p.startsWith('/kids/histoires')) return 'story';
  if (['/kids/quiz', '/kids/defis', '/kids/jeux', '/kids/voyage', '/kids/aventure'].some((x) => p === x || p.startsWith(x + '/'))) return 'act';
  if (['/kids/watch', '/kids/serie', '/kids/univers', '/kids/shorts'].some((x) => p === x || p.startsWith(x + '/'))) return 'watch';
  return ['watch', 'learn', 'act'].includes(tab) ? tab : 'home';
}

/** Adresse de la page « code parent » : changer de profil (retour au choix des profils) ou quitter l'espace Kids (retour au site). */
export const exitHref = (to) => `/kids/sortie?to=${to === 'profile' ? 'profile' : 'site'}`;
export const exitTarget = (search) => (new URLSearchParams(search || '').get('to') === 'profile' ? '/kids' : '/');
