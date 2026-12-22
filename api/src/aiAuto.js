// Quiz et « Passer à l'action » automatiques (veille et rattrapage). La file ai_auto attend que la transcription soit prête,
// demande la génération au service translator (quelques vidéos à la fois, pour que les demandes faites à la main ne
// patientent pas derrière un gros rattrapage), puis valide les propositions si la publication automatique a été choisie.
// Les garde-fous de génération (passage cité mot pour mot, filtre des citations religieuses) restent ceux du translator.
import { pool } from './db.js';
import { featureOn } from './features.js';
import { getNumber } from './settings.js';

const EVERY_MS = 30 * 1000;
const IN_FLIGHT = 3; // demandes automatiques en cours en même temps, par type

export const KINDS = ['quiz', 'practice'];
const T = {
  quiz: { jobs: 'quiz_jobs', items: 'quiz_questions', count: 'quiz_generate_count' },
  practice: { jobs: 'practice_jobs', items: 'practice_suggestions', count: 'practice_generate_count' },
};

/** Inscrit une vidéo dans la file. Une demande terminée ou en échec est relancée ; une demande en cours est laissée. */
export async function requestGeneration(db, talkId, kind, publish) {
  const { rowCount } = await db.query(
    `INSERT INTO ai_auto(talk_id, kind, publish) VALUES ($1, $2, $3)
     ON CONFLICT (talk_id, kind) DO UPDATE SET publish = EXCLUDED.publish, status = 'waiting', error = '', produced = 0, approved = 0,
       created_at = now(), updated_at = now()
     WHERE ai_auto.status IN ('done', 'failed')`, [talkId, kind, publish]);
  return rowCount > 0;
}

/** Valide les propositions de l'IA d'une vidéo. Mêmes conditions qu'une validation à la main (explication, minute, plafond). */
async function approve(talkId, kind) {
  if (kind === 'practice') {
    const r = await pool.query(
      `UPDATE practice_suggestions SET status = 'approved', reviewed_at = now(), updated_at = now()
        WHERE talk_id = $1 AND origin = 'ai' AND status = 'draft' AND evidence_ms IS NOT NULL`, [talkId]);
    return r.rowCount;
  }
  const max = await getNumber('quiz_max_questions');
  const r = await pool.query(
    `UPDATE quiz_questions SET status = 'approved', reviewed_at = now(), updated_at = now()
      WHERE id IN (SELECT id FROM quiz_questions
                    WHERE talk_id = $1 AND origin = 'ai' AND status = 'draft' AND evidence_ms IS NOT NULL AND btrim(explanation) <> ''
                    ORDER BY evidence_ms, created_at, id
                    LIMIT GREATEST($2 - (SELECT count(*) FROM quiz_questions WHERE talk_id = $1 AND status = 'approved'), 0))`,
    [talkId, max]);
  return r.rowCount;
}

const close = (talkId, kind, status, { produced = 0, approved = 0, error = '' } = {}) => pool.query(
  'UPDATE ai_auto SET status = $3, produced = $4, approved = $5, error = $6, updated_at = now() WHERE talk_id = $1 AND kind = $2',
  [talkId, kind, status, produced, approved, String(error).slice(0, 300)]);

/** Demandes parties au translator : celles qui sont terminées sont validées (si demandé) et closes. */
async function collect(kind) {
  const { rows } = await pool.query(
    `SELECT a.talk_id, a.publish, j.status, j.produced, j.error FROM ai_auto a LEFT JOIN ${T[kind].jobs} j ON j.talk_id = a.talk_id
      WHERE a.kind = $1 AND a.status = 'queued' AND (j.talk_id IS NULL OR j.status IN ('ready', 'failed'))`, [kind]);
  for (const r of rows) {
    if (r.status === 'ready') {
      const approved = r.publish ? await approve(r.talk_id, kind) : 0;
      await close(r.talk_id, kind, 'done', { produced: r.produced, approved });
    } else {
      await close(r.talk_id, kind, 'failed', { error: r.error || 'Demande de génération disparue' });
    }
  }
  return rows.length;
}

/** Envoie au translator les vidéos dont la transcription (et le résumé, s'il est en cours) est prête. */
async function enqueue(kind) {
  const { jobs, items, count } = T[kind];
  const busy = (await pool.query("SELECT count(*)::int AS n FROM ai_auto WHERE kind = $1 AND status = 'queued'", [kind])).rows[0].n;
  if (busy >= IN_FLIGHT) return 0;
  const { rows } = await pool.query(
    `SELECT a.talk_id, COALESCE(NULLIF(t.transcript_language, ''), t.language) AS lang,
            EXISTS (SELECT 1 FROM ${items} x WHERE x.talk_id = a.talk_id AND x.status IN ('draft', 'approved')) AS has_items,
            EXISTS (SELECT 1 FROM ${jobs} j WHERE j.talk_id = a.talk_id AND j.status IN ('pending', 'processing')) AS running
       FROM ai_auto a JOIN talks t ON t.id = a.talk_id
      WHERE a.kind = $1 AND a.status = 'waiting' AND t.transcript_status = 'ready'
        AND NOT EXISTS (SELECT 1 FROM talk_insights i WHERE i.talk_id = a.talk_id AND i.status IN ('pending', 'processing'))
      ORDER BY a.created_at LIMIT $2`, [kind, IN_FLIGHT - busy]);
  const wanted = await getNumber(count);
  let sent = 0;
  for (const r of rows) {
    // Déjà des propositions (saisies ou générées à la main) : on n'y touche pas.
    if (r.has_items && !r.running) { await close(r.talk_id, kind, 'done'); continue; }
    if (!r.running) {
      await pool.query(
        `INSERT INTO ${jobs}(talk_id, lang, status, wanted) VALUES ($1, $2, 'pending', $3)
         ON CONFLICT (talk_id) DO UPDATE SET lang = EXCLUDED.lang, status = 'pending', wanted = EXCLUDED.wanted, produced = 0, dropped = 0,
           error = NULL, attempts = 0, created_at = now(), updated_at = now()`, [r.talk_id, r.lang, wanted]);
    }
    await pool.query("UPDATE ai_auto SET status = 'queued', updated_at = now() WHERE talk_id = $1 AND kind = $2", [r.talk_id, kind]);
    sent += 1;
  }
  return sent;
}

export async function runAiAuto() {
  for (const kind of KINDS) {
    if (!(await featureOn(kind))) continue; // fonction coupée : les demandes attendent
    await collect(kind);
    await enqueue(kind);
  }
}

export function startAiAuto(log, everyMs = EVERY_MS) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await runAiAuto(); } catch (err) { log?.warn(`Quiz et actions automatiques : ${err.message}`); } finally { running = false; }
  };
  setTimeout(tick, 25000).unref();
  return setInterval(tick, everyMs).unref();
}
