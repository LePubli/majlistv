// Mejliss Kids, étape 10 : Le Grand Voyage (lecture). Import des fichiers « lot » de ChatGPT (une étape par fichier), lecture adaptée à
// l'âge pour l'enfant, questions corrigées par le serveur, « arrivée » à la fin d'une étape (3 points au Jardin, une fois par étape).
// Le contenu mêle trois natures balisées dans le texte : [FICTION PÉDAGOGIQUE] (Jeddi), [PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION] (récit)
// et le texte coranique lui-même (citations_canoniques, seulement s'il est livré). Rien n'est montré avant la validation d'Epok.
import { z } from 'zod';
import { pool } from './db.js';
import { TQ_BANDS, TQ_LANGS } from './kidTQuiz.js';

const idRe = /^[a-z0-9][a-z0-9_-]{2,80}$/;
/** Ordre des histoires : Youssouf puis Adam, les autres ensuite (ordre alphabétique). */
export const STORY_ORDER = ['yusuf', 'youssouf', 'adam'];

const question = z.object({
  id: z.string().regex(idRe), question: z.string().min(1).max(400), choix: z.array(z.string().min(1).max(300)).min(2).max(4),
  bonne_reponse_index: z.number().int().min(0).max(3), explication: z.string().max(600).optional(),
}).passthrough().refine((q) => q.bonne_reponse_index < q.choix.length, 'bonne_reponse_index hors des choix');
const side = z.object({
  titre: z.string().min(1).max(160).optional(), sous_titre: z.string().max(300).optional(), duree_indicative: z.string().max(400).optional(),
  ouverture_jeddi: z.string().max(2000).optional(), recit_source_paraphrase: z.string().max(4000).optional(), cloture_jeddi: z.string().max(2000).optional(),
  contexte_geographique: z.string().max(1000).optional(),
  interactions: z.array(z.record(z.string(), z.any())).max(20).optional(), questions: z.array(question).max(20).optional(),
}).passthrough();
const step = z.object({
  id: z.string().regex(idRe), version: z.string().max(20).optional(), ordre: z.number().int().min(1).max(99).optional(),
  tranches_age: z.array(z.enum(TQ_BANDS)).min(1).max(4),
  fr: side.refine((x) => !!x.titre, 'titre manquant'), en: side.optional(), ar: side.optional(),
  nature: z.string().max(300).optional(), source: z.record(z.string(), z.any()).optional(),
  citations_canoniques: z.array(z.record(z.string(), z.any())).max(30).optional(),
}).passthrough();
export const voyageImport = z.object({ elements: z.array(step).min(1).max(40) }).or(step.transform((x) => ({ elements: [x] })));

const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** ChatGPT a écrit « adaptions_par_age » dans le lot 0 : on accepte les deux orthographes et on range sous « adaptations_par_age ». */
export function normalizeSide(o) {
  const r = clean(o);
  if (r.adaptions_par_age && !r.adaptations_par_age) r.adaptations_par_age = r.adaptions_par_age;
  delete r.adaptions_par_age;
  return r;
}
/** Histoire et numéro d'étape d'après l'identifiant (mk-voyage-yusuf-etape-01 → yusuf, 1). */
export function storyOf(key, ordre) {
  const m = /^mk-voyage-([a-z0-9]+)(?:-etape-(\d+))?$/.exec(key);
  return { story: m ? m[1] : key, position: ordre ?? (m && m[2] ? Number(m[2]) : 1) };
}

export async function importVoyage(elements) {
  const out = { created: 0, updated: 0, unchanged: 0, items: [] };
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const x of elements) {
      const { story, position } = storyOf(x.id, x.ordre);
      const texts = { fr: normalizeSide(x.fr), en: normalizeSide(x.en), ar: normalizeSide(x.ar) };
      const row = { bands: [...new Set(x.tranches_age)].sort(), citations: clean(x.citations_canoniques ?? []), nature: x.nature ?? '', source: clean(x.source), version: x.version ?? '1.0.0' };
      const e = (await c.query('SELECT * FROM kid_voyage_steps WHERE key = $1 FOR UPDATE', [x.id])).rows[0];
      let state = 'unchanged';
      if (!e) {
        await c.query('INSERT INTO kid_voyage_steps(key, story, version, position, bands, texts, citations, nature, source) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [x.id, story, row.version, position, row.bands, texts, JSON.stringify(row.citations), row.nature, row.source]);
        state = 'created';
      } else if (e.story !== story || e.position !== position || e.version !== row.version || e.bands.join() !== row.bands.join() || !same(e.texts, texts) || !same(e.citations, row.citations) || e.nature !== row.nature || !same(e.source, row.source)) {
        await c.query('UPDATE kid_voyage_steps SET story=$2, version=$3, position=$4, bands=$5, texts=$6, citations=$7, nature=$8, source=$9, updated_at=now() WHERE id=$1',
          [e.id, story, row.version, position, row.bands, texts, JSON.stringify(row.citations), row.nature, row.source]);
        state = 'updated';
      }
      out[state]++; out.items.push({ key: x.id, state, story, step: position });
    }
    await c.query('COMMIT');
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
  return out;
}

async function langOf(id, wanted, db = pool) {
  const order = [wanted, 'fr', 'en', 'ar'].filter((l, i, a) => TQ_LANGS.includes(l) && a.indexOf(l) === i);
  const { rows } = await db.query(
    `SELECT l FROM unnest($2::text[]) WITH ORDINALITY AS u(l, n) WHERE kid_ok('voyage', $1::uuid, l) AND l = ANY(kid_voyage_langs($1::uuid)) ORDER BY n LIMIT 1`, [id, order]);
  return rows[0]?.l ?? null;
}
const storyRank = (s) => { const i = STORY_ORDER.indexOf(s); return i < 0 ? STORY_ORDER.length : i; };
const storyTitle = (titre) => String(titre || '').split(/\s[—–-]\s/)[0];
const stepTitle = (titre) => { const p = String(titre || '').split(/\s[—–-]\s/); return p.length > 1 ? p.slice(1).join(' — ') : p[0]; };

/** Les étapes validées de SA tranche d'âge, groupées par histoire (Youssouf puis Adam). */
export async function voyageForKid(profile, wanted) {
  const { rows } = await pool.query(
    `SELECT s.id, s.story, s.position, s.texts,
            (SELECT max(a.total) FROM kid_voyage_arrivals a WHERE a.profile_id = $1 AND a.step_id = s.id) IS NOT NULL AS done
       FROM kid_voyage_steps s WHERE $2 = ANY(s.bands) ORDER BY s.story, s.position`, [profile.id, profile.band]);
  const stories = new Map();
  for (const s of rows) {
    const lang = await langOf(s.id, wanted); if (!lang) continue;
    const t = s.texts[lang];
    if (!stories.has(s.story)) stories.set(s.story, { story: s.story, title: storyTitle(t.titre), steps: [] });
    stories.get(s.story).steps.push({ id: s.id, n: s.position, lang, fallback: lang !== wanted, title: stepTitle(t.titre), subtitle: t.sous_titre || '', done: s.done });
  }
  return [...stories.values()].sort((a, b) => storyRank(a.story) - storyRank(b.story) || a.story.localeCompare(b.story));
}

/** Une étape à lire : tout le texte utile à SA tranche d'âge ; les bonnes réponses restent sur le serveur. */
export async function stepForKid(profile, id, wanted) {
  const s = (await pool.query('SELECT id, story, position, bands, texts, citations FROM kid_voyage_steps WHERE id = $1', [id])).rows[0];
  if (!s || !s.bands.includes(profile.band)) return null;
  const lang = await langOf(id, wanted); if (!lang) return null;
  const t = s.texts[lang]; const ad = t.adaptations_par_age?.[profile.band] || {};
  const cites = (s.citations || []).filter((c) => c && c.sourate && c.verset).map((c) => ({ surah: c.sourate, verse: c.verset, arabic: String(c.texte_arabe || ''), translation: String(c.traduction_fr_exacte || '') }));
  return {
    id: s.id, n: s.position, lang, fallback: lang !== wanted, story: storyTitle(t.titre), title: stepTitle(t.titre), subtitle: t.sous_titre || '', duration: t.duree_indicative || '',
    opening: t.ouverture_jeddi, account: t.recit_source_paraphrase, reading: ad.lecture || '', talk: ad.questions || [], activity: ad.activite || '',
    tasks: (t.interactions || []).map((i) => i.consigne).filter(Boolean), geography: t.contexte_geographique || '', closing: t.cloture_jeddi, citations: cites,
    questions: t.questions.map((q) => ({ id: q.id, question: q.question, choices: q.choix.map((text, i) => ({ i, text })) })),
  };
}

export async function answerStep(profile, id, wanted, questionId, i) {
  const s = await stepForKid(profile, id, wanted); if (!s) return null;
  const q = (await pool.query('SELECT texts FROM kid_voyage_steps WHERE id = $1', [id])).rows[0].texts[s.lang].questions.find((x) => x.id === questionId);
  if (!q) return null;
  return { correct: i === q.bonne_reponse_index, correctIndex: q.bonne_reponse_index, explanation: q.explication || '' };
}

/** « Arrivée à l'étape » : toutes les questions ont une réponse ; la note est recalculée ici ; 3 points au Jardin, une seule fois par étape. */
export async function arriveStep(profile, id, wanted, answers) {
  const s = await stepForKid(profile, id, wanted); if (!s) return null;
  const qs = (await pool.query('SELECT texts FROM kid_voyage_steps WHERE id = $1', [id])).rows[0].texts[s.lang].questions;
  const by = new Map(answers.map((a) => [a.questionId, a.i]));
  if (by.size !== answers.length || by.size !== qs.length || qs.some((q) => !by.has(q.id))) return { error: 'incomplete' };
  const score = qs.filter((q) => by.get(q.id) === q.bonne_reponse_index).length;
  await pool.query('INSERT INTO kid_voyage_arrivals(profile_id, step_id, lang, score, total) VALUES ($1,$2,$3,$4,$5)', [profile.id, id, s.lang, score, qs.length]);
  return { score, total: qs.length, lang: s.lang };
}
