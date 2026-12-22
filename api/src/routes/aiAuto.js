// Admin → Quiz et actions : où en sont les vidéos publiées, et rattrapage de celles à qui il manque un quiz ou des actions.
import { z } from 'zod';
import { pool } from '../db.js';
import { featureOn } from '../features.js';
import { visibleSql } from '../visibility.js';
import { KINDS, requestGeneration } from '../aiAuto.js';

const ITEMS = { quiz: 'quiz_questions', practice: 'practice_suggestions' };
const launchSchema = z.object({
  kinds: z.array(z.enum(KINDS)).min(1).max(KINDS.length),
  publication: z.enum(['draft', 'published']),
});
// Vidéo publiée ; les actions ne sont proposées qu'aux vidéos montrées aux adultes.
const scope = (kind) => `${visibleSql('t')}${kind === 'practice' ? ' AND t.show_adults' : ''}`;
const has = (kind, status) => `EXISTS (SELECT 1 FROM ${ITEMS[kind]} x WHERE x.talk_id = t.id AND x.status = '${status}')`;
const inQueue = (kind) => `EXISTS (SELECT 1 FROM ai_auto a WHERE a.talk_id = t.id AND a.kind = '${kind}' AND a.status IN ('waiting', 'queued'))
  OR EXISTS (SELECT 1 FROM ${kind === 'quiz' ? 'quiz_jobs' : 'practice_jobs'} j WHERE j.talk_id = t.id AND j.status IN ('pending', 'processing'))`;
const missing = (kind) => `${scope(kind)} AND NOT ${has(kind, 'approved')} AND NOT ${has(kind, 'draft')} AND NOT (${inQueue(kind)})`;

export default async function aiAutoRoutes(app) {
  const adminOnly = { preHandler: app.requireRole('admin') };

  app.get('/admin/ai-auto', adminOnly, async () => {
    const out = { kinds: {} };
    for (const kind of KINDS) {
      const { rows } = await pool.query(
        `SELECT count(*) FILTER (WHERE ${missing(kind)} AND t.transcript_status = 'ready')::int AS ready,
                count(*) FILTER (WHERE ${missing(kind)} AND t.transcript_status <> 'ready')::int AS "noTranscript",
                count(*) FILTER (WHERE ${scope(kind)} AND NOT ${has(kind, 'approved')} AND ${has(kind, 'draft')})::int AS "toReview",
                count(*) FILTER (WHERE ${scope(kind)} AND ${has(kind, 'approved')})::int AS published
           FROM talks t`);
      const q = await pool.query(
        `SELECT count(*) FILTER (WHERE status = 'waiting')::int AS waiting, count(*) FILTER (WHERE status = 'queued')::int AS running,
                count(*) FILTER (WHERE status = 'done' AND updated_at > now() - interval '24 hours')::int AS done,
                count(*) FILTER (WHERE status = 'failed')::int AS failed FROM ai_auto WHERE kind = $1`, [kind]);
      out.kinds[kind] = { enabled: await featureOn(kind), ...rows[0], queue: q.rows[0] };
    }
    out.noTranscript = (await pool.query(
      `SELECT t.id, t.title FROM talks t WHERE ${visibleSql('t')} AND t.transcript_status <> 'ready'
          AND ((${missing('quiz')}) OR (${missing('practice')})) ORDER BY t.created_at DESC LIMIT 100`)).rows;
    out.failed = (await pool.query(
      `SELECT a.talk_id AS id, a.kind, a.error, t.title FROM ai_auto a JOIN talks t ON t.id = a.talk_id
        WHERE a.status = 'failed' ORDER BY a.updated_at DESC LIMIT 50`)).rows;
    return out;
  });

  // Rattrapage : toutes les vidéos publiées, transcrites, qui n'ont ni proposition validée ni brouillon à relire.
  app.post('/admin/ai-auto', adminOnly, async (req) => {
    const b = launchSchema.parse(req.body);
    const queued = {};
    for (const kind of new Set(b.kinds)) {
      if (!(await featureOn(kind))) { queued[kind] = 0; continue; }
      const { rows } = await pool.query(
        `SELECT t.id FROM talks t WHERE ${missing(kind)} AND t.transcript_status = 'ready' ORDER BY t.created_at DESC, t.id`);
      let n = 0;
      for (const t of rows) if (await requestGeneration(pool, t.id, kind, b.publication === 'published')) n += 1;
      queued[kind] = n;
    }
    req.auditSummary = `Quiz et actions : rattrapage lancé (quiz ${queued.quiz ?? 0}, actions ${queued.practice ?? 0}, ${b.publication === 'published' ? 'publication automatique' : 'à valider'})`;
    return { queued };
  });

  // Annule ce qui n'est pas encore parti à la génération.
  app.delete('/admin/ai-auto/waiting', adminOnly, async (req) => {
    const { rowCount } = await pool.query("DELETE FROM ai_auto WHERE status = 'waiting'");
    req.auditSummary = `Quiz et actions : ${rowCount} demande(s) en attente annulée(s)`;
    return { cancelled: rowCount };
  });
}
