// Mejliss Kids : adaptateurs d'import. La « livraison complémentaire » de ChatGPT (01/12/2026) décrit certains contenus autrement que
// les importeurs de l'étape 7 à 10 (questions de quiz à plat, défis sans titre ni étapes, questions du Grand Voyage traduites question par question).
// Ces fonctions ramènent ces fichiers à la forme attendue AVANT la vérification zod ; un fichier déjà au bon format passe tel quel.
// Rien n'est inventé : on ne fait que regrouper, renommer ou recopier des textes déjà présents dans le fichier.
const LANGS = ['fr', 'en', 'ar'];
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const elementsOf = (b) => (isObj(b) && Array.isArray(b.elements) ? b.elements : isObj(b) ? [b] : []);
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/** Quiz « à plat » (une question par élément, avec un « theme ») → un quiz par thème et par jeu de tranches d'âge. */
export function adaptQuiz(body) {
  const els = elementsOf(body);
  if (!els.length || !els.every((e) => isObj(e) && isObj(e.fr) && typeof e.fr.question === 'string' && !e.fr.titre && !e.fr.questions)) return body;
  const groups = new Map();
  for (const e of els) {
    const theme = String(e.fr.theme || '').trim();
    if (!theme || !Array.isArray(e.tranches_age)) return body;
    const k = theme + '|' + [...e.tranches_age].sort().join(',');
    if (!groups.has(k)) groups.set(k, { theme, items: [] });
    groups.get(k).items.push(e);
  }
  const elements = [...groups.values()].map(({ theme, items }, i) => {
    const first = items[0];
    const q = { id: `mk-quiz-${slug(theme)}-${[...first.tranches_age].sort().join('-')}`, version: first.version, ordre: i + 1, tranches_age: first.tranches_age, nature: first.nature, source: first.source };
    for (const l of LANGS) {
      const th = isObj(first[l]) && first[l].theme ? String(first[l].theme) : null;
      q[l] = th ? { titre: th, ...(l === 'fr' ? { questions: items.map((x) => ({ id: x.id, version: x.version, ordre: x.ordre, fr: x.fr, en: x.en, ar: x.ar, nature: x.nature, source: x.source })) } : {}) } : (l === 'fr' ? {} : {});
    }
    return q;
  });
  return { elements };
}

/** Défis « mois / theme / consigne » → titre = thème, une étape = la consigne (l'écran n'affiche pas deux fois la même phrase). */
export function adaptChallenges(body) {
  const els = elementsOf(body);
  if (!els.length) return body;
  const fix = (e) => {
    if (!isObj(e)) return e;
    const o = { ...e };
    for (const l of LANGS) {
      const s = o[l];
      if (isObj(s) && !s.titre && typeof s.theme === 'string' && typeof s.consigne === 'string') o[l] = { ...s, titre: s.theme, etapes: Array.isArray(s.etapes) ? s.etapes : [s.consigne] };
    }
    return o;
  };
  return { elements: els.map(fix) };
}

/** Grand Voyage : « questions » de ChatGPT = [{id, fr:{question,…}, en:{…}, ar:{…}}] → une liste de questions PAR langue. */
export function adaptVoyage(body) {
  const els = elementsOf(body);
  if (!els.length) return body;
  const fix = (e) => {
    if (!isObj(e) || !isObj(e.fr) || !Array.isArray(e.fr.questions) || !e.fr.questions.some((q) => isObj(q) && isObj(q.fr))) return e;
    const nested = e.fr.questions;
    const o = { ...e };
    for (const l of LANGS) {
      const qs = nested.filter((q) => isObj(q) && isObj(q[l]) && typeof q[l].question === 'string').map((q) => ({ id: q.id, ...q[l] }));
      const side = isObj(o[l]) ? { ...o[l] } : {};
      if (qs.length) side.questions = qs; else delete side.questions;
      o[l] = side;
    }
    return o;
  };
  return { elements: els.map(fix) };
}
