// Mejliss Kids : verrou de validation des contenus (migration 141 et migrations « kid_review » des modules).
// La visibilité est décidée en base par la fonction kid_ok() ; ce fichier sert l'écran de validation de l'administrateur
// et le filtrage de la fiche vidéo vue par un enfant.
import { createHash } from 'node:crypto';
import { pool } from './db.js';
import { visibleSql } from './visibility.js';
import { kidQuizSql } from './kidQuizSql.js';

export const KINDS = ['talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge', 'game', 'voyage', 'adventure'];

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

/** Jeton enfant : null si la vidéo n'est plus validée, sinon les langues de sous-titres validées. */
export async function kidLangs(id, db = pool) {
  const { rows } = await db.query(
    `SELECT kid_ok('talk', $1) AS ok, ARRAY(SELECT lang FROM kid_reviews WHERE kind = 'subs' AND item_id = $1 AND status <> 'pending' ORDER BY lang) AS langs`, [id]);
  return rows[0].ok ? rows[0].langs : null;
}

// ------------------------------------------------------------------ Liste des contenus destinés aux enfants
const KID_TALKS = "talks t WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready'";
// Chaque branche renvoie : kind, item_id, lang, title, online (publié, donc montré aux enfants une fois validé).
const CANDIDATES = `
  SELECT 'talk' AS kind, t.id AS item_id, '' AS lang, t.title, ${visibleSql('t')} AS online FROM ${KID_TALKS}
  UNION ALL
  SELECT 'quiz', t.id, l.lang, t.title, ${visibleSql('t')}
    FROM talks t JOIN LATERAL (SELECT quiz_lang(q.lang) AS lang FROM quiz_questions q WHERE q.talk_id = t.id AND q.status = 'approved'
                               UNION SELECT tr.lang FROM quiz_translations tr JOIN quiz_questions q ON q.id = tr.question_id AND q.status = 'approved'
                                      WHERE tr.talk_id = t.id AND tr.status = 'approved') l ON l.lang <> ''
   WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready'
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
      OR EXISTS (SELECT 1 FROM series_episodes e JOIN talks t ON t.id = e.talk_id WHERE e.series_id = s.id AND cardinality(t.kids_bands) > 0)
  UNION ALL
  SELECT 'collection', o.id, '', o.title, o.published AND o.on_home FROM collections o WHERE o.catalogue = 'kids' AND o.series_id IS NULL
  UNION ALL
  SELECT 'universe', kid_cat_uuid(g.id), '', g.name, k.is_active FROM category_names g JOIN categories k ON k.id = g.id
   WHERE k.catalogue_type = 'kids'
  UNION ALL
  SELECT 'tquiz', z.id, l.lang, COALESCE(NULLIF(z.texts -> 'fr' ->> 'titre', ''), z.key), true
    FROM kid_tquizzes z CROSS JOIN LATERAL unnest(kid_tq_langs(z.id)) l(lang)
  UNION ALL
  SELECT 'challenge', c.id, l.lang, COALESCE(NULLIF(c.texts -> 'fr' ->> 'titre', ''), c.key), true
    FROM kid_challenges c CROSS JOIN LATERAL unnest(kid_ch_langs(c.id)) l(lang)
  UNION ALL
  SELECT 'game', g.id, l.lang, COALESCE(NULLIF(g.texts -> 'fr' ->> 'titre', ''), g.key), true
    FROM kid_games g CROSS JOIN LATERAL unnest(kid_game_langs(g.id)) l(lang)
  UNION ALL
  SELECT 'voyage', v.id, l.lang, COALESCE(NULLIF(v.texts -> 'fr' ->> 'titre', ''), v.key), true
    FROM kid_voyage_steps v CROSS JOIN LATERAL unnest(kid_voyage_langs(v.id)) l(lang)
  UNION ALL
  SELECT 'adventure', a.id, '', 'La grande aventure ' || a.version, (a.url <> '') FROM kid_adventure_config a WHERE a.url <> ''`;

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

/**
 * Studio : les contenus DE cette personne qui attendent la validation Kids (cachés aux enfants pour l'instant).
 * « À elle » : ses vidéos (et celles de ses chaînes, avec leur quiz et leurs sous-titres), ses séries, histoires, shorts et
 * collections. Les univers sont tenus par l'administrateur seul : ils n'apparaissent pas ici.
 */
export async function waitingFor({ userId, speakers, id = null }, db = pool) {
  const { rows } = await db.query(
    `SELECT x.kind, x.id, x.lang, x.title, x.reason, x.online FROM (${JOINED}) x
      WHERE x.state = 'pending' AND ($3::uuid IS NULL OR x.id = $3) AND (
        (x.kind IN ('talk', 'quiz', 'subs') AND EXISTS (SELECT 1 FROM talks t WHERE t.id = x.id AND (t.organizer_id = $1 OR lower(trim(t.speaker)) = ANY($2::text[]))))
        OR (x.kind = 'series' AND EXISTS (SELECT 1 FROM series s WHERE s.id = x.id AND s.owner_id = $1))
        OR (x.kind = 'story' AND EXISTS (SELECT 1 FROM audyn_items a WHERE a.id = x.id AND a.created_by = $1))
        OR (x.kind = 'short' AND EXISTS (SELECT 1 FROM public_shorts p WHERE p.id = x.id AND p.created_by = $1))
        OR (x.kind = 'collection' AND EXISTS (SELECT 1 FROM collections o WHERE o.id = x.id AND o.created_by = $1)))
      ORDER BY x.online DESC, x."changedAt" DESC NULLS FIRST, lower(x.title), x.id, x.kind, x.lang`,
    [userId, speakers, id]);
  return { total: rows.length, items: rows.slice(0, 30) };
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
  // Quiz d'UNE langue, tel que l'enfant le verra (questions d'origine dans cette langue + traductions validées).
  quiz: async (db, id, lang) => {
    const questions = await many(db, `SELECT x.question, x.options, x.correct_index, x.explanation FROM (${kidQuizSql('$1', '$2')}) x
        ORDER BY x.evidence_ms NULLS LAST, x.id`, [id, lang]);
    return questions.length ? { lang, questions } : null;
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
  collection: (db, id) => one(db, 'SELECT title, description FROM collections WHERE id = $1', [id]),
  universe: (db, id) => one(db, `SELECT c.name, c.translations -> 'en' ->> 'name' AS name_en, c.translations -> 'ar' ->> 'name' AS name_ar, c.icon, c.image,
      p.name AS parent FROM categories c LEFT JOIN categories p ON p.id = c.parent_id WHERE kid_cat_uuid(c.id) = $1`, [id]),
  // Quiz thématique, dans UNE langue, avec ce que l'enfant verra ET ce que l'administrateur doit contrôler (source, bonne réponse).
  tquiz: async (db, id, lang) => {
    const z = await one(db, 'SELECT key, band, bands, texts, nature, source FROM kid_tquizzes WHERE id = $1', [id]);
    if (!z || !/^(fr|en|ar)$/.test(lang) || !(await one(db, 'SELECT 1 AS x WHERE $2::text = ANY(kid_tq_langs($1::uuid))', [id, lang]))) return null;
    const qs = await many(db, 'SELECT key, texts, nature, source FROM kid_tquestions WHERE quiz_id = $1 ORDER BY position, created_at', [id]);
    const t = z.texts[lang] || {};
    return { lang, key: z.key, band: z.bands.join(', '), title: t.titre, intro: t.consigne || '', adultHelp: t.accompagnement_adulte || '', nature: z.nature, source: z.source,
      questions: qs.map((q) => ({ key: q.key, question: q.texts[lang].question, choices: q.texts[lang].choix, correct: q.texts[lang].bonne_reponse_index,
        explanation: q.texts[lang].explication || '', nature: q.nature, source: q.source })) };
  },
  // Défi du mois, dans UNE langue : ce que l'enfant verra, plus la nature du contenu et la source à contrôler.
  challenge: async (db, id, lang) => {
    const c = await one(db, 'SELECT key, band, month, texts, nature, source FROM kid_challenges WHERE id = $1', [id]);
    if (!c || !/^(fr|en|ar)$/.test(lang) || !(await one(db, 'SELECT 1 AS x WHERE $2::text = ANY(kid_ch_langs($1::uuid))', [id, lang]))) return null;
    const t = c.texts[lang];
    return { lang, key: c.key, band: c.band, month: c.month, title: t.titre, instruction: t.consigne, steps: t.etapes, adultHelp: t.accompagnement || '', calendar: t.calendrier || '', nature: c.nature, source: c.source };
  },
  // Jeu en famille, dans UNE langue : règles et TOUTES les cartes (avec leurs réponses et leur source) pour que l'administrateur contrôle tout.
  game: async (db, id, lang) => {
    const g = await one(db, 'SELECT key, band, bands, texts, nature, source FROM kid_games WHERE id = $1', [id]);
    if (!g || !/^(fr|en|ar)$/.test(lang) || !(await one(db, 'SELECT 1 AS x WHERE $2::text = ANY(kid_game_langs($1::uuid))', [id, lang]))) return null;
    const t = g.texts[lang];
    const cards = await many(db, 'SELECT key, group_key, texts, nature, source FROM kid_game_cards WHERE game_id = $1 ORDER BY position, created_at', [id]);
    return { lang, key: g.key, band: g.bands.join(', '), title: t.titre, players: t.nombre_joueurs || '', duration: t.duree_indicative || '', materials: t.materiel || [], rules: t.regles_completes, nature: g.nature, source: g.source,
      cards: cards.map((c) => ({ key: c.key, group: c.group_key, fields: c.texts[lang], nature: c.nature, source: c.source })) };
  },
  // Étape du Grand Voyage, dans UNE langue : TOUT le contenu (récit, lectures de chaque âge, questions avec réponses, citations, sources).
  voyage: async (db, id, lang) => {
    const v = await one(db, 'SELECT key, story, position, bands, texts, citations, nature, source FROM kid_voyage_steps WHERE id = $1', [id]);
    if (!v || !/^(fr|en|ar)$/.test(lang) || !(await one(db, 'SELECT 1 AS x WHERE $2::text = ANY(kid_voyage_langs($1::uuid))', [id, lang]))) return null;
    const t = v.texts[lang];
    return { lang, key: v.key, story: v.story, step: v.position, bands: v.bands, title: t.titre, subtitle: t.sous_titre || '', duration: t.duree_indicative || '', opening: t.ouverture_jeddi, account: t.recit_source_paraphrase,
      byAge: v.bands.map((b) => ({ band: b, ...(t.adaptations_par_age?.[b] || {}) })), tasks: (t.interactions || []).map((i) => ({ task: i.consigne, mode: i.mode, source: i.source })),
      questions: t.questions.map((q) => ({ key: q.id, question: q.question, choices: q.choix, correct: q.bonne_reponse_index, explanation: q.explication || '', source: q.source })),
      closing: t.cloture_jeddi, geography: t.contexte_geographique || '', citations: v.citations, nature: v.nature, source: v.source };
  },
  // La grande aventure : le jeu est un dossier de fichiers (livrés par ChatGPT) ; l'administrateur valide l'adresse et la version après SES essais.
  adventure: (db, id) => one(db, 'SELECT url, version FROM kid_adventure_config WHERE id = $1 AND url <> \'\'', [id]),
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
    // Vidéo externe validée : sa durée sur la plateforme est relevée de nouveau au prochain contrôle (référence = ce qui a été vu).
    if (kind === 'talk') await c.query("UPDATE talks SET ext_duration_s = NULL, ext_checked_at = NULL WHERE id = $1 AND source <> 'upload'", [id]);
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

// ------------------------------------------------------------------ Actions en lot (Administration → Kids → Validation)
export const BATCH_MAX = 2000;
// Contenus importés par fichier : seuls ceux-là peuvent être supprimés en lot (les vidéos, séries… se gèrent dans le Studio).
export const DELETABLE = { tquiz: 'kid_tquizzes', challenge: 'kid_challenges', game: 'kid_games', voyage: 'kid_voyage_steps' };

/** Les lignes visées par un lot : une sélection explicite, ou tout ce que filtre l'écran (état + type), plafonné à BATCH_MAX. */
export async function batchTargets({ items = null, filter = null }, db = pool) {
  if (items) return items;
  const { rows } = await db.query(
    `SELECT x.kind, x.id, x.lang FROM (${JOINED}) x WHERE x.state = $1 AND ($2::text IS NULL OR x.kind = $2)
      ORDER BY x.kind, lower(x.title), x.id, x.lang LIMIT $3`, [filter.state, filter.kind ?? null, BATCH_MAX]);
  return rows;
}

/**
 * Valide en lot, chaque contenu tel qu'il est AU MOMENT de la validation (l'administrateur a choisi le lot).
 * Un contenu modifié entre-temps par quelqu'un d'autre n'est pas validé : il est compté « changed » et reste à relire.
 */
export async function approveBatch(targets, userId) {
  const out = { approved: 0, changed: 0, missing: 0 };
  for (const t of targets) {
    const content = await loadContent(t.kind, t.id, t.lang ?? '');
    if (!content) { out.missing += 1; continue; }
    const r = await approve({ kind: t.kind, id: t.id, lang: t.lang ?? '', seen: fingerprint(content), userId });
    if (r === 'ok') out.approved += 1; else if (r === 'changed') out.changed += 1; else out.missing += 1;
  }
  return out;
}

export async function withdrawBatch(targets) {
  const out = { hidden: 0, missing: 0 };
  for (const t of targets) { if ((await withdraw({ kind: t.kind, id: t.id, lang: t.lang ?? '' })) === 'ok') out.hidden += 1; else out.missing += 1; }
  return out;
}

/** Supprime des contenus importés (tous leurs langues) et leurs lignes de validation. Les progressions des enfants partent avec (ON DELETE CASCADE). */
export async function deleteBatch(targets, db = pool) {
  const ids = new Map();
  for (const t of targets) { if (DELETABLE[t.kind]) (ids.get(t.kind) ?? ids.set(t.kind, new Set()).get(t.kind)).add(t.id); }
  let deleted = 0;
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    for (const [kind, set] of ids) {
      const list = [...set];
      deleted += (await c.query(`DELETE FROM ${DELETABLE[kind]} WHERE id = ANY($1::uuid[])`, [list])).rowCount;
      await c.query('DELETE FROM kid_reviews WHERE kind = $1 AND item_id = ANY($2::uuid[])', [kind, list]);
    }
    await c.query('COMMIT');
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
  return { deleted, skipped: targets.filter((t) => !DELETABLE[t.kind]).length };
}
