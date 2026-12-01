// Quiz thématiques de l'espace enfant (étape 7) : types de l'API et petites règles communes au téléphone et à la télé.
export type ThemeQuizItem = { id: string; lang: string; fallback: boolean; title: string; intro: string; adultHelp: string; count: number; done: boolean; perfect: boolean; cover?: string | null };
export type ThemeQuizPlay = {
  id: string; lang: string; fallback: boolean; title: string; intro: string; adultHelp: string;
  questions: { id: string; question: string; options: { i: number; text: string; image?: string }[] }[];
};
export type ThemeAnswer = { correct: boolean; correctIndex: number; explanation: string };
export type ThemeFinish = { score: number; total: number; lang: string };

/** Étoiles de l'enfant (1 à 3) : jamais zéro, jamais « raté ». */
export const themeStars = (score: number, total: number): 1 | 2 | 3 =>
  total > 0 && score >= total ? 3 : total > 0 && score * 3 >= total * 2 ? 2 : 1;

export const themeLangQuery = (locale: string) => encodeURIComponent(String(locale || 'fr').slice(0, 2));
