// Mejliss Kids, étape 3 : quiz des enfants en FR / EN / AR (migration 143).
// Questions d'un quiz dans la langue L : questions d'origine écrites en L + traductions validées dans le Studio (quiz_translations).
// La bonne réponse et l'ordre des réponses sont ceux de la question d'origine (une traduction garde le même nombre de réponses).
import { pool } from './db.js';

// T et L sont des expressions SQL (paramètres « $1 » ou colonnes), jamais des valeurs venues de l'extérieur.
export const QUIZ_LANGS = ['fr', 'en', 'ar'];
export const kidQuizSql = (T, L) => `SELECT q.id, CASE WHEN quiz_lang(q.lang) = ${L} THEN q.question ELSE tr.question END AS question,
       CASE WHEN quiz_lang(q.lang) = ${L} THEN q.options ELSE tr.options END AS options, q.correct_index,
       CASE WHEN quiz_lang(q.lang) = ${L} THEN q.explanation ELSE tr.explanation END AS explanation, q.evidence_ms
  FROM quiz_questions q LEFT JOIN quiz_translations tr ON tr.question_id = q.id AND tr.lang = ${L} AND tr.status = 'approved'
       AND jsonb_array_length(tr.options) = jsonb_array_length(q.options)
 WHERE q.talk_id = ${T} AND q.status = 'approved' AND (quiz_lang(q.lang) = ${L} OR tr.id IS NOT NULL)`;

/** Langue du quiz montrée à l'enfant : la sienne si elle est validée et assez fournie, sinon la langue validée la plus fournie. */
export async function kidQuizLang(talkId, wanted, minQ, db = pool) {
  const { rows } = await db.query(
    `SELECT r.lang, (SELECT count(*)::int FROM (${kidQuizSql('$1', 'r.lang')}) x) AS n
       FROM kid_reviews r WHERE r.kind = 'quiz' AND r.item_id = $1 AND r.status <> 'pending'`, [talkId]);
  const ok = rows.filter((r) => r.n >= minQ);
  if (!ok.length) return null;
  const mine = ok.find((r) => r.lang === wanted);
  if (mine) return mine.lang;
  return ok.sort((a, b) => b.n - a.n || QUIZ_LANGS.indexOf(a.lang) - QUIZ_LANGS.indexOf(b.lang))[0].lang;
}
