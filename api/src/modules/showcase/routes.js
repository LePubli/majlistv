// Vitrine visiteur (étape E1) : une vraie vidéo, tirée au hasard parmi les plus vues, avec une vraie question de son quiz.
// GET /showcase est public. Il ne renvoie jamais la bonne réponse : le visiteur répond via POST /showcase/answer
// (une seule question, celle qui lui a été proposée ; rien n'est enregistré). Le quiz complet (POST /talks/:id/quiz/submit)
// exige une réponse à TOUTES les questions pour ne pas livrer les bonnes réponses par un envoi partiel.
import { SERIES_POSTER, posterOfRow } from '../../talkCards.js';
import { z } from 'zod';
import { pool } from '../../db.js';
import { presignGet } from '../../storage.js';
import { visibleSql } from '../../visibility.js';
import { adultSql } from '../../taxonomy.js';
import { getNumber } from '../../settings.js';
import * as ext from '../../ext.js'; // quiz : point d'extension « talk.quiz »

const TOP = 8;      // le tirage se fait parmi les 8 vidéos les plus vues qui ont un quiz
const WINDOW = 90;  // « les plus vues » = les 90 derniers jours (lectures comptent triple)
const clip = (s, n) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };

export default async function showcaseRoutes(app) {
  app.get('/showcase', async (req) => {
    const lang = String(req.query?.lang || 'fr').split('-')[0].slice(0, 8);
    const min = await getNumber('quiz_min_questions');
    // Vidéos prêtes, publiques, adultes, avec assez de questions validées ; classées par audience récente.
    const { rows } = await pool.query(
      `SELECT t.id, t.title, t.speaker, t.source, t.video_ref, t.access, t.level, t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key, t.description,
              COALESCE(p.score, 0) AS score
         FROM talks t
         LEFT JOIN (SELECT talk_id, sum(plays * 3 + views)::int AS score FROM stat_talk_daily
                     WHERE audience = 'web' AND day >= current_date - $2::int GROUP BY talk_id) p ON p.talk_id = t.id
        WHERE t.video_status = 'ready' AND ${visibleSql('t')} AND ${adultSql('t')}
          AND (SELECT count(*) FROM quiz_questions q WHERE q.talk_id = t.id AND q.status = 'approved') >= $1
        ORDER BY COALESCE(p.score, 0) DESC, COALESCE(t.publish_at, t.created_at) DESC LIMIT 30`, [min, WINDOW]);
    // Le quiz doit aussi être proposé au public (réglage de la vidéo, fonction Quiz allumée).
    const ok = [];
    for (const r of rows) { if (ok.length >= TOP) break; if ((await ext.call('talk.quiz', { available: false, count: 0 }, r.id)).available) ok.push(r); }
    if (!ok.length) return { available: false };
    const talk = ok[Math.floor(Math.random() * ok.length)];

    const qs = (await pool.query(
      `SELECT id, question, options, chapter_title FROM quiz_questions WHERE talk_id = $1 AND status = 'approved'
        ORDER BY evidence_ms NULLS LAST, created_at, id`, [talk.id])).rows;
    const q = qs[Math.floor(Math.random() * qs.length)];

    const ins = (await pool.query("SELECT lang, summary, chapters FROM talk_insights WHERE talk_id = $1 AND status = 'ready' ORDER BY lang", [talk.id])).rows;
    const row = ins.find((r) => r.lang === lang) || ins.find((r) => r.lang === 'fr') || ins[0] || null;
    const chapters = Array.isArray(row?.chapters) ? row.chapters : [];
    const out = {
      available: true,
      talk: {
        id: talk.id, title: talk.title, speaker: talk.speaker, source: talk.source, video_ref: talk.source === 'upload' ? undefined : talk.video_ref, access: talk.access, level: talk.level, durationSeconds: talk.durationSeconds,
        posterUrl: await posterOfRow(talk),
        summary: clip(row?.summary || talk.description, 220),
      },
      // Les chapitres d'une vidéo réservée aux abonnés restent cachés (comme l'aperçu gratuit) : on n'annonce que leur nombre.
      chapters: talk.access === 'free' ? chapters.slice(0, 4).map((c) => ({ ms: c.ms, title: c.title })) : [],
      chapterCount: chapters.length,
      quizCount: qs.length,
      question: { id: q.id, question: q.question, options: q.options },
    };
    return out;
  });

  // Correction d'UNE question proposée par la vitrine. Seules les questions validées d'une vidéo que la vitrine pourrait afficher
  // (prête, visible, adulte, quiz proposé au public) sont corrigées : ce n'est pas une porte d'entrée vers le quiz des autres vidéos.
  const answerBody = z.object({ questionId: z.guid(), index: z.number().int().min(0).max(3) });
  app.post('/showcase/answer', async (req, reply) => {
    const b = answerBody.parse(req.body ?? {});
    const q = (await pool.query(
      `SELECT q.id, q.talk_id, q.correct_index, q.explanation, q.evidence_ms, q.chapter_title
         FROM quiz_questions q JOIN talks t ON t.id = q.talk_id
        WHERE q.id = $1 AND q.status = 'approved' AND t.video_status = 'ready' AND ${visibleSql('t')} AND ${adultSql('t')}`, [b.questionId])).rows[0];
    if (!q || !(await ext.call('talk.quiz', { available: false, count: 0 }, q.talk_id)).available) return reply.code(404).send({ error: 'Question introuvable' });
    return { saved: false, result: { questionId: q.id, chosen: b.index, correct: b.index === q.correct_index, correctIndex: q.correct_index, explanation: q.explanation, evidenceMs: q.evidence_ms, chapterTitle: q.chapter_title } };
  });
}
