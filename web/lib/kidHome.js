// Mejliss Kids, nouveau design : logique pure de l'accueil de l'enfant (partagée avec les tests).
/** Cartes « pour toi aujourd'hui » : [clé du texte, adresse, nom de l'image d'entrée]. */
export function todayItems(feat) {
  return [
    ...(feat('audyn') ? [['kdTodayStory', '/kids/histoires', 'histoires']] : []),
    ['kdTodayQuiz', '/kids/quiz', 'quiz'],
    ['kdTodayAct', '/kids?tab=act', 'activites'],
  ];
}
