// Bibliothèque personnelle : reprise de lecture ("Continuer à regarder").
import { z } from 'zod';
import { visibleSql } from '../visibility.js';
import { pool } from '../db.js';
import { presignGet } from '../storage.js';
import { getSetting, getNumber, isOn } from '../settings.js';
import { hasLearningTier, hasActiveSubscription } from '../access.js';
import * as ext from '../ext.js'; // étape M3a : séries et rémunération fournies par leurs modules
import { posterOfRow, SERIES_POSTER } from '../talkCards.js';
import { dueTalks, upcoming, reminderOfTheDay } from '../revision.js';

const idSchema = z.object({ id: z.guid() });
const progressSchema = z.object({
  positionMs: z.number().int().min(0).max(86_400_000),
  durationMs: z.number().int().min(0).max(86_400_000).default(0),
  // Étape S1 (doublage) : langue de l'audio écouté — « orig » (audio d'origine, par défaut) ou « fr » (version française).
  audioLang: z.enum(['orig', 'fr']).default('orig'),
});

// Une vidéo est "terminée" quand il reste moins de 5 % (ou 30 s) à lire.
const isCompleted = (pos, dur) => dur > 0 && pos >= Math.min(dur * 0.95, dur - 30_000);
// En dessous de ce seuil, ce n'est pas une vraie reprise (évite "Reprendre à 0:02").
const MIN_RESUME_MS = 5000;

const CARD = `t.id, t.title, t.speaker, t.language, t.access, t.source, t.video_ref, c.name AS category, c.tr AS "categoryTr", (SELECT slug FROM formats WHERE id = t.format_id) AS format, 
  t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key, left(regexp_replace(t.description, '\\s+', ' ', 'g'), 170) AS summary`;

async function cards(rows) {
  for (const r of rows) {
    r.posterUrl = await posterOfRow(r);
    delete r.poster_key;
    delete r.external_thumb;
    delete r.series_poster_key;
    if (r.source === 'upload') delete r.video_ref; // clé de stockage interne
  }
  return rows;
}

export default async function libraryRoutes(app) {
  const auth = { preHandler: app.authenticate };

  // Favoris : module « favorites » (api/src/modules/favorites), étape M2.

  // --- Reprise de lecture ---
  // Enregistre la position (appelé toutes les ~10 s pendant la lecture). Ignoré si la vidéo n'existe plus.
  app.put('/me/progress/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { positionMs, durationMs, audioLang } = progressSchema.parse(req.body);
    const talk = await pool.query('SELECT duration_seconds, speaker FROM talks WHERE id = $1', [id]);
    if (!talk.rowCount) return reply.code(404).send({ error: 'Vidéo introuvable' });
    // La durée connue du serveur fait foi (le navigateur peut envoyer 0 pendant le chargement).
    const dur = durationMs || Math.round((talk.rows[0].duration_seconds || 0) * 1000);
    const pos = dur ? Math.min(positionMs, dur) : positionMs;
    // Étape D : temps de visionnage crédité à la chaîne (sans effet si la rémunération est désactivée).
    const prev = (await pool.query('SELECT position_ms, updated_at FROM watch_progress WHERE user_id = $1 AND talk_id = $2', [req.user.sub, id])).rows[0];
    await ext.emit('watch.progress', { userId: req.user.sub, talkId: id, speaker: talk.rows[0].speaker, positionMs: pos, prev, paid: prev ? await hasActiveSubscription(req.user.sub) : false, audioLang }).catch((e) => req.log.warn(`Crédit de visionnage : ${e.message}`));
    await pool.query(
      `INSERT INTO watch_progress(user_id, talk_id, position_ms, duration_ms, completed, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (user_id, talk_id) DO UPDATE
         SET position_ms = EXCLUDED.position_ms, duration_ms = EXCLUDED.duration_ms, completed = EXCLUDED.completed, updated_at = now()`,
      [req.user.sub, id, pos, dur, isCompleted(pos, dur)]
    );
    return reply.code(204).send();
  });

  // Avancement de vidéos données, pour les cartes du thème Premium : GET /me/progress?ids=<uuid>,<uuid>… (100 au plus).
  // Ne renvoie que les vidéos du membre vraiment commencées (au-delà de la reprise minimale) ou terminées : { talkId, pct 0–100, done }.
  app.get('/me/progress', auth, async (req, reply) => {
    const { ids } = z.object({ ids: z.string().max(4000) }).parse(req.query);
    const list = [...new Set(ids.split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 100);
    if (!list.every((x) => z.guid().safeParse(x).success)) return reply.code(400).send({ error: 'Liste de vidéos invalide' });
    if (!list.length) return [];
    const { rows } = await pool.query(
      `SELECT talk_id AS "talkId", position_ms, duration_ms, completed FROM watch_progress
        WHERE user_id = $1 AND talk_id = ANY($2::uuid[]) AND (completed OR position_ms >= $3)`, [req.user.sub, list, MIN_RESUME_MS]);
    return rows.map((r) => ({ talkId: r.talkId, done: r.completed, pct: r.completed ? 100 : r.duration_ms > 0 ? Math.min(99, Math.floor((r.position_ms / r.duration_ms) * 100)) : 0 }));
  });

  app.delete('/me/progress/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    await pool.query('DELETE FROM watch_progress WHERE user_id = $1 AND talk_id = $2', [req.user.sub, id]);
    return reply.code(204).send();
  });

  // "Continuer à regarder" : vidéos commencées et non terminées, la plus récente d'abord.
  // Les épisodes de série portent leur place (`series`), et l'épisode qui suit un épisode terminé est proposé (`nextUp`).
  app.get('/me/continue', auth, async (req) => {
    const { rows } = await pool.query(
      `SELECT ${CARD}, p.position_ms AS "positionMs", p.duration_ms AS "durationMs", p.updated_at AS "watchedAt"
       FROM watch_progress p JOIN talks t ON t.id = p.talk_id LEFT JOIN category_names c ON c.id = t.category_id
       WHERE p.user_id = $1 AND NOT p.completed AND p.position_ms >= $2 AND t.video_status = 'ready' AND ${visibleSql('t')}
       ORDER BY p.updated_at DESC LIMIT 12`,
      [req.user.sub, MIN_RESUME_MS]
    );
    const nexts = await ext.call('series.nextUp', [], req.user.sub, MIN_RESUME_MS);
    if (nexts.length) {
      const have = new Set(rows.map((r) => r.id));
      const ids = nexts.map((n) => n.talkId).filter((id) => !have.has(id));
      const more = ids.length ? (await pool.query(
        `SELECT ${CARD} FROM talks t LEFT JOIN category_names c ON c.id = t.category_id WHERE t.id = ANY($1)`, [ids])).rows : [];
      const when = new Map(nexts.map((n) => [n.talkId, n.watchedAt]));
      for (const m of more) rows.push({ ...m, positionMs: 0, durationMs: 0, watchedAt: when.get(m.id), nextUp: true });
      rows.sort((x, y) => new Date(y.watchedAt) - new Date(x.watchedAt));
      rows.length = Math.min(rows.length, 12);
    }
    const labels = await ext.call('series.episodeLabels', () => new Map(), rows.map((r) => r.id));
    for (const r of rows) r.series = labels.get(r.id) || null;
    return cards(rows);
  });

  // « Quiz à rattraper » : vidéos terminées dont le quiz n'est pas encore validé (jamais tenté : « à passer », tenté sans réussite : « à revoir »).
  app.get('/me/quiz/todo', auth, async (req) => {
    const enabledByDefault = isOn(await getSetting('quiz_default_enabled'));
    const min = await getNumber('quiz_min_questions');
    const { rows } = await pool.query(
      `SELECT ${CARD},
              (SELECT max(a.percent) FROM quiz_attempts a WHERE a.user_id = $1 AND a.talk_id = t.id) AS "bestPercent",
              EXISTS (SELECT 1 FROM quiz_attempts a WHERE a.user_id = $1 AND a.talk_id = t.id) AS attempted,
              GREATEST((SELECT max(a.created_at) FROM quiz_attempts a WHERE a.user_id = $1 AND a.talk_id = t.id),
                       (SELECT p.updated_at FROM watch_progress p WHERE p.user_id = $1 AND p.talk_id = t.id)) AS "since"
         FROM talks t LEFT JOIN category_names c ON c.id = t.category_id
        WHERE t.video_status = 'ready' AND ${visibleSql('t')}
          AND COALESCE(t.quiz_enabled, $2::boolean)
          AND (SELECT count(*) FROM quiz_questions q WHERE q.talk_id = t.id AND q.status = 'approved') >= $3
          AND NOT EXISTS (SELECT 1 FROM quiz_attempts a WHERE a.user_id = $1 AND a.talk_id = t.id AND a.passed)
          AND (EXISTS (SELECT 1 FROM watch_progress p WHERE p.user_id = $1 AND p.talk_id = t.id AND p.completed)
               OR EXISTS (SELECT 1 FROM quiz_attempts a WHERE a.user_id = $1 AND a.talk_id = t.id))
        ORDER BY "since" DESC NULLS LAST LIMIT 12`, [req.user.sub, enabledByDefault, min]);
    for (const r of rows) r.quizState = r.attempted ? 'retry' : 'todo';
    const labels = await ext.call('series.episodeLabels', () => new Map(), rows.map((r) => r.id));
    for (const r of rows) r.series = labels.get(r.id) || null;
    return cards(rows);
  });

  // « À réviser aujourd'hui » (palier Apprentissage) : vidéos à échéance, rappel du jour, préférences d'e-mail.
  app.get('/me/revision', auth, async (req, reply) => {
    if (!(await hasLearningTier(req.user.sub))) return reply.code(403).send({ error: "Cette fonction fait partie de l'offre Mejliss Apprentissage", code: 'learning_required' });
    const { items, total } = await dueTalks(req.user.sub);
    let rows = [];
    if (items.length) {
      rows = (await pool.query(
        `SELECT ${CARD} FROM talks t LEFT JOIN category_names c ON c.id = t.category_id WHERE t.id = ANY($1::uuid[])`, [items.map((x) => x.id)])).rows;
      await cards(rows);
      const labels = await ext.call('series.episodeLabels', () => new Map(), rows.map((r) => r.id));
      const by = new Map(items.map((x) => [x.id, x]));
      for (const r of rows) { r.series = labels.get(r.id) || null; Object.assign(r, { revision: by.get(r.id) }); r.quizState = 'review'; }
      rows.sort((a, b) => items.findIndex((x) => x.id === a.id) - items.findIndex((x) => x.id === b.id));
    }
    const prefs = (await pool.query('SELECT daily_email FROM learning_prefs WHERE user_id = $1', [req.user.sub])).rows[0];
    return {
      items: rows, total, remaining: Math.max(0, total - rows.length),
      reminder: await reminderOfTheDay(req.user.sub), upcoming: await upcoming(req.user.sub),
      dailyEmail: prefs ? prefs.daily_email : true, emailEnabled: isOn(await getSetting('revision_email_enabled')),
    };
  });

  app.put('/me/learning/prefs', auth, async (req, reply) => {
    if (!(await hasLearningTier(req.user.sub))) return reply.code(403).send({ error: "Cette fonction fait partie de l'offre Mejliss Apprentissage", code: 'learning_required' });
    const { dailyEmail } = z.object({ dailyEmail: z.boolean() }).parse(req.body ?? {});
    await pool.query('INSERT INTO learning_prefs(user_id, daily_email) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET daily_email = $2', [req.user.sub, dailyEmail]);
    return { ok: true, dailyEmail };
  });
}
