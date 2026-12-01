// Mejliss Kids, nouveau design : logique pure de l'accueil de l'enfant (partagée avec les tests).
/** Cartes « pour toi aujourd'hui » : [clé du texte, adresse, nom de l'image d'entrée]. */
export function todayItems(feat) {
  return [
    ...(feat('audyn') ? [['kdTodayStory', '/kids/histoires', 'histoires']] : []),
    ['kdTodayQuiz', '/kids/quiz', 'quiz'],
    ['kdTodayAct', '/kids?tab=act', 'activites'],
  ];
}

/** Entrées du menu de l'enfant : [clé, clé du texte, adresse]. « Apprendre » n'existe que si la formule l'inclut. */
export function kidMenu(learning = true) {
  return [
    ['home', 'kdMHome', '/kids'], ['watch', 'kdMWatch', '/kids?tab=watch'],
    ...(learning !== false ? [['learn', 'kdMLearn', '/kids?tab=learn']] : []), ['act', 'kdMAct', '/kids?tab=act'],
  ];
}

/** Classe de style selon la tranche d'âge : 3–5 ans (très simple, très grand), 6–8 ans (par défaut), 9–15 ans (plus sobre, plus compact). */
export function bandClass(band) {
  return band === '3-5' ? 'k2-b35' : band === '9-12' || band === '13-15' ? 'k2-b915' : 'k2-b68';
}

/** Rubriques du menu de gauche (maquettes validées le 01/12) : [{ key, label, icon, href?, items: [[clé, clé du texte, adresse]] }].
 *  « Apprendre » n'existe que si la formule l'inclut ; « Histoires du soir » seulement si la fonction est activée. */
export function kidRail(learning = true, feat = () => true) {
  return [
    { key: 'home', label: 'kdMHome', icon: 'home', href: '/kids', items: [] },
    { key: 'garden', label: 'krGarden', icon: 'garden', items: [['garden', 'krMyPlant', '/kids?tab=garden'], ['family', 'kgFamTitle', '/kids?tab=garden&view=family']] },
    { key: 'watch', label: 'kdMWatch', icon: 'watch', items: [['videos', 'krVideos', '/kids?tab=watch'], ...(feat('audyn') ? [['stories', 'awkNav', '/kids/histoires']] : [])] },
    ...(learning !== false ? [{ key: 'learn', label: 'kdMLearn', icon: 'learn', items: [['quiz', 'kgA_tquiz', '/kids/quiz'], ['badges', 'kdBadges', '/kids?tab=learn'], ['due', 'kdDue', '/kids?tab=learn#kd-due']] }] : []),
    { key: 'act', label: 'kdMAct', icon: 'act', items: [['act', 'kacTitle', '/kids?tab=act'], ['defis', 'kgA_defi', '/kids/defis'], ['jeux', 'kgA_jeu', '/kids/jeux'], ['voyage', 'kgA_voyage', '/kids/voyage'], ['aventure', 'kgA_aventure', '/kids/aventure']] },
  ];
}

/** Entrée active du menu selon l'adresse (chemin) et, sur /kids, l'onglet et la vue. */
export function railActive(pathname, tab, view) {
  const p = pathname || '';
  const map = [['/kids/histoires', 'stories'], ['/kids/quiz', 'quiz'], ['/kids/defis', 'defis'], ['/kids/jeux', 'jeux'], ['/kids/voyage', 'voyage'], ['/kids/aventure', 'aventure'], ['/kids/watch', 'videos'], ['/kids/serie', 'videos'], ['/kids/univers', 'videos']];
  for (const [prefix, key] of map) if (p === prefix || p.startsWith(prefix + '/')) return key;
  if (tab === 'garden') return view === 'family' ? 'family' : 'garden';
  if (tab === 'watch') return 'videos';
  if (tab === 'learn') return 'badges';
  if (tab === 'act') return 'act';
  return 'home';
}
