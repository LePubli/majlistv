// Catalogue public + gestion des vidéos par les organisateurs.
import { talkThemes } from '../themes.js';
import * as ext from '../ext.js'; // étape M3a : quiz, mise en pratique et Kids sont fournis par leurs modules s'ils sont présents
import { speakerNames, speakerSlug } from '../speakers.js';
import { inCategorySql, adultSql, BANDS, MAX_EXTRA_CATEGORIES } from '../taxonomy.js';
import { timeState } from '../kidsControl.js';
import { z } from 'zod';
import { isoDateTime } from '../zpatch.js';
import { pool } from '../db.js';
import { SERIES_POSTER, posterOfRow } from '../talkCards.js';
import { presignGet, putObject, deleteObject, deletePrefix } from '../storage.js';
import { visibleSql } from '../visibility.js';
import { kidTalkFilter } from '../kidReview.js';
import { makePlaybackToken, makePreviewToken, makeKidToken } from '../playback.js';
import { hasActiveSubscription } from '../access.js';
import { saleAccess, notOnSaleSql } from '../sales.js'; // étape C-1 : contenu payant à l'unité
import { getNumber } from '../settings.js';
import { TRANSLATION_LANGS, baseLang } from '../langs.js';
import { parseArchiveUrl, resolveArchive, archiveFileUrl, ArchiveError } from '../archive.js';
import { viaChannel, managedSpeakers } from '../channelAccess.js';
import { featureOn } from '../features.js';
import { fetchPoster, posterUrls } from '../originalPoster.js';
import { getJson } from '../linkInfo.js';
import { classifyUrl, insertImport, newObjectKey, storageProblem, AUDIO_CHOICES, audioLangOf, talkSourceUrl } from '../mediaImport.js';
import { filterShape, filterSql } from '../talkFilters.js';

// Extrait la plateforme et l'identifiant d'une URL YouTube, Vimeo, Dailymotion ou archive.org.
export function parseVideoUrl(raw) {
  const ia = parseArchiveUrl(raw);
  if (ia) return ia;
  let u;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  const yt = /^[\w-]{11}$/;
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1);
    return yt.test(id) ? { source: 'youtube', ref: id } : null;
  }
  if (host === 'youtube.com') {
    const m = u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/);
    const id = m ? m[1] : u.searchParams.get('v');
    return id && yt.test(id) ? { source: 'youtube', ref: id } : null;
  }
  if (host === 'vimeo.com') {
    const m = u.pathname.match(/^\/(\d+)/);
    return m ? { source: 'vimeo', ref: m[1] } : null;
  }
  const dm = parseDailymotion(u);
  if (dm) return { source: 'dailymotion', ref: dm };
  return null;
}

// Identifiant d'une vidéo Dailymotion : dailymotion.com/video/x8abc12 (ou /video/x8abc12_titre), dai.ly/x8abc12, /embed/video/x8abc12,
// geo.dailymotion.com/player…html?video=x8abc12. null si ce n'est pas une vidéo (chaîne, playlist, autre site).
export function parseDailymotion(u) {
  const host = u.hostname.replace(/^(www|m|geo)\./, '').toLowerCase();
  const id = /^[A-Za-z0-9]{5,16}$/;
  if (host === 'dai.ly') { const x = u.pathname.slice(1).split('/')[0]; return id.test(x) ? x : null; }
  if (host !== 'dailymotion.com') return null;
  const q = u.searchParams.get('video');
  if (q && /player/.test(u.pathname)) return id.test(q) ? q : null;
  const m = u.pathname.match(/^\/(?:embed\/)?video\/([A-Za-z0-9]{5,16})(?:_[^/]*)?\/?$/);
  return m ? m[1] : null;
}

const listSchema = z.object({
  q: z.string().max(100).optional(),
  category: z.coerce.number().int().optional(),
  format: z.string().regex(/^[a-z0-9-]{2,40}$/).optional(), // étape B : slug d'un format (page /catalogue?format=…)
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  speaker: z.string().max(120).regex(/^[a-z0-9-]+$/).optional(), // slug d'un intervenant (page /intervenants/…)
  limit: z.coerce.number().int().min(1).max(100).default(24),
  offset: z.coerce.number().int().min(0).default(0),
  // Thème Premium, lot 2 (19/11) : tri du Catalogue (plus récents, A → Z, plus courtes d'abord).
  sort: z.enum(['recent', 'alpha', 'duration']).default('recent'),
  ...filterShape, // phase 5 : langue, audio, sous-titres, durée, progression, ressources
});
const SORT_SQL = {
  recent: 'COALESCE(t.publish_at, t.created_at) DESC',
  alpha: 'lower(t.title) ASC, t.id',
  duration: 'COALESCE(t.duration_seconds, 2147483647) ASC, t.id',
};
const idSchema = z.object({ id: z.guid() });
const talkSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).default(''),
  speaker: z.string().trim().max(200).default(''),
  language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/).default('fr'),
  categoryId: z.number().int().positive().optional(),
  formatId: z.number().int().positive().optional(), // étape B : format (vidéo, cours…) ; par défaut « vidéo »
  extraCategoryIds: z.array(z.number().int().positive()).max(MAX_EXTRA_CATEGORIES).default([]), // catégories supplémentaires (sans plafond pratique)
  kidsBands: z.array(z.enum(BANDS)).max(9).default([]), // Mejliss Kids : tranches d'âge (vide = pas pour les enfants)
  showAdults: z.boolean().optional(), // visible dans le catalogue adultes (par défaut : oui, sauf vidéo Kids)
  access: z.enum(['free', 'premium']).default('free'),
  // Niveau de difficulté (étape 24.1) : vide = tous niveaux.
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  videoUrl: z.string().url().max(500).optional(),
  uploadId: z.guid().optional(),
  // Langues des sous-titres à générer automatiquement (vidéos envoyées uniquement).
  translateTo: z.array(z.enum(TRANSLATION_LANGS)).max(TRANSLATION_LANGS.length).default([]),
  // YouTube / Vimeo : l'organisateur déclare avoir l'accord de l'auteur -> transcription, traductions, résumé, recherche.
  rightsConfirmed: z.boolean().default(false),
  // Étape Import : copier la vidéo chez nous (déclaration des droits obligatoire). Une adresse d'un autre site que YouTube / Vimeo / archive.org n'est acceptée qu'ainsi.
  importVideo: z.boolean().default(false),
  importAudio: z.enum(AUDIO_CHOICES).default('fr'), // piste audio de l'import : française si la plateforme en propose une, ou voix d'origine
  // Étape 10.4 : brouillon ou publication programmée.
  publication: z.enum(['draft', 'scheduled', 'published']).default('published'),
  publishAt: isoDateTime({ offset: true }).optional(),
});

// Modification d'une vidéo existante (tous les champs sont facultatifs).
const patchSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  speaker: z.string().trim().max(200),
  categoryId: z.number().int().positive().nullable(),
  formatId: z.number().int().positive().nullable(),
  access: z.enum(['free', 'premium']),
  level: z.enum(['beginner', 'intermediate', 'advanced']).nullable(),
  extraCategoryIds: z.array(z.number().int().positive()).max(MAX_EXTRA_CATEGORIES),
  kidsBands: z.array(z.enum(BANDS)).max(9), // Mejliss Kids : tranches d'âge (liste vide = pas pour les enfants)
  showAdults: z.boolean(), // visible dans le catalogue adultes
  publication: z.enum(['draft', 'scheduled', 'published']),
  publishAt: isoDateTime({ offset: true }).nullable(),
  // 0..2 : une des 3 images tirées de la vidéo ; -1 : miniature de la plateforme d'origine (YouTube, Vimeo, archive.org).
  posterChoice: z.number().int().min(-1).max(2),
  featured: z.boolean(), // mise en avant sur l'accueil : réservé aux administrateurs
}).partial().strict();
const POSTER_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const COLS = `t.id, t.title, t.description, t.speaker, t.language, t.access, t.source,
  t.video_ref, t.category_id, c.name AS category, c.tr AS "categoryTr", t.format_id AS "formatId", (SELECT slug FROM formats WHERE id = t.format_id) AS format, t.created_at, t.level, t.kids_bands AS "kidsBands", t.show_adults AS "showAdults",
  COALESCE((SELECT array_agg(tc.category_id ORDER BY tc.category_id) FROM talk_categories tc WHERE tc.talk_id = t.id), '{}') AS "extraCategoryIds",
  t.audio_status, t.video_status AS status, t.video_progress AS progress, t.duration_seconds AS "durationSeconds", t.poster_key,
  t.transcript_status AS "transcriptStatus", t.transcript_progress AS "transcriptProgress",
  t.external_thumb, ${SERIES_POSTER} AS series_poster_key, t.rights_confirmed AS "rightsConfirmed", t.external_file,
  t.publication, t.publish_at AS "publishAt", t.featured, t.review_status AS "reviewStatus", t.review_note AS "reviewNote", ${visibleSql('t')} AS visible`;
const FROM = 'FROM talks t LEFT JOIN category_names c ON c.id = t.category_id';
const SELECT = `SELECT ${COLS} ${FROM}`;

// Remplace poster_key par un lien de miniature temporaire.
async function withPosters(rows) {
  for (const r of rows) {
    r.posterUrl = await posterOfRow(r);
    delete r.poster_key;
    delete r.external_thumb;
    delete r.series_poster_key;
    delete r.external_file;
    if (r.source === 'upload') delete r.video_ref; // clé de stockage interne
  }
  return rows;
}

// Tranches d'âge dans l'ordre 3-5, 6-8, 9-12, 13-15, sans doublon.
const cleanBands = (l) => BANDS.filter((b) => (l || []).includes(b));
// Catégories supplémentaires : sans doublon, sans la catégorie principale.
const cleanExtras = (extras, principal) => [...new Set(extras || [])].filter((x) => x !== principal).slice(0, MAX_EXTRA_CATEGORIES);
async function saveExtras(db, talkId, ids) {
  await db.query('DELETE FROM talk_categories WHERE talk_id = $1', [talkId]);
  if (ids.length) await db.query('INSERT INTO talk_categories(talk_id, category_id) SELECT $1, unnest($2::int[])', [talkId, ids]);
}

// Vérifie la cohérence publication / date ; renvoie { publication, publishAt } ou un message d'erreur.
function checkPublication(publication, publishAt) {
  if (publication !== 'scheduled') return { publication, publishAt: null };
  if (!publishAt) return { error: 'Choisissez la date et l\'heure de publication' };
  if (new Date(publishAt).getTime() <= Date.now() + 30 * 1000) return { error: 'La date de publication doit être dans le futur' };
  return { publication, publishAt };
}

// Modification en lot (étape 27.1) : mêmes règles que PATCH /talks/:id, appliquées à plusieurs vidéos d'un coup.
const bulkSchema = z.object({
  ids: z.array(z.guid()).min(1).max(200),
  bandsMode: z.enum(['replace', 'add', 'remove']).default('replace'), // façon de modifier les tranches Kids
  changes: z.object({
    categoryId: z.number().int().positive().nullable(),
    formatId: z.number().int().positive().nullable(),
    extraCategoryIds: z.array(z.number().int().positive()).max(MAX_EXTRA_CATEGORIES),
    access: z.enum(['free', 'premium']),
    level: z.enum(['beginner', 'intermediate', 'advanced']).nullable(),
    kidsBands: z.array(z.enum(BANDS)).max(9),
    showAdults: z.boolean(),
    publication: z.enum(['draft', 'published']),
    speaker: z.string().trim().max(200),
    language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  }).partial().strict(),
});

export default async function talksRoutes(app) {
  const organizer = { preHandler: app.requireRole('organizer', 'admin') };

  // Liste des catégories dans l'ordre de l'arbre : chaque catégorie principale suivie de ses sous-catégories.
  // Nouveau catalogue (20/11) : chaque catégorie a un slug stable, un catalogue (adult | kids), un ordre d'affichage et peut être désactivée.
  const TREE = `SELECT c.id, c.name, c.parent_id AS "parentId", n.name AS "fullName", (c.parent_id IS NOT NULL)::int AS depth,
                       c.slug, c.catalogue_type AS "catalogueType", c.is_active AS "isActive", c.icon, c.color,
                       n.tr AS "fullNameTr", jsonb_strip_nulls(jsonb_build_object('en', NULLIF(c.translations->'en'->>'name', ''), 'ar', NULLIF(c.translations->'ar'->>'name', ''))) AS "nameTr"
                  FROM categories c JOIN category_names n ON n.id = c.id LEFT JOIN categories p ON p.id = c.parent_id`;
  const TREE_ORDER = `ORDER BY (COALESCE(p.catalogue_type, c.catalogue_type) = 'kids'), COALESCE(p.display_order, c.display_order), lower(COALESCE(p.name, c.name)),
                       (c.parent_id IS NOT NULL), c.display_order, lower(c.name)`;
  // Par défaut : catalogue adultes, catégories actives (le site public). ?catalogue=kids pour les univers Kids, ?catalogue=all pour tout (Studio et administration).
  app.get('/categories', async (req) => {
    const { catalogue } = z.object({ catalogue: z.enum(['adult', 'kids', 'all']).default('adult') }).parse(req.query);
    const where = catalogue === 'all' ? '' : `WHERE c.catalogue_type = '${catalogue}' AND c.is_active AND (p.id IS NULL OR p.is_active)`;
    return (await pool.query(`${TREE} ${where} ${TREE_ORDER}`)).rows;
  });

  // Gestion des catégories (admin) : liste avec nombre de vidéos. Création, modification, ordre, suppression et association
  // de vidéos : api/src/routes/categoriesAdmin.js (phase 2 du nouveau catalogue, 20/11).
  const admin = { preHandler: app.requireRole('admin') };

  // « count » : vidéos dont c'est la catégorie principale ; « total » : principale ou supplémentaire, sous-catégories comprises.
  app.get('/categories/stats', admin, async () => (await pool.query(
    `SELECT c.id, c.name, c.parent_id AS "parentId", n.name AS "fullName", (c.parent_id IS NOT NULL)::int AS depth,
            c.slug, c.catalogue_type AS "catalogueType", c.is_active AS "isActive", c.icon, c.color,
            (SELECT count(*)::int FROM talks t WHERE t.category_id = c.id) AS count,
            (SELECT count(*)::int FROM talks t WHERE ${inCategorySql('t', 'c.id')}) AS total,
            (SELECT count(*)::int FROM categories k WHERE k.parent_id = c.id) AS children
       FROM categories c JOIN category_names n ON n.id = c.id LEFT JOIN categories p ON p.id = c.parent_id ${TREE_ORDER}`)).rows);

  // Catalogue public avec recherche par mot-clé et filtre par catégorie.
  app.get('/talks', async (req) => {
    const p = listSchema.parse(req.query);
    const names = p.speaker ? await speakerNames(p.speaker) : null;
    if (names && !names.length) return [];
    const vals = [p.q ?? null, p.category ?? null, p.limit, p.offset, p.level ?? null, names, p.format ?? null];
    const viewer = p.progress ? await app.optionalUser(req) : null;
    const extra = await filterSql(p, vals, viewer?.sub ?? null);
    const { rows } = await pool.query(
      `${SELECT}
       WHERE t.video_status = 'ready' AND ${visibleSql('t')}
         AND ($6::text[] IS NULL OR lower(trim(t.speaker)) = ANY($6::text[]))
         AND ($1::text IS NULL OR t.title ILIKE '%' || $1 || '%' OR t.speaker ILIKE '%' || $1 || '%'
              OR t.description ILIKE '%' || $1 || '%'
              OR (t.access = 'free' AND ${notOnSaleSql('talk', 't.id')} AND t.transcript_text ILIKE '%' || $1 || '%'))
         AND ($2::int IS NULL OR ${inCategorySql('t', 2)})
         AND ($5::text IS NULL OR t.level = $5)
         AND ($7::text IS NULL OR t.format_id = (SELECT id FROM formats WHERE slug = $7))
         AND ${adultSql('t')} ${extra}
       ORDER BY ${SORT_SQL[p.sort]} LIMIT $3 OFFSET $4`,
      vals
    );
    for (const r of rows) r.summary = String(r.description || '').replace(/\s+/g, ' ').trim().slice(0, 170);
    return withPosters(rows);
  });

  // Thème Premium, lot 2 (19/11) — chiffres du Catalogue : nombre de résultats pour la recherche et les filtres choisis,
  // et nombre de vidéos par thème principal (sous-thèmes compris) avec la même recherche et le même format.
  app.get('/talks/facets', async (req) => {
    const p = listSchema.parse(req.query);
    const names = p.speaker ? await speakerNames(p.speaker) : null;
    if (names && !names.length) return { total: 0, categories: [] };
    const base = `t.video_status = 'ready' AND ${visibleSql('t')} AND ${adultSql('t')}
         AND ($3::text[] IS NULL OR lower(trim(t.speaker)) = ANY($3::text[]))
         AND ($1::text IS NULL OR t.title ILIKE '%' || $1 || '%' OR t.speaker ILIKE '%' || $1 || '%'
              OR t.description ILIKE '%' || $1 || '%' OR (t.access = 'free' AND ${notOnSaleSql('talk', 't.id')} AND t.transcript_text ILIKE '%' || $1 || '%'))
         AND ($2::text IS NULL OR t.level = $2)
         AND ($4::text IS NULL OR t.format_id = (SELECT id FROM formats WHERE slug = $4))`;
    const vals = [p.q ?? null, p.level ?? null, names, p.format ?? null];
    const viewer = p.progress ? await app.optionalUser(req) : null;
    const vTotal = [...vals, p.category ?? null];
    const xTotal = await filterSql(p, vTotal, viewer?.sub ?? null);
    const total = (await pool.query(`SELECT count(*)::int AS n FROM talks t WHERE ${base} AND ($5::int IS NULL OR ${inCategorySql('t', 5)}) ${xTotal}`, vTotal)).rows[0].n;
    const vCats = [...vals];
    const xCats = await filterSql(p, vCats, viewer?.sub ?? null);
    const { rows } = await pool.query(
      `SELECT r.id, count(t.id)::int AS n FROM categories r JOIN talks t ON ${inCategorySql('t', 'r.id')}
        WHERE r.parent_id IS NULL AND ${base} ${xCats} GROUP BY r.id`, vCats);
    return { total, categories: rows };
  });

  // Phase 5 — choix proposés par les filtres : seulement ce qui existe vraiment dans le catalogue visible.
  app.get('/talks/filters', async () => {
    const ok = `t.video_status = 'ready' AND ${visibleSql('t')} AND ${adultSql('t')}`;
    const langs = (await pool.query(`SELECT DISTINCT t.language AS l FROM talks t WHERE ${ok} AND t.language ~ '^[a-z]{2,3}$'`)).rows.map((r) => r.l);
    const subs = (await pool.query(
      `SELECT DISTINCT l FROM (
         SELECT t.transcript_language AS l FROM talks t WHERE ${ok} AND t.transcript_language IS NOT NULL
         UNION SELECT tt.lang FROM transcript_translations tt JOIN talks t ON t.id = tt.talk_id WHERE ${ok} AND tt.status = 'ready') x WHERE l ~ '^[a-z]{2,3}$'`)).rows.map((r) => r.l);
    const dub = (await pool.query("SELECT to_regclass('public.dub_tracks') IS NOT NULL AS ok")).rows[0].ok
      && (await pool.query(`SELECT 1 FROM dub_tracks d JOIN talks t ON t.id = d.talk_id WHERE ${ok} LIMIT 1`)).rowCount > 0;
    const audio = [...new Set([...langs, ...(dub ? ['fr'] : [])])];
    return { languages: langs.sort(), audio: audio.sort(), subtitles: subs.sort() };
  });

  app.get('/talks/:id', async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rows } = await pool.query(`${SELECT} WHERE t.id = $1`, [id]);
    const talk = rows[0];
    if (!talk) return reply.code(404).send({ error: 'Vidéo introuvable' });
    // Espace enfant : le jeton enfant ne donne accès qu'aux vidéos Kids de sa tranche d'âge ; les droits sont ceux du parent.
    const kv = await app.kidContext(req);
    if (kv && !(await ext.call('kids.canSee', false, kv.profile, id))) return reply.code(404).send({ error: 'Vidéo introuvable', code: 'kid_locked' });
    if (kv && (await timeState(kv.profile)).timeUp) return reply.code(403).send({ error: "C'est fini pour aujourd'hui", code: 'kid_time_up' });
    const viewer = kv ? kv.parent : await app.optionalUser(req); // visiteur anonyme : null
    const owner = await pool.query('SELECT organizer_id FROM talks WHERE id = $1', [id]);
    const isOwner = viewer && (viewer.role === 'admin' || viewer.role === 'moderator' || viewer.sub === owner.rows[0].organizer_id || await viaChannel(viewer, id)); // le modérateur relit les vidéos en attente
    // Brouillon ou publication programmée à venir : invisible pour tout le monde sauf le propriétaire et les admins.
    if (!talk.visible && !isOwner) return reply.code(404).send({ error: 'Vidéo introuvable' });
    if (kv) {
      const kp = (await pool.query('SELECT position_ms, completed FROM kid_progress WHERE profile_id = $1 AND talk_id = $2', [kv.profile.id, id])).rows[0];
      talk.resumeMs = kp && !kp.completed && kp.position_ms >= 5000 ? kp.position_ms : 0;
    } else if (viewer) {
      // Favori et position de reprise de l'utilisateur connecté (étape 6).
      talk.favorite = (await pool.query('SELECT 1 FROM favorites WHERE user_id = $1 AND talk_id = $2', [viewer.sub, id])).rowCount > 0;
      const prog = (await pool.query('SELECT position_ms, completed FROM watch_progress WHERE user_id = $1 AND talk_id = $2', [viewer.sub, id])).rows[0];
      talk.resumeMs = prog && !prog.completed && prog.position_ms >= 5000 ? prog.position_ms : 0;
    }
    talk.speakerSlug = speakerSlug(talk.speaker); // lien vers la page de l'intervenant
    // Premium : réservé au propriétaire, aux admins et aux abonnés ; les autres ont l'aperçu (2 min) et le résumé.
    // Même règle pour les vidéos YouTube / Vimeo : transcription, sous-titres traduits et chapitres suivent l'accès.
    const external = talk.source !== 'upload';
    let archiveUrl = null;
    if (talk.source === 'archive') {
      if (!talk.external_file) {
        // Import de collection : le fichier est choisi au premier affichage.
        try {
          const m = await resolveArchive(talk.video_ref);
          await pool.query(
            `UPDATE talks SET external_file = $2, duration_seconds = COALESCE(duration_seconds, $3), external_thumb = COALESCE(external_thumb, $4),
                    description = CASE WHEN description = '' AND NOT (cardinality(kids_bands) > 0 AND kid_ok('talk', id)) THEN $5 ELSE description END WHERE id = $1`,
            [id, m.file, m.duration, m.thumb, m.description]);
          talk.external_file = m.file;
        } catch (err) {
          if (!(err instanceof ArchiveError)) throw err;
          talk.playerError = err.message;
        }
      }
      if (talk.external_file) archiveUrl = archiveFileUrl(talk.video_ref, talk.external_file);
    }
    // Contenu en vente à l'unité : seuls l'achat (ou une location en cours), le propriétaire et l'équipe ouvrent la vidéo, même pour un abonné.
    const sa = await saleAccess('talk', id, viewer?.sub ?? null, Boolean(isOwner));
    if (sa) talk.sale = sa.sale;
    const allowed = sa ? sa.allowed : (talk.access === 'free' || isOwner || (viewer && await hasActiveSubscription(viewer.sub)));
    if (!allowed) {
      talk.locked = true;
      if (!kv && (external || talk.status === 'ready')) { // pas d'aperçu pour un enfant : ni jeton ni résumé
        talk.playbackToken = makePreviewToken(id);
        talk.preview = true;
        talk.previewSeconds = await getNumber('preview_seconds');
        if (archiveUrl) talk.fileUrl = archiveUrl; // fichier public sur archive.org : l'aperçu est limité par le lecteur
        if (!external) {
          talk.hlsPath = `/hls/${id}/master.m3u8?t=${encodeURIComponent(talk.playbackToken)}`;
          if (talk.audio_status === 'ready') talk.audioPath = `/hls/${id}/audio/index.m3u8?t=${encodeURIComponent(talk.playbackToken)}`;
        }
      }
    } else {
      // Jeton de lecture : flux HLS (vidéo envoyée), transcription et sous-titres (toutes les sources).
      // Contenu réservé : jeton plus court (4 h, assez pour une longue conférence) afin qu'un abonnement résilié ou remboursé ne garde pas la vidéo ouverte 6 h.
      talk.playbackToken = kv ? makeKidToken(id) : makePlaybackToken(id, talk.access === 'free' && !sa ? undefined : 4 * 3600);
      const langs = await pool.query('SELECT DISTINCT lang FROM transcript_segments WHERE talk_id = $1 ORDER BY lang', [id]);
      talk.tracks = langs.rows.map((r) => r.lang);
      talk.translating = (await pool.query(
        "SELECT EXISTS (SELECT 1 FROM transcript_translations WHERE talk_id = $1 AND status IN ('pending', 'processing')) AS x", [id]
      )).rows[0].x;
      talk.insightsPending = (await pool.query(
        "SELECT EXISTS (SELECT 1 FROM talk_insights WHERE talk_id = $1 AND status IN ('pending', 'processing')) AS x", [id]
      )).rows[0].x;
      if (archiveUrl) talk.fileUrl = archiveUrl;
      if (!external) {
        if (talk.status === 'ready') {
          talk.hlsPath = `/hls/${id}/master.m3u8?t=${encodeURIComponent(talk.playbackToken)}`;
          if (talk.audio_status === 'ready') talk.audioPath = `/hls/${id}/audio/index.m3u8?t=${encodeURIComponent(talk.playbackToken)}`;
        }
        else if (isOwner) talk.videoUrl = await presignGet(talk.video_ref); // aperçu du fichier d'origine pendant la conversion
      }
    }
    if (!external) delete talk.video_ref;
    delete talk.audio_status;
    talk.quiz = await ext.call('talk.quiz', { available: false, count: 0 }, id);
    if (kv) await kidTalkFilter(talk, id); // quiz et langues de sous-titres non validés : masqués à l'enfant
    talk.practice = await ext.call('talk.practice', { available: false, count: 0 }, id);
    talk.references = await ext.call('talk.references', { available: false, count: 0 }, id);
    talk.themes = await talkThemes(id);
    await withPosters([talk]);
    return talk;
  });

  app.get('/me/talks', { preHandler: app.authenticate }, async (req) => {
    const { rows } = await pool.query(
      `SELECT ${COLS}, t.transcript_language AS "transcriptLanguage", t.transcript_error AS "transcriptError", t.transcript_method AS "transcriptMethod", t.poster_candidates, t.video_error AS "videoError",
         t.imported_from AS "importedFrom", t.imported_origin AS "importedOrigin", t.audio_track AS "audioTrack",
         (SELECT COALESCE(json_agg(json_build_object('lang', tr.lang, 'status', tr.status, 'progress', tr.progress, 'error', tr.error) ORDER BY tr.lang), '[]'::json)
            FROM transcript_translations tr WHERE tr.talk_id = t.id) AS translations,
         (SELECT COALESCE(json_agg(json_build_object('lang', i.lang, 'status', i.status, 'error', i.error) ORDER BY i.lang), '[]'::json)
            FROM talk_insights i WHERE i.talk_id = t.id) AS insights
       ${FROM} WHERE (t.organizer_id = $1 OR lower(trim(t.speaker)) = ANY($2::text[])) ORDER BY t.created_at DESC`,
      [req.user.sub, await managedSpeakers(req.user.sub)]
    );
    // Les 3 images proposées pour la miniature (vidéos envoyées) et celle qui est choisie.
    for (const r of rows) {
      r.posterChoice = r.poster_candidates.indexOf(r.poster_key);
      r.posterOriginal = r.poster_candidates.findIndex((k) => /\/original\.(jpg|png|webp)$/.test(k)); // image de présentation d'origine (import), -1 si absente
      r.posterChoices = await Promise.all(r.poster_candidates.map((k) => presignGet(k)));
      delete r.poster_candidates;
      // Étape D5 (18/11) : adresse d'origine de la vidéo, affichée seulement dans Studio (fiche du contenu), jamais sur le site public.
      // Vidéo lue ailleurs : son adresse sur la plateforme ; vidéo copiée chez nous : importedFrom (adresse donnée lors de l'import).
      r.sourceUrl = talkSourceUrl(r)?.url || null;
    }
    return withPosters(rows);
  });

  app.post('/talks', organizer, async (req, reply) => {
    const b = talkSchema.parse(req.body);
    let video;
    let importReq = null; // étape Import : { url, origin, archiveFile } si la vidéo doit être copiée chez nous
    if (b.uploadId) {
      // Vidéo envoyée : doit appartenir à l'organisateur, être terminée et pas déjà utilisée.
      const up = await pool.query(
        `SELECT object_key FROM uploads u WHERE u.id = $1 AND u.organizer_id = $2 AND u.status = 'completed'
         AND NOT EXISTS (SELECT 1 FROM talks t WHERE t.video_ref = u.object_key)`,
        [b.uploadId, req.user.sub]
      );
      if (!up.rows[0]) return reply.code(400).send({ error: 'Upload introuvable ou déjà utilisé' });
      video = { source: 'upload', ref: up.rows[0].object_key };
    } else {
      video = b.videoUrl ? parseVideoUrl(b.videoUrl) : null;
      if (b.importVideo) {
        // Étape Import : copie chez nous. Déclaration des droits obligatoire ; adresse publique seulement.
        if (!(await featureOn('media_import'))) return reply.code(403).send({ error: 'L\'import de vidéos est désactivé', code: 'feature_off' });
        if (!b.videoUrl) return reply.code(400).send({ error: 'Indiquez l\'adresse de la vidéo à importer', code: 'bad_url' });
        if (!b.rightsConfirmed) return reply.code(400).send({ error: 'Confirmez détenir les droits sur cette vidéo', code: 'rights_required' });
        const c = classifyUrl(b.videoUrl);
        if (c.error) return reply.code(400).send({ error: c.error, code: c.code });
        const full = await storageProblem();
        if (full) return reply.code(409).send({ error: full, code: 'storage_full' });
        importReq = { url: c.url, origin: c.origin, archiveFile: null };
        if (!video) {
          // Autre site, lien direct : vidéo hébergée dès le départ, vidéo « importing » jusqu'à la fin de la copie.
          const again = await pool.query(
            `SELECT talk_id FROM media_imports WHERE source_url = $1 AND status IN ('pending', 'downloading', 'converting', 'done') LIMIT 1`, [c.url]);
          if (again.rows[0]) return reply.code(409).send({ error: 'Cette adresse est déjà importée', code: 'duplicate', id: again.rows[0].talk_id });
          video = { source: 'upload', ref: newObjectKey(), importing: true };
        }
      }
      if (!video) return reply.code(400).send({ error: 'Lien YouTube, Vimeo, Dailymotion ou archive.org non reconnu : pour un autre site, cochez « Importer la vidéo chez nous »', code: 'bad_url' });
      const dup = video.importing ? { rows: [] } : await pool.query('SELECT id FROM talks WHERE source = $1 AND video_ref = $2 LIMIT 1', [video.source, video.ref]);
      if (dup.rows[0]) return reply.code(409).send({ error: 'Cette vidéo est déjà dans le catalogue', code: 'duplicate', id: dup.rows[0].id });
      if (video.source === 'archive') {
        // archive.org : on vérifie tout de suite qu'un fichier vidéo lisible existe (titre, durée, miniature récupérés au passage).
        try {
          video.meta = await resolveArchive(video.ref, video.file);
        } catch (err) {
          if (err instanceof ArchiveError) return reply.code(400).send({ error: err.message, code: 'archive' });
          throw err;
        }
        if (importReq) importReq.archiveFile = video.meta?.file ?? video.file ?? null;
      }
    }
    const pub = checkPublication(b.publication, b.publishAt);
    if (pub.error) return reply.code(400).send({ error: pub.error });
    const transcribable = video.source === 'upload' || b.rightsConfirmed;
    try {
      const m = video.meta || {};
      const { rows } = await pool.query(
        `INSERT INTO talks(organizer_id, title, description, speaker, language, category_id, access, source, video_ref, video_status, transcript_status, rights_confirmed,
                           external_file, external_thumb, duration_seconds, publication, publish_at, level, kids_bands, show_adults, format_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, COALESCE($21::int, (SELECT id FROM formats WHERE slug = 'conference'))) RETURNING id`,
        [req.user.sub, b.title, b.description || m.description || '', b.speaker, b.language, b.categoryId ?? null, b.access, video.source, video.ref,
          video.importing ? 'importing' : video.source === 'upload' ? 'pending' : 'ready', transcribable ? 'pending' : 'unavailable', video.source !== 'upload' && b.rightsConfirmed,
          m.file ?? null, m.thumb ?? null, m.duration ?? null, pub.publication, pub.publishAt, b.level ?? null,
          cleanBands(b.kidsBands), b.showAdults ?? cleanBands(b.kidsBands).length === 0, b.formatId ?? null]
      );
      if (importReq) {
        try {
          await insertImport(pool, {
            talkId: rows[0].id, userId: req.user.sub, url: importReq.url, origin: importReq.origin, archiveFile: importReq.archiveFile,
            newTalk: Boolean(video.importing), prevSource: video.importing ? null : video.source, objectKey: video.importing ? video.ref : newObjectKey(),
            audioLang: audioLangOf(b.importAudio),
          });
        } catch (err) {
          await pool.query('DELETE FROM talks WHERE id = $1', [rows[0].id]).catch(() => {});
          throw err;
        }
        req.auditSummary = `Import de la vidéo (${importReq.origin}) : ${importReq.url}`;
      }
      const extras = cleanExtras(b.extraCategoryIds, b.categoryId ?? null);
      if (extras.length) await saveExtras(pool, rows[0].id, extras);
      if (transcribable && b.translateTo.length) {
        const langs = [...new Set(b.translateTo)].filter((l) => l !== baseLang(b.language));
        if (langs.length) {
          await pool.query('INSERT INTO transcript_translations(talk_id, lang) SELECT $1, unnest($2::text[])', [rows[0].id, langs]);
        }
      }
      return reply.code(201).send(rows[0]);
    } catch (err) {
      if (err.code === '23503') return reply.code(400).send({ error: 'Catégorie ou format inconnu' });
      throw err;
    }
  });

  // Modification en lot : { ids, changes, bandsMode }. Un organisateur ne touche qu'à ses vidéos ; l'administrateur à toutes.
  app.post('/talks/bulk', organizer, async (req, reply) => {
    const { ids, changes: b, bandsMode } = bulkSchema.parse(req.body ?? {});
    if (!Object.keys(b).length) return reply.code(400).send({ error: 'Choisissez au moins une modification' });
    const own = (await pool.query(
      'SELECT id, kids_bands, category_id FROM talks WHERE id = ANY($1::uuid[]) AND ($2::boolean OR organizer_id = $3 OR lower(trim(speaker)) = ANY($4::text[]))',
      [ids, req.user.role === 'admin', req.user.sub, await managedSpeakers(req.user.sub)])).rows;
    if (own.length !== new Set(ids).size) return reply.code(404).send({ error: 'Certaines vidéos sont introuvables' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const cur of own) {
        const sets = [];
        const vals = [cur.id];
        const set = (col, v) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };
        if (b.speaker !== undefined) set('speaker', b.speaker);
        if (b.language !== undefined) set('language', b.language);
        if (b.categoryId !== undefined) set('category_id', b.categoryId);
        if (b.formatId !== undefined) set('format_id', b.formatId);
        if (b.access !== undefined) set('access', b.access);
        if (b.level !== undefined) set('level', b.level);
        if (b.showAdults !== undefined) set('show_adults', b.showAdults);
        if (b.publication !== undefined) { set('publication', b.publication); set('publish_at', null); }
        if (b.kidsBands !== undefined) {
          const have = cur.kids_bands || [];
          const next = bandsMode === 'add' ? [...have, ...b.kidsBands] : bandsMode === 'remove' ? have.filter((x) => !b.kidsBands.includes(x)) : b.kidsBands;
          set('kids_bands', cleanBands(next));
        }
        if (sets.length) await client.query(`UPDATE talks SET ${sets.join(', ')} WHERE id = $1`, vals);
        if (b.extraCategoryIds !== undefined || b.categoryId !== undefined) {
          const principal = b.categoryId !== undefined ? b.categoryId : cur.category_id;
          const current = b.extraCategoryIds ?? (await client.query('SELECT category_id FROM talk_categories WHERE talk_id = $1', [cur.id])).rows.map((r) => r.category_id);
          await saveExtras(client, cur.id, cleanExtras(current, principal));
        }
        if (b.access !== undefined) {
          await client.query(`UPDATE series_episodes e SET access_override = CASE WHEN s.access = $2 THEN NULL ELSE $2 END FROM series s WHERE e.talk_id = $1 AND s.id = e.series_id`, [cur.id, b.access]);
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.code === '23503') return reply.code(400).send({ error: 'Catégorie ou format inconnu' });
      throw err;
    } finally {
      client.release();
    }
    return { ok: true, updated: own.length };
  });

  // Modifie une vidéo : informations, accès, publication (brouillon / programmée / publiée) et choix de la miniature.
  app.patch('/talks/:id', organizer, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = patchSchema.parse(req.body ?? {});
    const cur = (await pool.query('SELECT organizer_id, source, publication, publish_at, poster_key, poster_candidates, category_id FROM talks WHERE id = $1', [id])).rows[0];
    if (!cur || (req.user.role !== 'admin' && cur.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) return reply.code(404).send({ error: 'Vidéo introuvable' });

    const sets = [];
    const vals = [id];
    const set = (col, v) => { vals.push(v); sets.push(`${col} = $${vals.length}`); };
    if (b.title !== undefined) set('title', b.title);
    if (b.description !== undefined) set('description', b.description);
    if (b.speaker !== undefined) set('speaker', b.speaker);
    if (b.categoryId !== undefined) set('category_id', b.categoryId);
    if (b.formatId !== undefined) set('format_id', b.formatId);
    if (b.access !== undefined) set('access', b.access);
    if (b.level !== undefined) set('level', b.level);
    if (b.kidsBands !== undefined) set('kids_bands', cleanBands(b.kidsBands));
    if (b.showAdults !== undefined) set('show_adults', b.showAdults);
    if (b.featured !== undefined) {
      if (req.user.role !== 'admin') return reply.code(403).send({ error: "Seul un administrateur peut mettre une vidéo en avant sur l'accueil" });
      set('featured', b.featured);
      sets.push(b.featured ? 'featured_at = now()' : 'featured_at = NULL');
    }

    if (b.publication !== undefined || b.publishAt !== undefined) {
      const pub = checkPublication(b.publication ?? cur.publication, b.publishAt !== undefined ? b.publishAt : cur.publish_at?.toISOString());
      if (pub.error) return reply.code(400).send({ error: pub.error });
      set('publication', pub.publication);
      set('publish_at', pub.publishAt);
    }

    if (b.posterChoice !== undefined) {
      if (b.posterChoice === -1) {
        if (cur.source === 'upload') return reply.code(400).send({ error: 'Choisissez une des images de la vidéo ou envoyez la vôtre' });
        set('poster_key', null);
      } else {
        const key = cur.poster_candidates[b.posterChoice];
        if (!key) return reply.code(400).send({ error: 'Cette image n\'existe pas' });
        set('poster_key', key);
      }
    }
    const extrasTouched = b.extraCategoryIds !== undefined || b.categoryId !== undefined;
    if (!sets.length && !extrasTouched) return reply.code(400).send({ error: 'Rien à modifier' });
    try {
      if (sets.length) await pool.query(`UPDATE talks SET ${sets.join(', ')} WHERE id = $1`, vals);
      if (extrasTouched) {
        // La catégorie principale ne peut pas aussi figurer parmi les supplémentaires.
        const principal = b.categoryId !== undefined ? b.categoryId : cur.category_id;
        const current = b.extraCategoryIds ?? (await pool.query('SELECT category_id FROM talk_categories WHERE talk_id = $1', [id])).rows.map((r) => r.category_id);
        await saveExtras(pool, id, cleanExtras(current, principal));
      }
      // Épisode d'une série : choisir un accès ici fixe le réglage de l'épisode (identique à la série = il hérite de nouveau).
      if (b.access !== undefined) {
        await pool.query(`UPDATE series_episodes e SET access_override = CASE WHEN s.access = $2 THEN NULL ELSE $2 END FROM series s WHERE e.talk_id = $1 AND s.id = e.series_id`, [id, b.access]);
      }
    } catch (err) {
      if (err.code === '23503') return reply.code(400).send({ error: 'Catégorie ou format inconnu' });
      throw err;
    }
    // L'ancienne image envoyée n'est plus utilisée : on la supprime.
    if (b.posterChoice !== undefined && cur.poster_key?.startsWith(`posters/${id}/`)) await deleteObject(cur.poster_key).catch(() => {});
    return { ok: true };
  });

  // Miniature personnalisée : image JPEG / PNG / WebP envoyée en data-URL (le navigateur la réduit avant l'envoi).
  // Vidéo déjà copiée chez nous : va chercher l'image de présentation d'origine (YouTube, Vimeo, archive.org), la range avec les autres
  // candidates (en premier) et la choisit. Utile pour les imports faits avant que l'image d'origine soit conservée.
  app.post('/talks/:id/poster/original', { preHandler: app.requireRole('organizer', 'admin') }, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const cur = (await pool.query('SELECT organizer_id, source, video_ref, imported_from, imported_origin, external_thumb, poster_key, poster_candidates FROM talks WHERE id = $1', [id])).rows[0];
    if (!cur || (req.user.role !== 'admin' && cur.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) return reply.code(404).send({ error: 'Vidéo introuvable' });
    const src = talkSourceUrl(cur) || (cur.imported_from ? { url: cur.imported_from, origin: cur.imported_origin } : null);
    if (!src?.url) return reply.code(409).send({ error: "Cette vidéo n'a pas d'adresse d'origine connue (envoi direct) : envoyez votre propre image." });
    let vimeoThumb = null;
    if (src.origin === 'vimeo') { try { vimeoThumb = (await getJson(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(src.url)}`))?.thumbnail_url || null; } catch { /* sans Vimeo : adresse relevée */ } }
    const img = await fetchPoster(posterUrls({ url: src.url, origin: src.origin, thumb: cur.external_thumb, vimeoThumb }));
    if (!img) return reply.code(502).send({ error: "Image d'origine introuvable chez la plateforme (vidéo privée, supprimée, ou serveur d'images injoignable). Envoyez votre propre image." });
    const base = (cur.poster_candidates || []).find((k) => !k.startsWith('posters/'));
    const dir = base ? base.slice(0, base.lastIndexOf('/') + 1) : `hls/${id}/`;
    const key = `${dir}original.${img.ext}`;
    const old = (cur.poster_candidates || []).filter((k) => /\/original\.(jpg|png|webp)$/.test(k) && k !== key);
    await putObject(key, img.buf, img.type);
    for (const k of old) await deleteObject(k).catch(() => {});
    const list = [key, ...(cur.poster_candidates || []).filter((k) => !/\/original\.(jpg|png|webp)$/.test(k))];
    await pool.query('UPDATE talks SET poster_candidates = $2, poster_key = $3 WHERE id = $1', [id, list, key]);
    if (cur.poster_key?.startsWith(`posters/${id}/`)) await deleteObject(cur.poster_key).catch(() => {});
    return reply.send({ ok: true, posterUrl: await presignGet(key) });
  });

  app.post('/talks/:id/poster', { preHandler: app.requireRole('organizer', 'admin'), bodyLimit: 4 * 1024 * 1024 }, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { image } = z.object({ image: z.string().max(3_500_000) }).parse(req.body ?? {});
    const m = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return reply.code(400).send({ error: 'Image JPEG, PNG ou WebP attendue' });
    const buf = Buffer.from(m[2], 'base64');
    const magic = (m[1] === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8)
      || (m[1] === 'image/png' && buf.subarray(1, 4).toString() === 'PNG')
      || (m[1] === 'image/webp' && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP');
    if (!magic || buf.length > 2.5 * 1024 * 1024) return reply.code(400).send({ error: 'Image invalide ou trop lourde (2,5 Mo maximum)' });
    const cur = (await pool.query('SELECT organizer_id, poster_key FROM talks WHERE id = $1', [id])).rows[0];
    if (!cur || (req.user.role !== 'admin' && cur.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) return reply.code(404).send({ error: 'Vidéo introuvable' });
    const key = `posters/${id}/custom-${Date.now()}.${POSTER_TYPES[m[1]]}`;
    await putObject(key, buf, m[1]);
    await pool.query('UPDATE talks SET poster_key = $2 WHERE id = $1', [id, key]);
    if (cur.poster_key?.startsWith(`posters/${id}/`)) await deleteObject(cur.poster_key).catch(() => {});
    return reply.code(201).send({ posterUrl: await presignGet(key) });
  });

  // Ajoute une langue de sous-titres à une vidéo (ou relance une traduction échouée).
  const trParams = z.object({ id: z.guid(), lang: z.enum(TRANSLATION_LANGS) });
  async function ownedUpload(req, reply, id) {
    const { rows } = await pool.query('SELECT organizer_id, source, language, transcript_language, rights_confirmed FROM talks WHERE id = $1', [id]);
    const talk = rows[0];
    if (!talk || (req.user.role !== 'admin' && talk.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) {
      reply.code(404).send({ error: 'Vidéo introuvable' });
      return null;
    }
    if (talk.source !== 'upload' && !talk.rights_confirmed) {
      reply.code(400).send({ error: "Activez d'abord la transcription de cette vidéo (accord de l'auteur)", code: 'rights_required' });
      return null;
    }
    return talk;
  }

  // Active (ou relance) la transcription d'une vidéo. YouTube / Vimeo : accord de l'auteur obligatoire.
  app.post('/talks/:id/transcribe', organizer, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rightsConfirmed } = z.object({ rightsConfirmed: z.boolean().optional() }).parse(req.body ?? {});
    const { rows } = await pool.query('SELECT organizer_id, source, transcript_status FROM talks WHERE id = $1', [id]);
    const talk = rows[0];
    if (!talk || (req.user.role !== 'admin' && talk.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) return reply.code(404).send({ error: 'Vidéo introuvable' });
    if (talk.source !== 'upload' && rightsConfirmed !== true) {
      return reply.code(400).send({ error: "Confirmez avoir l'accord de l'auteur pour transcrire cette vidéo", code: 'rights_required' });
    }
    if (['processing', 'ready'].includes(talk.transcript_status)) return reply.code(409).send({ error: 'Transcription déjà faite ou en cours' });
    await pool.query(
      `UPDATE talks SET transcript_status = 'pending', transcript_error = NULL, transcript_attempts = 0, transcript_progress = 0,
              rights_confirmed = rights_confirmed OR $2 WHERE id = $1`,
      [id, talk.source !== 'upload']
    );
    return reply.code(202).send({ status: 'pending' });
  });

  app.post('/talks/:id/translations', organizer, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { lang, force } = z.object({ lang: z.enum(TRANSLATION_LANGS), force: z.boolean().default(false) }).parse(req.body);
    const talk = await ownedUpload(req, reply, id);
    if (!talk) return;
    if (lang === baseLang(talk.transcript_language || talk.language)) {
      return reply.code(400).send({ error: 'Cette langue est celle de la vidéo' });
    }
    await pool.query(
      `INSERT INTO transcript_translations(talk_id, lang) VALUES ($1, $2)
       ON CONFLICT (talk_id, lang) DO UPDATE
         SET status = 'pending', progress = 0, error = NULL, attempts = 0, updated_at = now()
         WHERE transcript_translations.status = 'failed' OR ($3 AND transcript_translations.status = 'ready')`,
      [id, lang, force]
    );
    return reply.code(202).send({ lang, status: 'pending' });
  });

  // Relance la conversion d'une vidéo envoyée dont la conversion a échoué.
  app.post('/talks/:id/reconvert', organizer, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rows } = await pool.query('SELECT organizer_id, source, video_status FROM talks WHERE id = $1', [id]);
    const talk = rows[0];
    if (!talk || (req.user.role !== 'admin' && talk.organizer_id !== req.user.sub && !(await viaChannel(req.user, id)))) return reply.code(404).send({ error: 'Vidéo introuvable' });
    if (talk.source !== 'upload') return reply.code(400).send({ error: 'Cette vidéo est lue depuis sa plateforme : rien à convertir' });
    if (talk.video_status !== 'failed') return reply.code(409).send({ error: 'La conversion n\'a pas échoué' });
    // Étape Import : si c'est la copie de la vidéo qui a échoué, il n'y a pas encore de fichier à convertir : on relance l'import.
    const imp = (await pool.query('SELECT new_talk, status FROM media_imports WHERE talk_id = $1 ORDER BY created_at DESC LIMIT 1', [id])).rows[0];
    if (imp?.new_talk && imp.status !== 'done') return reply.code(409).send({ error: 'La copie de la vidéo n\'est pas terminée : relancez l\'import', code: 'import_failed' });
    await pool.query("UPDATE talks SET video_status = 'pending', video_progress = 0, video_error = NULL, transcode_attempts = 0 WHERE id = $1", [id]);
    return reply.code(202).send({ status: 'pending' });
  });

  // Supprime une traduction (jamais la langue d'origine).
  app.delete('/talks/:id/translations/:lang', organizer, async (req, reply) => {
    const { id, lang } = trParams.parse(req.params);
    const talk = await ownedUpload(req, reply, id);
    if (!talk) return;
    if (lang === baseLang(talk.transcript_language || talk.language)) {
      return reply.code(400).send({ error: "La langue d'origine ne peut pas être supprimée" });
    }
    await pool.query('DELETE FROM transcript_translations WHERE talk_id = $1 AND lang = $2', [id, lang]);
    await pool.query('DELETE FROM transcript_segments WHERE talk_id = $1 AND lang = $2', [id, lang]);
    return reply.code(204).send();
  });

  // Relance la génération du résumé et des chapitres (langue d'origine puis traductions).
  app.post('/talks/:id/insights/regenerate', organizer, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const talk = await ownedUpload(req, reply, id);
    if (!talk) return;
    await pool.query(
      "UPDATE talk_insights SET status = 'pending', error = NULL, attempts = 0, updated_at = now() WHERE talk_id = $1 AND status IN ('ready', 'failed')",
      [id]
    );
    return reply.code(202).send({ status: 'pending' });
  });

  // Supprime une vidéo (fichiers compris) si elle appartient à l'utilisateur, ou quelle qu'elle soit pour un admin ; false si introuvable.
  async function removeTalk(req, id) {
    const admin = req.user.role === 'admin';
    // Les modules effacent d'abord leurs fichiers liés (shorts publiés, rendus de l'éditeur) : la base les supprime en cascade,
    // mais pas le stockage (registre n°48).
    const own = (await pool.query('SELECT 1 FROM talks WHERE id = $1 AND ($3 OR organizer_id = $2)', [id, req.user.sub, admin])).rowCount;
    if (own) await ext.emit('talk.deleting', { talkId: id }).catch((e) => req.log.warn(`Suppression : fichiers liés non effacés (${e.message})`));
    // Étape Import : fichiers copiés chez nous (la demande est effacée avec la vidéo : on relève les clés avant).
    const importKeys = own ? (await pool.query('SELECT object_key FROM media_imports WHERE talk_id = $1', [id])).rows.map((r) => r.object_key) : [];
    const { rows } = await pool.query(
      'DELETE FROM talks WHERE id = $1 AND ($3 OR organizer_id = $2) RETURNING id, source, video_ref',
      [id, req.user.sub, admin]
    );
    if (!rows[0]) return false;
    for (const k of importKeys) await deleteObject(k).catch(() => {});
    if (importKeys.length && rows[0].source !== 'upload') await deletePrefix(`hls/${rows[0].id}/`).catch(() => {});
    await deletePrefix(`posters/${rows[0].id}/`).catch(() => {});
    if (rows[0].source === 'upload') {
      await deleteObject(rows[0].video_ref).catch(() => {});
      await deletePrefix(`hls/${rows[0].id}/`).catch(() => {});
      await pool.query('DELETE FROM uploads WHERE object_key = $1', [rows[0].video_ref]);
    }
    return true;
  }

  // Un organisateur supprime ses vidéos ; un admin peut supprimer toutes les vidéos.
  app.delete('/talks/:id', { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    if (!(await removeTalk(req, id))) return reply.code(404).send({ error: 'Vidéo introuvable' });
    return reply.code(204).send();
  });

  // Suppression en lot (Studio → Contenus : on coche, puis « Supprimer »). Mêmes droits que la suppression d'une vidéo ; les vidéos
  // qui ne sont pas à l'utilisateur (ou déjà supprimées) sont comptées à part, sans rien casser.
  app.post('/talks/bulk-delete', { preHandler: app.authenticate }, async (req, reply) => {
    const { ids } = z.object({ ids: z.array(z.guid()).min(1).max(50) }).parse(req.body ?? {});
    const unique = [...new Set(ids)];
    const titles = new Map((await pool.query('SELECT id, title FROM talks WHERE id = ANY($1::uuid[])', [unique])).rows.map((r) => [r.id, r.title]));
    const gone = [];
    for (const id of unique) if (await removeTalk(req, id)) gone.push(titles.get(id) || id);
    req.auditSummary = `Suppression en lot : ${gone.length} vidéo(s) — ${gone.slice(0, 5).map((x) => `« ${x} »`).join(', ')}${gone.length > 5 ? '…' : ''}`;
    return { deleted: gone.length, notDeleted: unique.length - gone.length };
  });
}
