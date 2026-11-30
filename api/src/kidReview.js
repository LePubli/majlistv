// Mejliss Kids : verrou de validation des contenus (migration 141 et migrations « kid_review » des modules).
// La visibilité est décidée en base par la fonction kid_ok() ; ce fichier sert l'écran de validation de l'administrateur
// et le filtrage de la fiche vidéo vue par un enfant.
import { createHash } from 'node:crypto';
import { pool } from './db.js';
import { visibleSql } from './visibility.js';

export const KINDS = ['talk', 'quiz', 'subs', 'story', 'short', 'series'];

/** Fiche vidéo d'un enfant : on retire le quiz et les langues de sous-titres qui ne sont pas validés. */
export async function kidTalkFilter(talk, id, db = pool) {
  const { rows } = await db.query(
    "SELECT kind, lang FROM kid_reviews WHERE item_id = $1 AND kind IN ('quiz', 'subs') AND status <> 'pending'", [id]);
  if (!rows.some((r) => r.kind === 'quiz')) talk.quiz = { available: false, count: 0 };
  if (talk.tracks) {
    const ok = new Set(rows.filter((r) => r.kind === 'subs').map((r) => r.lang));
    talk.tracks = talk.tracks.filter((l) => ok.has(l));
    talk.translating = false;
  }
}

// ------------------------------------------------------------------ Liste des contenus destinés aux enfants
const KID_TALKS = "talks t WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready'";
// Chaque branche renvoie : kind, item_id, lang, title, online (publié, donc montré aux enfants une fois validé).
const CANDIDATES = `
  SELECT 'talk' AS kind, t.id AS item_id, '' AS lang, t.title, ${visibleSql('t')} AS online FROM ${KID_TALKS}
  UNION ALL
  SELECT 'quiz', t.id, '', t.title, ${visibleSql('t')} FROM ${KID_TALKS}
     AND EXISTS (SELECT 1 FROM quiz_questions q WHERE q.talk_id = t.id AND q.status = 'approved')
  UNION ALL
  SELECT 'subs', t.id, l.lang, t.title, ${visibleSql('t')}
    FROM talks t JOIN LATERAL (SELECT DISTINCT s.lang FROM transcript_segments s WHERE s.talk_id = t.id) l ON true
   WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready'
  UNION ALL
  SELECT 'story', i.id, '', i.title, i.status = 'published' FROM audyn_items i
   WHERE i.audience IN ('kids', 'both') AND EXISTS (SELECT 1 FROM audyn_chapters c WHERE c.item_id = i.id)
  UNION ALL
  SELECT 'short', s.id, '', COALESCE(NULLIF(s.title, ''), t.title, ''), s.status = 'published'
    FROM public_shorts s LEFT JOIN talks t ON t.id = s.talk_id
   WHERE (s.play = 'youtube' OR s.copy_status IS NULL OR s.copy_status = 'done')
     AND ((s.talk_id IS NULL AND s.catalogue = 'kids') OR cardinality(t.kids_bands) > 0)
  UNION ALL
  SELECT 'series', s.id, '', s.title, s.published FROM series s
   WHERE s.audience <> 'adult'
      OR EXISTS (SELECT 1 FROM series_episodes e JOIN talks t ON t.id = e.talk_id WHERE e.series_id = s.id AND cardinality(t.kids_bands) > 0)`;

const JOINED = `SELECT c.kind, c.item_id AS id, c.lang, c.title, c.online,
    COALESCE(r.status, 'pending') AS state, COALESCE(r.reason, 'new') AS reason,
    r.changed_at AS "changedAt", r.reviewed_at AS "reviewedAt"
  FROM (${CANDIDATES}) c LEFT JOIN kid_reviews r ON r.kind = c.kind AND r.item_id = c.item_id AND r.lang = c.lang`;

export async function reviewCounts(db = pool) {
  const { rows } = await db.query(`SELECT state, count(*)::int AS n FROM (${JOINED}) x GROUP BY state`);
  const n = (s) => rows.find((r) => r.state === s)?.n || 0;
  return { pending: n('pending'), legacy: n('legacy'), approved: n('approved') };
}

export async function reviewList({ state, kind = null, page = 1, pageSize = 50 }, db = pool) {
  const where = 'x.state = $1 AND ($2::text IS NULL OR x.kind = $2)';
  const total = (await db.query(`SELECT count(*)::int AS n FROM (${JOINED}) x WHERE ${where}`, [state, kind])).rows[0].n;
  const { rows } = await db.query(
    `SELECT * FROM (${JOINED}) x WHERE ${where}
      ORDER BY x.online DESC, x."changedAt" DESC NULLS FIRST, lower(x.title), x.id, x.kind, x.lang LIMIT $3 OFFSET $4`,
    [state, kind, pageSize, (page - 1) * pageSize]);
  return { items: rows, total, page, pageSize };
}

export async function reviewState(kind, id, lang, db = pool) {
  return (await db.query(`SELECT * FROM (${JOINED}) x WHERE x.kind = $1 AND x.id = $2 AND x.lang = $3`, [kind, id, lang])).rows[0] || null;
}

// ------------------------------------------------------------------ Contenu exact soumis à la validation
const one = async (db, sql, args) => (await db.query(sql, args)).rows[0] || null;
const many = async (db, sql, args) => (await db.query(sql, args)).rows;

const LOADERS = {
  talk: (db, id) => one(db, `SELECT title, speaker, description, language, source, video_ref, external_file, media_prefix, poster_key, external_thumb,
      ARRAY(SELECT unnest(kids_bands) ORDER BY 1) AS bands FROM talks WHERE id = $1`, [id]),
  quiz: async (db, id) => {
    const questions = await many(db, `SELECT lang, question, options, correct_index, explanation FROM quiz_questions
        WHERE talk_id = $1 AND status = 'approved' ORDER BY lang, evidence_ms NULLS LAST, id`, [id]);
    return questions.length ? { questions } : null;
  },
  subs: async (db, id, lang) => {
    const lines = (await many(db, 'SELECT text FROM transcript_segments WHERE talk_id = $1 AND lang = $2 ORDER BY idx', [id, lang])).map((r) => r.text);
    return lines.length ? { lines } : null;
  },
  story: async (db, id) => {
    const item = await one(db, 'SELECT title, narrator, author, description, language, cover_key, audience FROM audyn_items WHERE id = $1', [id]);
    if (!item) return null;
    return { ...item, chapters: await many(db, 'SELECT title, audio_key, position FROM audyn_chapters WHERE item_id = $1 ORDER BY position, id', [id]) };
  },
  short: (db, id) => one(db, `SELECT talk_id, title, description, author, play, video_key, video_ref, poster_key, thumb_url, catalogue,
      ARRAY(SELECT unnest(kids_bands) ORDER BY 1) AS bands FROM public_shorts WHERE id = $1`, [id]),
  series: async (db, id) => {
    const s = await one(db, `SELECT title, description, speaker, poster_key, cover_key, audience, ARRAY(SELECT unnest(kids_bands) ORDER BY 1) AS bands FROM series WHERE id = $1`, [id]);
    if (!s) return null;
    return { ...s, seasons: (await many(db, 'SELECT title FROM seasons WHERE series_id = $1 ORDER BY position, id', [id])).map((r) => r.title) };
  },
};

export const loadContent = (kind, id, lang = '', db = pool) => LOADERS[kind](db, id, lang);
/** Empreinte du contenu relu : la validation est refusée si le contenu a changé entre l'affichage et le clic. */
export const fingerprint = (content) => createHash('sha256').update(JSON.stringify(content)).digest('hex');

/**
 * Valide un contenu tel qu'il a été affiché. Renvoie 'ok', 'changed' (à relire) ou 'missing'.
 * La ligne est créée AVANT la transaction : une modification simultanée la trouve, attend le verrou puis la repasse en attente.
 */
export async function approve({ kind, id, lang = '', seen, userId }) {
  if (!(await reviewState(kind, id, lang))) return 'missing';
  await pool.query('INSERT INTO kid_reviews(kind, item_id, lang) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [kind, id, lang]);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT 1 FROM kid_reviews WHERE kind = $1 AND item_id = $2 AND lang = $3 FOR UPDATE', [kind, id, lang]);
    const content = await loadContent(kind, id, lang, c);
    if (!content || fingerprint(content) !== seen) { await c.query('ROLLBACK'); return content ? 'changed' : 'missing'; }
    await c.query(`UPDATE kid_reviews SET status = 'approved', reviewed_at = now(), reviewed_by = $4 WHERE kind = $1 AND item_id = $2 AND lang = $3`, [kind, id, lang, userId]);
    await c.query('COMMIT');
    return 'ok';
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
}

/** Masque un contenu aux enfants (y compris un contenu « déjà en ligne » ou validé). */
export async function withdraw({ kind, id, lang = '' }) {
  if (!(await reviewState(kind, id, lang))) return 'missing';
  await pool.query(
    `INSERT INTO kid_reviews(kind, item_id, lang, status, reason) VALUES ($1, $2, $3, 'pending', 'withdrawn')
     ON CONFLICT (kind, item_id, lang) DO UPDATE SET status = 'pending', reason = 'withdrawn', changed_at = now()`, [kind, id, lang]);
  return 'ok';
}
