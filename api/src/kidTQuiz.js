// Mejliss Kids, étape 7 : quiz thématiques (hors vidéo). Import des fichiers « lot » de ChatGPT, lecture et correction côté serveur.
// Rien n'est montré à un enfant sans validation (kid_ok('tquiz', quiz, langue)) ; la bonne réponse ne quitte le serveur qu'après la réponse.
import { z } from 'zod';
import { pool } from './db.js';

export const TQ_LANGS = ['fr', 'en', 'ar'];
export const TQ_BANDS = ['3-5', '6-8', '9-12', '13-15'];
const MAX_Q = 40;

const qText = z.object({
  question: z.string().max(600).optional(),
  choix: z.array(z.string().max(300)).max(4).optional(),
  bonne_reponse_index: z.number().int().min(0).max(3).optional(),
  explication: z.string().max(1200).optional(),
}).passthrough();
const qItem = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{2,80}$/),
  version: z.string().max(20).optional(),
  ordre: z.number().int().optional(),
  fr: qText, en: qText.optional(), ar: qText.optional(),
  nature: z.string().max(120).optional(),
  source: z.record(z.string(), z.any()).optional(),
}).passthrough();
const quizItem = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{2,80}$/),
  version: z.string().max(20).optional(),
  ordre: z.number().int().optional(),
  tranches_age: z.array(z.enum(TQ_BANDS)).min(1).max(4),
  fr: z.object({ titre: z.string().min(1).max(120), consigne: z.string().max(400).optional(), accompagnement_adulte: z.string().max(400).optional(), questions: z.array(qItem).min(1).max(MAX_Q) }).passthrough(),
  en: z.record(z.string(), z.any()).optional(), ar: z.record(z.string(), z.any()).optional(),
  nature: z.string().max(200).optional(),
  source: z.record(z.string(), z.any()).optional(),
}).passthrough();
export const importBody = z.object({ elements: z.array(quizItem).min(1).max(100) }).or(quizItem.transform((q) => ({ elements: [q] })));

const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
// PostgreSQL range les clés d'un jsonb dans son propre ordre : on compare donc de façon canonique.
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
// Images liées (livraison ChatGPT) : couverture du quiz et images de réponses pour les 3-5 ans. On ne garde que des chemins sûrs, relatifs à /kids/img/.
const COVER_RE = /(?:^|\/)(enfantin|realiste)\/(quiz-theme-[a-z0-9_-]+\.webp)$/;
const ANSWER_RE = /(?:^|\/)quiz-reponses-3-5\/(\d\d-[a-z0-9_]+\.webp)$/;
export const coverOf = (l) => { for (const p of Array.isArray(l) ? l : []) { const m = typeof p === 'string' && COVER_RE.exec(p); if (m) return `${m[1]}/${m[2]}`; } return null; };
export const answersOf = (l) => (Array.isArray(l) ? l : []).map((p) => (typeof p === 'string' ? ANSWER_RE.exec(p) : null)).filter(Boolean).map((m) => `quiz-3-5/${m[1]}`);
const quizTexts = (q) => {
  const { questions, ...fr } = q.fr;
  const side = (x) => { if (!x) return {}; const { questions: _q, ...r } = x; return r; };
  const cover = coverOf(q.images_liees);
  return { fr, en: side(q.en), ar: side(q.ar), ...(cover ? { _img: { cover } } : {}) };
};

/** Importe (ou met à jour) des quiz. Un quiz inchangé n'est pas touché : sa validation reste. */
export async function importQuizzes(elements) {
  const out = { created: 0, updated: 0, unchanged: 0, removedQuestions: 0, quizzes: [] };
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const q of elements) {
      const texts = clean(quizTexts(q));
      const ex = (await c.query('SELECT id, band, bands, position, texts, nature, source, version FROM kid_tquizzes WHERE key = $1 FOR UPDATE', [q.id])).rows[0];
      let id, state = 'unchanged';
      const row = { band: q.tranches_age[0], bands: [...new Set(q.tranches_age)], position: q.ordre ?? 0, texts, nature: q.nature ?? '', source: clean(q.source), version: q.version ?? '1.0.0' };
      if (!ex) {
        id = (await c.query('INSERT INTO kid_tquizzes(key, version, band, bands, position, texts, nature, source) VALUES ($1,$2,$3,$8,$4,$5,$6,$7) RETURNING id',
          [q.id, row.version, row.band, row.position, texts, row.nature, row.source, row.bands])).rows[0].id;
        state = 'created';
      } else {
        id = ex.id;
        if (ex.band !== row.band || !same(ex.bands, row.bands) || ex.position !== row.position || !same(ex.texts, row.texts) || ex.nature !== row.nature || !same(ex.source, row.source) || ex.version !== row.version) {
          await c.query('UPDATE kid_tquizzes SET version=$2, band=$3, position=$4, texts=$5, nature=$6, source=$7, bands=$8, updated_at=now() WHERE id=$1', [id, row.version, row.band, row.position, row.texts, row.nature, row.source, row.bands]);
          state = 'updated';
        }
      }
      const keep = [];
      for (const [i, x] of q.fr.questions.entries()) {
        const ans = answersOf(x.images_liees);
        const qt = clean({ fr: x.fr, en: x.en ?? {}, ar: x.ar ?? {}, ...(ans.length ? { _img: ans } : {}) });
        const qr = { position: x.ordre ?? i + 1, texts: qt, nature: x.nature ?? '', source: clean(x.source), version: x.version ?? '1.0.0' };
        keep.push(x.id);
        const e = (await c.query('SELECT id, quiz_id, position, texts, nature, source, version FROM kid_tquestions WHERE key = $1 FOR UPDATE', [x.id])).rows[0];
        if (!e) {
          await c.query('INSERT INTO kid_tquestions(quiz_id, key, version, position, texts, nature, source) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, x.id, qr.version, qr.position, qt, qr.nature, qr.source]);
          if (state === 'unchanged') state = 'updated';
        } else if (e.quiz_id !== id || e.position !== qr.position || !same(e.texts, qt) || e.nature !== qr.nature || !same(e.source, qr.source) || e.version !== qr.version) {
          await c.query('UPDATE kid_tquestions SET quiz_id=$2, version=$3, position=$4, texts=$5, nature=$6, source=$7, updated_at=now() WHERE id=$1', [e.id, id, qr.version, qr.position, qt, qr.nature, qr.source]);
          if (state === 'unchanged') state = 'updated';
        }
      }
      const gone = await c.query('DELETE FROM kid_tquestions WHERE quiz_id = $1 AND NOT (key = ANY($2::text[]))', [id, keep]);
      if (gone.rowCount) { out.removedQuestions += gone.rowCount; if (state === 'unchanged') state = 'updated'; }
      out[state === 'created' ? 'created' : state === 'updated' ? 'updated' : 'unchanged']++;
      out.quizzes.push({ key: q.id, state, questions: keep.length });
    }
    await c.query('COMMIT');
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
  return out;
}

/** Langue servie : celle demandée si validée, sinon une autre langue validée (fr, en, ar). null si aucune. */
export async function tqLang(quizId, wanted, db = pool) {
  const order = [wanted, 'fr', 'en', 'ar'].filter((l, i, a) => TQ_LANGS.includes(l) && a.indexOf(l) === i);
  const { rows } = await db.query(
    `SELECT l FROM unnest($2::text[]) WITH ORDINALITY AS u(l, n) WHERE kid_ok('tquiz', $1, l) AND l = ANY(kid_tq_langs($1)) ORDER BY n LIMIT 1`, [quizId, order]);
  return rows[0]?.l ?? null;
}

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

/** Liste pour un enfant : quiz de sa tranche, validés, avec la langue servie et son meilleur score. */
export async function listForKid(profile, wanted) {
  const { rows } = await pool.query(
    `SELECT z.id, z.position, z.texts, (SELECT count(*)::int FROM kid_tquestions q WHERE q.quiz_id = z.id) AS count,
            (SELECT max(a.score::float / a.total) FROM kid_tq_attempts a WHERE a.profile_id = $1 AND a.quiz_id = z.id) AS best
       FROM kid_tquizzes z WHERE $2 = ANY(z.bands) ORDER BY z.position, z.created_at`, [profile.id, profile.band]);
  const out = [];
  for (const z of rows) {
    const lang = await tqLang(z.id, wanted);
    if (!lang) continue;
    const t = z.texts[lang] || {};
    out.push({ id: z.id, lang, fallback: lang !== wanted, title: t.titre, intro: t.consigne || '', adultHelp: t.accompagnement_adulte || '', count: z.count, done: z.best != null, perfect: z.best === 1, cover: z.texts._img?.cover ?? null });
  }
  return out;
}

async function quizFor(profile, id, wanted) {
  const z = (await pool.query('SELECT id, bands, texts FROM kid_tquizzes WHERE id = $1', [id])).rows[0];
  if (!z || !z.bands.includes(profile.band)) return null;
  const lang = await tqLang(id, wanted);
  if (!lang) return null;
  const qs = (await pool.query('SELECT id, texts FROM kid_tquestions WHERE quiz_id = $1 ORDER BY position, created_at', [id])).rows;
  return { z, lang, qs };
}

/** Questions d'un quiz pour un enfant : choix mélangés (chacun garde son numéro d'origine), jamais la bonne réponse. */
export async function playForKid(profile, id, wanted) {
  const r = await quizFor(profile, id, wanted);
  if (!r) return null;
  const t = r.z.texts[r.lang] || {};
  return {
    id, lang: r.lang, fallback: r.lang !== wanted, title: t.titre, intro: t.consigne || '', adultHelp: t.accompagnement_adulte || '',
    questions: r.qs.map((q) => ({ id: q.id, question: q.texts[r.lang].question, options: shuffle(q.texts[r.lang].choix.map((text, i) => ({ i, text, ...(Array.isArray(q.texts._img) && q.texts._img.length === q.texts[r.lang].choix.length ? { image: q.texts._img[i] } : {}) }))) })),
  };
}

/** Correction d'une réponse. */
export async function answerForKid(profile, id, wanted, questionId, i) {
  const r = await quizFor(profile, id, wanted);
  const q = r?.qs.find((x) => x.id === questionId);
  if (!q) return null;
  const t = q.texts[r.lang];
  return { correct: i === t.bonne_reponse_index, correctIndex: t.bonne_reponse_index, explanation: t.explication || '' };
}

/** Fin du quiz : toutes les questions doivent avoir une réponse ; la note est recalculée ici. */
export async function finishForKid(profile, id, wanted, answers) {
  const r = await quizFor(profile, id, wanted);
  if (!r) return null;
  const by = new Map(answers.map((a) => [a.questionId, a.i]));
  if (by.size !== answers.length || r.qs.some((q) => !by.has(q.id)) || by.size !== r.qs.length) return { error: 'incomplete' };
  const score = r.qs.filter((q) => by.get(q.id) === q.texts[r.lang].bonne_reponse_index).length;
  await pool.query('INSERT INTO kid_tq_attempts(profile_id, quiz_id, lang, score, total) VALUES ($1,$2,$3,$4,$5)', [profile.id, id, r.lang, score, r.qs.length]);
  return { score, total: r.qs.length, lang: r.lang };
}
