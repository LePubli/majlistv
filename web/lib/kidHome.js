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
