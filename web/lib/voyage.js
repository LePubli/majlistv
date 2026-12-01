// Grand Voyage (Kids, étape 10) : les textes de ChatGPT commencent par une balise de nature entre crochets
// ([FICTION PÉDAGOGIQUE] ou [PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION]). L'enfant voit un petit bandeau clair à la place de la balise brute.
export function splitTag(text) {
  const s = String(text || '');
  const m = /^\[([^\]]{2,80})\]\s*/.exec(s);
  if (!m) return { kind: '', body: s };
  const tag = m[1].toUpperCase();
  return { kind: tag.includes('FICTION') || tag.includes('خيال') ? 'fiction' : tag.includes('PARAPHRASE') || tag.includes('شرح') ? 'paraphrase' : '', body: s.slice(m[0].length) };
}
/** Les « pages » d'une étape : ouverture, récit + lecture, citations livrées, à faire ensemble, une page par question, clôture. */
export function pagesOf(s) {
  const p = [{ k: 'open' }, { k: 'account' }];
  if (s.citations.some((c) => c.arabic || c.translation)) p.push({ k: 'cites' });
  if (s.tasks.length || s.activity || s.talk.length) p.push({ k: 'together' });
  s.questions.forEach((_, i) => p.push({ k: 'q', i }));
  p.push({ k: 'close' });
  return p;
}
