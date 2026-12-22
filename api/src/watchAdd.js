// Veille : ajout d'une vidéo repérée au catalogue. Une seule fonction pour les trois chemins (à la main, « tout ajouter »,
// automatique) : mêmes règles partout. Le contenu Kids ajouté reste caché aux enfants jusqu'à validation (déclencheurs 141).
import { pool } from './db.js';
import { baseLang } from './langs.js';
import { featureOn } from './features.js';
import { requestGeneration } from './aiAuto.js';

const EVERY_MS = 60 * 1000;

/** Réglages enregistrés d'une source (ligne de watch_sources) → options d'ajout. */
export function sourceOptions(s) {
  const kids = s.audience !== 'adult';
  return {
    speaker: (s.speaker_from_channel ? s.label : s.speaker).slice(0, 200),
    language: s.language,
    categoryId: s.category_id,
    autoCategory: s.auto_category,
    access: s.access,
    publication: s.publication,
    kidsBands: kids ? s.kids_bands : [],
    showAdults: s.audience !== 'kids',
    translateTo: s.translate_to,
    rightsConfirmed: s.rights_confirmed,
    genQuiz: s.gen_quiz,
    genPractice: s.gen_practice && s.audience !== 'kids', // pas d'écran « actions » dans l'espace enfants
    genPublish: s.gen_publication === 'published',
  };
}

/** Durée minimale de la source : true = vidéo trop courte, null = durée inconnue (à décider à la main). */
export function tooShort(minMinutes, duration) {
  if (!minMinutes) return false;
  if (!duration) return null;
  return duration < minMinutes * 60;
}

/**
 * Ajoute la vidéo repérée `itemId`. À appeler DANS une transaction. Renvoie
 * { status: 'gone' } (introuvable ou déjà traitée), { status: 'already', talkId } (déjà au catalogue : rattachée)
 * ou { status: 'added', talkId, title, platform }.
 */
export async function addWatchItem(client, itemId, o, userId, { auto = false, from = ['new', 'ignored'] } = {}) {
  const it = (await client.query('SELECT * FROM watch_items WHERE id = $1 AND status = ANY($2::text[]) FOR UPDATE', [itemId, from])).rows[0];
  if (!it) return { status: 'gone' };
  const dup = (await client.query('SELECT id FROM talks WHERE source = $1 AND video_ref = $2 LIMIT 1', [it.platform, it.video_id])).rows[0];
  if (dup) {
    await client.query("UPDATE watch_items SET status = 'added', talk_id = $2, handled_at = now() WHERE id = $1", [itemId, dup.id]);
    return { status: 'already', talkId: dup.id };
  }
  // Une catégorie Kids n'est jamais la catégorie principale (même règle que les catégories automatiques).
  let main = o.categoryId ?? null;
  let extra = null;
  if (main) {
    const cat = (await client.query('SELECT catalogue_type FROM categories WHERE id = $1', [main])).rows[0];
    if (cat?.catalogue_type === 'kids') { extra = main; main = null; }
  }
  const { rows } = await client.query(
    `INSERT INTO talks(organizer_id, title, speaker, language, category_id, access, source, video_ref, video_status,
                       transcript_status, rights_confirmed, duration_seconds, external_thumb, publication, kids_bands, show_adults)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ready', $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
    [userId, it.title || it.video_id, o.speaker || '', o.language, main, o.access, it.platform, it.video_id,
      o.rightsConfirmed ? 'pending' : 'unavailable', o.rightsConfirmed, it.duration ?? null, it.thumb ?? null,
      o.publication || 'published', o.kidsBands || [], o.showAdults ?? true]);
  const talkId = rows[0].id;
  if (extra) await client.query('INSERT INTO talk_categories(talk_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [talkId, extra]);
  const langs = [...new Set(o.translateTo || [])].filter((l) => l !== baseLang(o.language));
  if (o.rightsConfirmed && langs.length) {
    await client.query('INSERT INTO transcript_translations(talk_id, lang) SELECT $1, unnest($2::text[])', [talkId, langs]);
  }
  // Catégories automatiques : dans 20 minutes, le temps que la description et les sous-titres arrivent (comme les imports).
  if (o.autoCategory) {
    await client.query('SAVEPOINT watch_autocat');
    try {
      await client.query(`INSERT INTO category_jobs(talk_id, lang, status, apply_now, created_at)
                          VALUES ($1, $2, 'pending', true, now() + interval '20 minutes') ON CONFLICT (talk_id) DO NOTHING`, [talkId, o.language]);
    } catch { await client.query('ROLLBACK TO SAVEPOINT watch_autocat'); } // module Catégories automatiques absent
  }
  // Quiz et actions : demandés dès que la transcription sera prête (il faut donc l'accord de l'auteur).
  if (o.rightsConfirmed && o.genQuiz) await requestGeneration(client, talkId, 'quiz', !!o.genPublish);
  if (o.rightsConfirmed && o.genPractice) await requestGeneration(client, talkId, 'practice', !!o.genPublish);
  await client.query("UPDATE watch_items SET status = 'added', talk_id = $2, handled_at = now(), auto_added = $3, auto_error = '' WHERE id = $1", [itemId, talkId, auto]);
  return { status: 'added', talkId, title: it.title || it.video_id, platform: it.platform };
}

/** Une transaction par vidéo : un échec n'annule pas les autres. */
export async function addInTransaction(itemId, o, userId, opts) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await addWatchItem(client, itemId, o, userId, opts);
    await client.query('COMMIT');
    return r;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Ajoute les nouveautés des sources en ajout automatique (trouvées depuis son activation). Renvoie le nombre ajouté. */
export async function runWatchAuto(log, limit = 50) {
  if (!(await featureOn('watch'))) return 0;
  const { rows } = await pool.query(
    `SELECT i.id AS item_id, i.duration, s.*
       FROM watch_items i JOIN watch_sources s ON s.id = i.source_id
      WHERE i.status = 'new' AND i.skip_reason = '' AND i.auto_error = ''
        AND s.auto_add AND s.active AND i.found_at >= s.auto_since
        AND (s.min_minutes = 0 OR i.duration > 0)
      ORDER BY i.found_at LIMIT $1`, [limit]);
  let added = 0;
  for (const s of rows) {
    try {
      if (tooShort(s.min_minutes, s.duration)) {
        await pool.query("UPDATE watch_items SET status = 'ignored', skip_reason = 'short', handled_at = now() WHERE id = $1 AND status = 'new'", [s.item_id]);
        continue;
      }
      // La vidéo est au nom de l'administrateur qui a créé la source (ou, à défaut, du premier administrateur).
      const owner = s.created_by
        || (await pool.query("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1")).rows[0]?.id;
      const r = await addInTransaction(s.item_id, sourceOptions(s), owner, { auto: true, from: ['new'] });
      if (r.status === 'added') added += 1;
    } catch (err) {
      log?.warn(`Veille automatique (${s.item_id}) : ${err.message}`);
      await pool.query('UPDATE watch_items SET auto_error = $2 WHERE id = $1', [s.item_id, String(err.message).slice(0, 300)]).catch(() => {});
    }
  }
  if (added) log?.info(`Veille automatique : ${added} vidéo(s) ajoutée(s)`);
  return added;
}

export function startWatchAuto(log, everyMs = EVERY_MS) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await runWatchAuto(log); } catch (err) { log?.warn(`Veille automatique : ${err.message}`); } finally { running = false; }
  };
  setTimeout(tick, 20000).unref();
  return setInterval(tick, everyMs).unref();
}
