// Étape 23b — Veille des chaînes : l'administrateur suit des chaînes / comptes YouTube, Dailymotion ou Vimeo ;
// le transcripteur les relit à intervalle régulier (réglage watch_interval_hours, 6 h par défaut) et les nouvelles
// vidéos arrivent dans une liste à traiter : « Ajouter » (avec l'attestation des droits) ou « Ignorer ».
// Par défaut, rien n'est ajouté sans une action de l'administrateur. L'ajout automatique se règle chaîne par chaîne
// (voir ../watchAdd.js). Aucune notification hors de l'admin.
import { z } from 'zod';
import { pool } from '../db.js';
import { TRANSLATION_LANGS } from '../langs.js';
import { getNumber } from '../settings.js';
import { BANDS } from '../taxonomy.js';
import { addInTransaction, sourceOptions, tooShort } from '../watchAdd.js';

const idSchema = z.object({ id: z.guid() });
const HOSTS = {
  youtube: /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/i,
  dailymotion: /^(www\.|m\.|geo\.)?(dailymotion\.com|dai\.ly)$/i,
  vimeo: /^(www\.)?vimeo\.com$/i,
};

/** Plateforme d'une adresse suivie, ou null si elle n'est pas acceptée. */
export function watchPlatform(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    for (const [name, re] of Object.entries(HOSTS)) if (re.test(u.hostname)) return name;
  } catch { /* adresse invalide */ }
  return null;
}

const addSchema = z.object({
  url: z.string().trim().url().max(500),
  label: z.string().trim().max(120).default(''),
});
const patchSchema = z.object({ active: z.boolean().optional(), label: z.string().trim().max(120).optional() }).refine((b) => Object.keys(b).length > 0, 'Aucun changement');
const itemsQuery = z.object({
  status: z.enum(['new', 'ignored', 'added', 'seen']).default('new'),
  sourceId: z.guid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
const ignoreSchema = z.object({ ids: z.array(z.guid()).min(1).max(500) });
const addItemSchema = z.object({
  language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/).default('fr'),
  categoryId: z.number().int().positive().nullable().optional(),
  access: z.enum(['free', 'premium']).default('free'),
  speaker: z.string().trim().max(200).default(''),
  translateTo: z.array(z.enum(TRANSLATION_LANGS)).max(TRANSLATION_LANGS.length).default([]),
  // Attestation : l'administrateur déclare avoir l'accord de l'auteur (sans elle : pas de transcription).
  rightsConfirmed: z.boolean().default(false),
  publication: z.enum(['draft', 'published']).default('published'),
  showAdults: z.boolean().default(true),
  kidsBands: z.array(z.enum(BANDS)).max(BANDS.length).default([]),
  autoCategory: z.boolean().default(false),
  genQuiz: z.boolean().default(false),
  genPractice: z.boolean().default(false),
  genPublication: z.enum(['draft', 'published']).default('draft'),
}).refine((b) => b.showAdults || b.kidsBands.length > 0, "Choisissez au moins une tranche d'âge pour les vidéos Kids");

// Réglages d'une chaîne : envoyés en bloc par le formulaire.
const settingsSchema = z.object({
  autoAdd: z.boolean(),
  publication: z.enum(['draft', 'published']),
  speakerFromChannel: z.boolean(),
  speaker: z.string().trim().max(200).default(''),
  categoryId: z.number().int().positive().nullable(),
  autoCategory: z.boolean(),
  audience: z.enum(['adult', 'kids', 'both']),
  kidsBands: z.array(z.enum(BANDS)).max(BANDS.length).default([]),
  language: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  translateTo: z.array(z.enum(TRANSLATION_LANGS)).max(TRANSLATION_LANGS.length).default([]),
  access: z.enum(['free', 'premium']),
  minMinutes: z.number().int().min(0).max(600),
  rightsConfirmed: z.boolean(),
  genQuiz: z.boolean().default(false),
  genPractice: z.boolean().default(false),
  genPublication: z.enum(['draft', 'published']).default('draft'),
});
const publicationSchema = z.object({ ids: z.array(z.guid()).min(1).max(200), publication: z.enum(['draft', 'published']) });

export default async function watchRoutes(app) {
  const adminOnly = { preHandler: app.requireRole('admin') };

  // Pastille du menu : nombre de nouvelles vidéos à traiter.
  app.get('/admin/watch/count', adminOnly, async () => {
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM watch_items WHERE status = 'new'");
    return { new: rows[0].n };
  });

  app.get('/admin/watch', adminOnly, async () => {
    const { rows } = await pool.query(
      `SELECT s.id, s.url, s.platform, s.label, s.active, s.baselined, s.check_requested AS "checkRequested",
              s.last_check_at AS "lastCheckAt", s.last_ok_at AS "lastOkAt", s.last_error AS "lastError", s.last_count AS "lastCount", s.created_at AS "createdAt",
              (SELECT count(*)::int FROM watch_items i WHERE i.source_id = s.id AND i.status = 'new') AS "newCount",
              s.auto_add AS "autoAdd", s.configured, s.publication, s.speaker_from_channel AS "speakerFromChannel", s.speaker,
              s.category_id AS "categoryId", s.auto_category AS "autoCategory", s.audience, s.kids_bands AS "kidsBands", s.language,
              s.translate_to AS "translateTo", s.access, s.min_minutes AS "minMinutes", s.rights_confirmed AS "rightsConfirmed",
              s.gen_quiz AS "genQuiz", s.gen_practice AS "genPractice", s.gen_publication AS "genPublication"
       FROM watch_sources s ORDER BY s.created_at DESC`);
    return { sources: rows, intervalHours: await getNumber('watch_interval_hours') };
  });

  app.post('/admin/watch', { ...adminOnly, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = addSchema.parse(req.body);
    const platform = watchPlatform(b.url);
    if (!platform) return reply.code(400).send({ error: 'Adresse YouTube, Dailymotion ou Vimeo attendue (chaîne, compte, playlist ou album)' });
    const n = await pool.query('SELECT count(*)::int AS n FROM watch_sources');
    if (n.rows[0].n >= 100) return reply.code(400).send({ error: 'Cent sources suivies au maximum' });
    try {
      const { rows } = await pool.query(
        `INSERT INTO watch_sources(url, platform, label, check_requested, created_by) VALUES ($1, $2, $3, true, $4) RETURNING id`,
        [b.url, platform, b.label, req.user.sub]);
      req.auditSummary = `Veille : source ajoutée (${platform}) ${b.url}`;
      return reply.code(201).send({ id: rows[0].id });
    } catch (err) {
      if (err.code === '23505') return reply.code(409).send({ error: 'Cette source est déjà suivie' });
      throw err;
    }
  });

  app.patch('/admin/watch/:id', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = patchSchema.parse(req.body);
    const { rowCount } = await pool.query(
      'UPDATE watch_sources SET active = COALESCE($2, active), label = COALESCE($3, label) WHERE id = $1', [id, b.active ?? null, b.label ?? null]);
    if (!rowCount) return reply.code(404).send({ error: 'Source introuvable' });
    req.auditSummary = `Veille : source ${b.active === undefined ? 'renommée' : b.active ? 'reprise' : 'mise en pause'}`;
    return { ok: true };
  });

  app.delete('/admin/watch/:id', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rowCount } = await pool.query('DELETE FROM watch_sources WHERE id = $1', [id]);
    if (!rowCount) return reply.code(404).send({ error: 'Source introuvable' });
    req.auditSummary = 'Veille : source supprimée';
    return reply.code(204).send();
  });

  // Réglages d'ajout (automatique ou groupé) d'une chaîne.
  app.put('/admin/watch/:id/settings', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = settingsSchema.parse(req.body);
    const bands = b.audience === 'adult' ? [] : [...new Set(b.kidsBands)];
    if (b.audience !== 'adult' && !bands.length) return reply.code(400).send({ error: "Choisissez au moins une tranche d'âge pour les vidéos Kids" });
    if (b.categoryId) {
      const cat = (await pool.query('SELECT catalogue_type FROM categories WHERE id = $1', [b.categoryId])).rows[0];
      if (!cat) return reply.code(400).send({ error: 'Catégorie inconnue' });
      if (cat.catalogue_type === 'kids' ? b.audience === 'adult' : b.audience === 'kids') {
        return reply.code(400).send({ error: 'Cette catégorie ne correspond pas au public choisi' });
      }
    }
    // L'activation fixe le point de départ ; les vidéos déjà en attente ne partent que par « Tout ajouter ».
    const { rows } = await pool.query(
      `UPDATE watch_sources SET configured = true,
              auto_since = CASE WHEN NOT $2 THEN NULL WHEN auto_add THEN auto_since ELSE now() END,
              auto_add = $2, publication = $3, speaker_from_channel = $4, speaker = $5, category_id = $6, auto_category = $7,
              audience = $8, kids_bands = $9, language = $10, translate_to = $11, access = $12, min_minutes = $13,
              rights_confirmed_at = CASE WHEN NOT $14 THEN NULL WHEN rights_confirmed THEN rights_confirmed_at ELSE now() END,
              rights_by = CASE WHEN NOT $14 THEN NULL WHEN rights_confirmed THEN rights_by ELSE $15::uuid END,
              rights_confirmed = $14, gen_quiz = $16, gen_practice = $17, gen_publication = $18
        WHERE id = $1 RETURNING COALESCE(NULLIF(label, ''), url) AS name`,
      [id, b.autoAdd, b.publication, b.speakerFromChannel, b.speaker, b.categoryId, b.autoCategory, b.audience, bands,
        b.language, b.rightsConfirmed ? [...new Set(b.translateTo)] : [], b.access, b.minMinutes, b.rightsConfirmed, req.user.sub, b.genQuiz, b.genPractice, b.genPublication]);
    if (!rows[0]) return reply.code(404).send({ error: 'Source introuvable' });
    req.auditSummary = `Veille : réglages de « ${rows[0].name.slice(0, 120)} » (ajout automatique ${b.autoAdd ? 'activé' : 'désactivé'}, `
      + `${b.publication === 'published' ? 'publication directe' : 'brouillon'}, droits ${b.rightsConfirmed ? 'attestés' : 'non attestés'})`;
    return { ok: true };
  });

  // « Tout ajouter » : les vidéos en attente d'une chaîne, avec ses réglages. 200 par appel.
  app.post('/admin/watch/:id/add-all', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const s = (await pool.query('SELECT * FROM watch_sources WHERE id = $1', [id])).rows[0];
    if (!s) return reply.code(404).send({ error: 'Source introuvable' });
    if (!s.configured) return reply.code(409).send({ error: "Enregistrez d'abord les réglages de cette chaîne" });
    const { rows } = await pool.query("SELECT id, duration FROM watch_items WHERE source_id = $1 AND status = 'new' ORDER BY found_at, id LIMIT 200", [id]);
    const out = { added: 0, already: 0, short: 0, failed: 0 };
    for (const it of rows) {
      if (tooShort(s.min_minutes, it.duration)) { out.short += 1; continue; } // reste « à examiner »
      try {
        const r = await addInTransaction(it.id, sourceOptions(s), req.user.sub, { from: ['new'] });
        if (r.status === 'added') out.added += 1; else if (r.status === 'already') out.already += 1;
      } catch (err) {
        req.log.warn(`Veille, tout ajouter (${it.id}) : ${err.message}`);
        out.failed += 1;
      }
    }
    req.auditSummary = `Veille : « tout ajouter » (${out.added} ajoutée(s))`;
    return out;
  });

  // Publier / repasser en brouillon des vidéos ajoutées par la veille (seulement celles-là).
  app.post('/admin/watch/items/publication', adminOnly, async (req) => {
    const b = publicationSchema.parse(req.body);
    const { rowCount } = await pool.query(
      `UPDATE talks SET publication = $2, publish_at = NULL
        WHERE publication <> $2 AND id IN (SELECT talk_id FROM watch_items WHERE id = ANY($1::uuid[]) AND status = 'added' AND talk_id IS NOT NULL)`,
      [b.ids, b.publication]);
    req.auditSummary = `Veille : ${rowCount} vidéo(s) ${b.publication === 'published' ? 'publiée(s)' : 'repassée(s) en brouillon'}`;
    return { changed: rowCount };
  });

  // « Vérifier maintenant » : le transcripteur la prend dans la minute.
  app.post('/admin/watch/:id/check', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rowCount } = await pool.query('UPDATE watch_sources SET check_requested = true, active = true WHERE id = $1', [id]);
    if (!rowCount) return reply.code(404).send({ error: 'Source introuvable' });
    req.auditSummary = 'Veille : vérification demandée';
    return reply.code(202).send({ ok: true });
  });

  app.get('/admin/watch/items', adminOnly, async (req) => {
    const q = itemsQuery.parse(req.query);
    const { rows } = await pool.query(
      `SELECT i.id, i.platform, i.video_id AS "videoId", i.title, i.duration, i.thumb, i.status, i.found_at AS "foundAt",
              i.talk_id AS "talkId", s.id AS "sourceId", COALESCE(NULLIF(s.label, ''), s.url) AS "sourceLabel",
              i.auto_added AS "autoAdded", i.skip_reason AS "skipReason", i.auto_error AS "autoError", t.publication
       FROM watch_items i JOIN watch_sources s ON s.id = i.source_id LEFT JOIN talks t ON t.id = i.talk_id
       WHERE i.status = $1 AND ($2::uuid IS NULL OR i.source_id = $2)
       ORDER BY i.found_at DESC, i.title LIMIT $3`, [q.status, q.sourceId ?? null, q.limit]);
    return rows;
  });

  app.post('/admin/watch/items/ignore', adminOnly, async (req) => {
    const { ids } = ignoreSchema.parse(req.body);
    const { rowCount } = await pool.query("UPDATE watch_items SET status = 'ignored', handled_at = now() WHERE id = ANY($1::uuid[]) AND status = 'new'", [ids]);
    req.auditSummary = `Veille : ${rowCount} vidéo(s) ignorée(s)`;
    return { ignored: rowCount };
  });

  // Remet une vidéo ignorée dans la liste à traiter.
  app.post('/admin/watch/items/:id/restore', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rowCount } = await pool.query("UPDATE watch_items SET status = 'new', handled_at = NULL WHERE id = $1 AND status = 'ignored'", [id]);
    if (!rowCount) return reply.code(404).send({ error: 'Vidéo introuvable' });
    return { ok: true };
  });

  // « Ajouter » : crée la vidéo (publiée, comme un import depuis une liste), avec l'attestation des droits.
  app.post('/admin/watch/items/:id/add', adminOnly, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = addItemSchema.parse(req.body);
    let r;
    try {
      r = await addInTransaction(id, { ...b, genPublish: b.genPublication === 'published', genPractice: b.genPractice && b.showAdults }, req.user.sub);
    } catch (err) {
      if (err.code === '23503') return reply.code(400).send({ error: 'Catégorie inconnue' });
      throw err;
    }
    if (r.status === 'gone') return reply.code(404).send({ error: 'Vidéo introuvable ou déjà traitée' });
    if (r.status === 'already') return reply.code(200).send({ talkId: r.talkId, already: true });
    req.auditSummary = `Veille : « ${r.title.slice(0, 120)} » ajoutée (${r.platform}${b.rightsConfirmed ? ', droits attestés' : ', sans transcription'})`;
    return reply.code(201).send({ talkId: r.talkId });
  });
}
