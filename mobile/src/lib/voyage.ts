// Grand Voyage (Kids, étape 10) : types de l'API et pages d'une étape (identique au site, web/lib/voyage.js).
// Les textes de ChatGPT commencent par une balise de nature entre crochets ([FICTION PÉDAGOGIQUE] ou [PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION]) :
// l'enfant voit un petit bandeau clair à la place de la balise brute.
export type VoyageStepHead = { id: string; n: number; lang: string; fallback: boolean; title: string; subtitle: string; done: boolean };
export type VoyageStory = { story: string; title: string; steps: VoyageStepHead[] };
export type VoyageCite = { surah: number; verse: number; arabic: string; translation: string };
export type VoyageStep = {
  id: string; n: number; lang: string; fallback: boolean; story: string; title: string; subtitle: string; duration: string; opening: string; account: string; reading: string;
  talk: string[]; activity: string; tasks: string[]; geography: string; closing: string; citations: VoyageCite[];
  questions: { id: string; question: string; choices: { i: number; text: string }[] }[];
};
export type VoyagePage = { k: 'open' | 'account' | 'cites' | 'together' | 'q' | 'close'; i?: number };

export function splitTag(text: string): { kind: 'fiction' | 'paraphrase' | ''; body: string } {
  const s = String(text || '');
  const m = /^\[([^\]]{2,80})\]\s*/.exec(s);
  if (!m) return { kind: '', body: s };
  const tag = m[1].toUpperCase();
  return { kind: tag.includes('FICTION') || tag.includes('خيال') ? 'fiction' : tag.includes('PARAPHRASE') || tag.includes('شرح') ? 'paraphrase' : '', body: s.slice(m[0].length) };
}

/** Les « pages » d'une étape : ouverture, récit + lecture, citations livrées, à faire ensemble, une page par question, clôture. */
export function pagesOf(s: VoyageStep): VoyagePage[] {
  const p: VoyagePage[] = [{ k: 'open' }, { k: 'account' }];
  if (s.citations.some((c) => c.arabic || c.translation)) p.push({ k: 'cites' });
  if (s.tasks.length || s.activity || s.talk.length) p.push({ k: 'together' });
  s.questions.forEach((_, i) => p.push({ k: 'q', i }));
  p.push({ k: 'close' });
  return p;
}
