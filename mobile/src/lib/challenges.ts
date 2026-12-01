// Défis du mois de l'espace enfant (étape 8) : types de l'API.
export type Challenge = { id: string; lang: string; fallback: boolean; title: string; instruction: string; steps: string[]; adultHelp: string; monthly: boolean; state: 'todo' | 'claimed' | 'validated' };
/** Clé de texte du bandeau d'état d'un défi ('' : bouton « J'ai relevé le défi »). */
export const challengeStateKey = (s: Challenge['state']) => (s === 'claimed' ? 'kcWaiting' : s === 'validated' ? 'kcValidated' : '');
