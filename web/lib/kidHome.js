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
    ['home', 'kdMHome', '/kids'], ['garden', 'kgTMine', '/kids?tab=garden'], ['watch', 'kdMWatch', '/kids?tab=watch'],
    ...(learning !== false ? [['learn', 'kdMLearn', '/kids?tab=learn']] : []), ['act', 'kdMAct', '/kids?tab=act'],
  ];
}

/** Classe de style selon la tranche d'âge : 3–5 ans (très simple, très grand), 6–8 ans (par défaut), 9–15 ans (plus sobre, plus compact). */
export function bandClass(band) {
  return band === '3-5' ? 'k2-b35' : band === '9-12' || band === '13-15' ? 'k2-b915' : 'k2-b68';
}
