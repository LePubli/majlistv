// Mejliss Kids (étape 26.1) : profils enfants sous le compte du parent, code parental, espace enfant verrouillé.
//
// Parent (jeton normal)
//   GET    /me/kids                       état : profils, code défini ?, nombre de profils autorisés
//   PUT    /me/kids/pin                   définit ou change le code parental (4 chiffres)
//   POST   /me/kids/profiles              crée un profil (prénom, avatar, tranche d'âge)
//   PATCH  /me/kids/profiles/:id          modifie  ·  DELETE /me/kids/profiles/:id supprime
//   POST   /me/kids/profiles/:id/enter    entre dans l'espace enfant : renvoie un JETON ENFANT (12 h)
// Enfant (jeton enfant, routes marquées kidOk — le jeton est refusé partout ailleurs, et traité en visiteur sur les routes publiques)
//   GET  /kids/me · GET /kids/talks · PUT /kids/progress/:id · POST /kids/exit (code parental → jeton du parent)
import { z } from 'zod';
import { patchOf } from '../../zpatch.js';
import bcrypt from 'bcryptjs';
import { pool } from '../../db.js';
import { presignGet } from '../../storage.js';
import { posterOfRow, SERIES_POSTER } from '../../talkCards.js';
import { visibleSql } from '../../visibility.js';
import { hasActiveSubscription, hasLearningTier } from '../../access.js';
import { getNumber, getSetting, isOn } from '../../settings.js';
import { bandOkSql } from '../../taxonomy.js';
import { catalogSql, timeState, addPing, kidReport, MIN_LIMIT, MAX_LIMIT } from '../../kidsControl.js';
import { sendReportNow } from '../../kidsReportMailer.js';
import { pendingFor } from './pending.js';
import { gardenFor, gardenForParent, gardenStyle } from '../../kidGarden.js';
import { QUIZ_LANGS, kidQuizSql, kidQuizLang } from '../../kidQuizSql.js';
import { listForKid, playForKid, answerForKid, finishForKid, TQ_LANGS } from '../../kidTQuiz.js';
import { challengesForKid, claimChallenge } from '../../kidChallenges.js';
import { gamesForKid, gameForKid, playedGame } from '../../kidGames.js';
import { adventureForKid, saveAdventure, milestone, restartAdventure, MILESTONE_RE } from '../../kidAdventure.js';
import { voyageForKid, stepForKid, answerStep, arriveStep } from '../../kidVoyage.js';
import { starsOf, starTotal, awardBadges, recordKidAttempt, KID_BADGES, KID_QUESTIONS } from '../../kidsLearning.js';

export const BANDS = ['3-5', '6-8', '9-12', '13-15'];
export const AVATARS = ['lion', 'owl', 'fox', 'turtle', 'rabbit', 'bear', 'camel', 'star'];
const MAX_FAILS = 5, LOCK_MINUTES = 10;
const idSchema = z.object({ id: z.guid() });
const profileBody = z.object({
  name: z.string().trim().min(1).max(30),
  avatar: z.enum(AVATARS).default('lion'),
  band: z.enum(BANDS),
});
const pinSchema = z.string().regex(/^\d{4}$/, '4 chiffres');


// Une vidéo est-elle visible par ce profil ? (prête, publiée, marquée Kids, tranche d'âge compatible)
export async function kidCanSee(profile, talkId) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM talks t WHERE t.id = $1 AND t.video_status = 'ready' AND ${visibleSql('t')} AND ${bandOkSql('t', 2)} AND ${catalogSql('t', 3, 4)} AND kid_ok('talk', t.id)`,
    [talkId, profile.band, profile.id, profile.catalog_mode || 'all']);
  return rowCount > 0;
}

// Le quiz d'une vidéo se valide à part de la vidéo, LANGUE PAR LANGUE (verrou de validation, migrations 141 et 143) : voir kidQuizSql.js.
// Le quiz est-il proposé à l'enfant (au moins une langue validée avec assez de questions) ?
const kidHasQuizSql = (T, minQ) => `EXISTS (SELECT 1 FROM kid_reviews kr_ WHERE kr_.kind = 'quiz' AND kr_.item_id = ${T} AND kr_.status <> 'pending'
  AND (SELECT count(*) FROM (${kidQuizSql(T, 'kr_.lang')}) x_) >= ${minQ})`;

// Le parent peut-il utiliser Kids ? Abonnement en cours (Mejliss ou Apprentissage) ou compte administrateur.
export async function parentAllowed(userId, role) {
  return role === 'admin' || (await hasActiveSubscription(userId)) || (await hasLearningTier(userId));
}
// 0 (réglage) = pas de plafond. On renvoie alors un grand nombre pour que les anciennes versions de l'appli ne se croient pas « pleines ».
const UNLIMITED = 1000;
async function profileLimit(userId) {
  const n = (await hasLearningTier(userId)) ? await getNumber('kids_max_learning') : await getNumber('kids_max_standard');
  return n > 0 ? n : UNLIMITED;
}

const shape = (p) => ({ id: p.id, name: p.name, avatar: p.avatar, band: p.band });

// Vérifie le code parental avec blocage temporaire après 5 erreurs. Renvoie { ok, locked, minutes }.
async function checkPin(userId, code) {
  const u = (await pool.query('SELECT kids_pin_hash, kids_pin_fails, kids_pin_locked_until FROM users WHERE id = $1', [userId])).rows[0];
  if (!u?.kids_pin_hash) return { ok: false, noPin: true };
  if (u.kids_pin_locked_until && new Date(u.kids_pin_locked_until) > new Date()) {
    return { ok: false, locked: true, minutes: Math.max(1, Math.ceil((new Date(u.kids_pin_locked_until) - Date.now()) / 60000)) };
  }
  if (typeof code === 'string' && await bcrypt.compare(code, u.kids_pin_hash)) {
    await pool.query('UPDATE users SET kids_pin_fails = 0, kids_pin_locked_until = NULL WHERE id = $1', [userId]);
    return { ok: true };
  }
  const fails = u.kids_pin_fails + 1;
  if (fails >= MAX_FAILS) {
    await pool.query(`UPDATE users SET kids_pin_fails = 0, kids_pin_locked_until = now() + interval '${LOCK_MINUTES} minutes' WHERE id = $1`, [userId]);
    return { ok: false, locked: true, minutes: LOCK_MINUTES };
  }
  await pool.query('UPDATE users SET kids_pin_fails = $2 WHERE id = $1', [userId, fails]);
  return { ok: false, left: MAX_FAILS - fails };
}

export default async function kidsRoutes(app) {
  const auth = { preHandler: app.authenticate };
  const kidAuth = { preHandler: app.authenticate, config: { kidOk: true } };
  const off = async (reply) => (isOn(await getSetting('kids_enabled')) ? null : reply.code(404).send({ error: 'Espace Kids indisponible' }));

  // ------------------------------------------------------------------ Parent
  app.get('/me/kids', auth, async (req, reply) => {
    if (await off(reply)) return;
    const [profiles, u, allowed, max] = await Promise.all([
      pool.query('SELECT * FROM kid_profiles WHERE user_id = $1 ORDER BY created_at', [req.user.account]),
      pool.query('SELECT kids_pin_hash IS NOT NULL AS has_pin, kids_pin_locked_until, kids_report_email, kids_pending_email FROM users WHERE id = $1', [req.user.account]),
      parentAllowed(req.user.account, req.user.role),
      profileLimit(req.user.account),
    ]);
    return { allowed, hasPin: u.rows[0].has_pin, max, learning: await hasLearningTier(req.user.account), reportEmail: u.rows[0].kids_report_email, pendingEmail: u.rows[0].kids_pending_email, pending: await pendingFor(req.user.account), profiles: profiles.rows.map((x) => ({ ...shape(x), dailyLimitMin: x.daily_limit_min, catalogMode: x.catalog_mode })), bands: BANDS, avatars: AVATARS };
  });

  // Étape B5 — validations en attente (pastille du menu, bandeau de l'espace Kids) et choix de l'e-mail quotidien.
  app.get('/me/kids/pending', auth, async (req, reply) => {
    if (await off(reply)) return;
    return pendingFor(req.user.account);
  });
  app.put('/me/kids/pending-prefs', auth, async (req, reply) => {
    if (await off(reply)) return;
    const { email } = z.object({ email: z.boolean() }).parse(req.body ?? {});
    await pool.query('UPDATE users SET kids_pending_email = $2 WHERE id = $1', [req.user.account, email]);
    return { email };
  });

  // Définir le code (première fois) ou le changer (l'ancien code est exigé).
  app.put('/me/kids/pin', auth, async (req, reply) => {
    if (await off(reply)) return;
    const b = z.object({ code: pinSchema, current: z.string().max(10).optional() }).parse(req.body ?? {});
    const has = (await pool.query('SELECT kids_pin_hash IS NOT NULL AS x FROM users WHERE id = $1', [req.user.account])).rows[0].x;
    if (has) {
      const c = await checkPin(req.user.account, b.current);
      if (!c.ok) return reply.code(403).send({ error: c.locked ? `Trop d'essais : réessayez dans ${c.minutes} min` : 'Code parental actuel incorrect', code: c.locked ? 'locked' : 'bad_pin' });
    }
    await pool.query('UPDATE users SET kids_pin_hash = $2, kids_pin_fails = 0, kids_pin_locked_until = NULL WHERE id = $1', [req.user.account, await bcrypt.hash(b.code, 10)]);
    return { ok: true };
  });

  app.post('/me/kids/profiles', auth, async (req, reply) => {
    if (await off(reply)) return;
    const b = profileBody.parse(req.body ?? {});
    if (!(await parentAllowed(req.user.account, req.user.role))) return reply.code(403).send({ error: 'Un abonnement est nécessaire pour créer un profil enfant', code: 'subscription_required' });
    const [count, max] = [(await pool.query('SELECT count(*)::int AS n FROM kid_profiles WHERE user_id = $1', [req.user.account])).rows[0].n, await profileLimit(req.user.account)];
    if (count >= max) return reply.code(409).send({ error: `Votre abonnement permet ${max} profil${max > 1 ? 's' : ''} enfant${max > 1 ? 's' : ''}`, code: 'limit', max });
    try {
      const { rows } = await pool.query('INSERT INTO kid_profiles(user_id, name, avatar, band) VALUES ($1, $2, $3, $4) RETURNING *', [req.user.account, b.name, b.avatar, b.band]);
      return reply.code(201).send(shape(rows[0]));
    } catch (err) {
      if (err.code === '23505') return reply.code(409).send({ error: 'Un profil porte déjà ce prénom', code: 'duplicate' });
      throw err;
    }
  });

  app.patch('/me/kids/profiles/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = patchOf(profileBody).refine((x) => Object.keys(x).length > 0).parse(req.body ?? {});
    const cur = (await pool.query('SELECT * FROM kid_profiles WHERE id = $1 AND user_id = $2', [id, req.user.account])).rows[0];
    if (!cur) return reply.code(404).send({ error: 'Profil introuvable' });
    try {
      const { rows } = await pool.query('UPDATE kid_profiles SET name = $2, avatar = $3, band = $4 WHERE id = $1 RETURNING *',
        [id, b.name ?? cur.name, b.avatar ?? cur.avatar, b.band ?? cur.band]);
      return shape(rows[0]);
    } catch (err) {
      if (err.code === '23505') return reply.code(409).send({ error: 'Un profil porte déjà ce prénom', code: 'duplicate' });
      throw err;
    }
  });

  app.delete('/me/kids/profiles/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const { rowCount } = await pool.query('DELETE FROM kid_profiles WHERE id = $1 AND user_id = $2', [id, req.user.account]);
    return rowCount ? reply.code(204).send() : reply.code(404).send({ error: 'Profil introuvable' });
  });

  // Entrer dans l'espace enfant : le code parental doit exister (c'est lui qui permet d'en sortir).
  app.post('/me/kids/profiles/:id/enter', auth, async (req, reply) => {
    if (await off(reply)) return;
    const { id } = idSchema.parse(req.params);
    const p = (await pool.query('SELECT * FROM kid_profiles WHERE id = $1 AND user_id = $2', [id, req.user.account])).rows[0];
    if (!p) return reply.code(404).send({ error: 'Profil introuvable' });
    if (!(await parentAllowed(req.user.account, req.user.role))) return reply.code(403).send({ error: 'Abonnement nécessaire', code: 'subscription_required' });
    const has = (await pool.query('SELECT kids_pin_hash IS NOT NULL AS x FROM users WHERE id = $1', [req.user.account])).rows[0].x;
    if (!has) return reply.code(409).send({ error: "Définissez d'abord un code parental", code: 'pin_required' });
    const token = app.jwt.sign({ sub: req.user.account, kid: p.id, from: req.user.sub }, { expiresIn: '12h' });
    return { token, profile: shape(p) };
  });

  // ------------------------------------------------------------------ Enfant (jeton enfant)
  const ctx = async (req, reply) => {
    const c = await app.kidContext(req);
    if (!c) { reply.code(401).send({ error: 'Session enfant expirée', code: 'kid_expired' }); return null; }
    return c;
  };

  // ------------------------------------------------------------------ Jardin de la foi (étape Kids 5)
  // Enfant : sa plante (stade, soif, plafond du jour) et le jardin de sa famille, dans le style de son âge. Aucun chiffre.
  app.get('/kids/garden', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const p = (await pool.query('SELECT * FROM kid_profiles WHERE id = $1', [c.profile.id])).rows[0];
    return gardenFor(p);
  });
  // Parent : le stade de chacun de ses enfants (sans classement) et ce qui a fait grandir la plante cette semaine.
  app.get('/me/kids/garden', auth, async (req, reply) => {
    if (await off(reply)) return;
    return gardenForParent(req.user.account);
  });

  // ------------------------------------------------------------------ Quiz thématiques (étape Kids 7)
  // Seuls les quiz de la tranche d'âge de l'enfant ET validés (par langue). Choix mélangés ; la bonne réponse n'est révélée qu'après chaque réponse.
  const tqLangQ = z.object({ lang: z.enum(TQ_LANGS).optional().catch(undefined) });
  const tqGate = async (c, reply) => {
    if ((await timeState(c.profile)).timeUp) { reply.code(403).send({ error: "C'est fini pour aujourd'hui", code: 'kid_time_up' }); return false; }
    return true;
  };
  app.get('/kids/quizzes', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { lang } = tqLangQ.parse(req.query ?? {});
    return { items: await listForKid(c.profile, lang || 'fr'), art: gardenStyle(c.profile.band) };
  });
  app.get('/kids/quizzes/:id', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    if (!(await tqGate(c, reply))) return;
    const { id } = idSchema.parse(req.params);
    const { lang } = tqLangQ.parse(req.query ?? {});
    const q = await playForKid(c.profile, id, lang || 'fr');
    return q || reply.code(404).send({ error: 'Quiz introuvable', code: 'no_quiz' });
  });
  app.post('/kids/quizzes/:id/answer', { ...kidAuth, config: { kidOk: true, rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    if (!(await tqGate(c, reply))) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ questionId: z.guid(), i: z.number().int().min(0).max(3), lang: z.enum(TQ_LANGS).optional() }).parse(req.body ?? {});
    const r = await answerForKid(c.profile, id, b.lang || 'fr', b.questionId, b.i);
    return r || reply.code(404).send({ error: 'Question introuvable', code: 'no_quiz' });
  });
  app.post('/kids/quizzes/:id/finish', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    if (!(await tqGate(c, reply))) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ lang: z.enum(TQ_LANGS).optional(), answers: z.array(z.object({ questionId: z.guid(), i: z.number().int().min(0).max(3) })).min(1).max(40) }).parse(req.body ?? {});
    const r = await finishForKid(c.profile, id, b.lang || 'fr', b.answers);
    if (!r) return reply.code(404).send({ error: 'Quiz introuvable', code: 'no_quiz' });
    if (r.error) return reply.code(400).send({ error: 'Il manque des réponses', code: 'incomplete' });
    return r;
  });

  // ------------------------------------------------------------------ Défis du mois (étape Kids 8)
  // Les défis du mois (et ceux proposés tous les mois) de SA tranche d'âge, validés. « J'ai relevé le défi » → petite action chez le parent.
  app.get('/kids/challenges', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { lang } = tqLangQ.parse(req.query ?? {});
    return { items: await challengesForKid(c.profile, lang || 'fr'), art: gardenStyle(c.profile.band) };
  });
  app.post('/kids/challenges/:id/claim', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ lang: z.enum(TQ_LANGS).optional() }).parse(req.body ?? {});
    const r = await claimChallenge(c.profile, id, b.lang || 'fr');
    if (r.error === 'already') return reply.code(409).send({ error: 'Déjà relevé ce mois-ci', code: 'already' });
    if (r.error) return reply.code(404).send({ error: 'Défi introuvable', code: 'no_challenge' });
    return { ok: true };
  });

  // ------------------------------------------------------------------ Jeux en famille (étape Kids 9)
  app.get('/kids/games', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { lang } = tqLangQ.parse(req.query ?? {});
    return { items: await gamesForKid(c.profile, lang || 'fr'), art: gardenStyle(c.profile.band) };
  });
  app.get('/kids/games/:id', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const { lang } = tqLangQ.parse(req.query ?? {});
    const g = await gameForKid(c.profile, id, lang || 'fr');
    return g || reply.code(404).send({ error: 'Jeu introuvable', code: 'no_game' });
  });
  app.post('/kids/games/:id/played', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ lang: z.enum(TQ_LANGS).optional() }).parse(req.body ?? {});
    return (await playedGame(c.profile, id, b.lang || 'fr')) ? { ok: true } : reply.code(404).send({ error: 'Jeu introuvable', code: 'no_game' });
  });

  // ------------------------------------------------------------------ Le Grand Voyage (étape Kids 10)
  app.get('/kids/voyage', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { lang } = tqLangQ.parse(req.query ?? {});
    return { stories: await voyageForKid(c.profile, lang || 'fr'), art: gardenStyle(c.profile.band) };
  });
  app.get('/kids/voyage/:id', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const { lang } = tqLangQ.parse(req.query ?? {});
    const s = await stepForKid(c.profile, id, lang || 'fr');
    return s || reply.code(404).send({ error: 'Étape introuvable', code: 'no_step' });
  });
  app.post('/kids/voyage/:id/answer', { ...kidAuth, config: { kidOk: true, rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ lang: z.enum(TQ_LANGS).optional(), questionId: z.string().min(3).max(90), i: z.number().int().min(0).max(3) }).parse(req.body ?? {});
    const r = await answerStep(c.profile, id, b.lang || 'fr', b.questionId, b.i);
    return r || reply.code(404).send({ error: 'Question introuvable', code: 'no_step' });
  });
  app.post('/kids/voyage/:id/arrive', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = z.object({ lang: z.enum(TQ_LANGS).optional(), answers: z.array(z.object({ questionId: z.string().min(3).max(90), i: z.number().int().min(0).max(3) })).min(1).max(20) }).parse(req.body ?? {});
    const r = await arriveStep(c.profile, id, b.lang || 'fr', b.answers);
    if (!r) return reply.code(404).send({ error: 'Étape introuvable', code: 'no_step' });
    if (r.error) return reply.code(400).send({ error: 'Il manque des réponses', code: 'incomplete' });
    return r;
  });

  // ------------------------------------------------------------------ La grande aventure (étape Kids 11)
  // Le jeu parle à la page Mejliss (messages), la page parle à ces routes. Démarrer demande du temps restant ; sauvegarder, jamais.
  app.get('/kids/adventure', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const a = await adventureForKid(c.profile);
    if (a.available && !(await tqGate(c, reply))) return;
    return a;
  });
  app.put('/kids/adventure/save', { ...kidAuth, bodyLimit: 300 * 1024, config: { kidOk: true, rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const b = z.object({ version: z.number().int().min(1).max(999), data: z.record(z.string(), z.any()) }).safeParse(req.body ?? {});
    if (!b.success) return reply.code(400).send({ error: 'Sauvegarde refusée', code: 'bad_save' });
    const r = await saveAdventure(c.profile, b.data.version, b.data.data);
    if (r.error === 'too_big') return reply.code(413).send({ error: 'Sauvegarde trop grosse (256 Ko maximum)', code: 'save_too_big' });
    if (r.error) return reply.code(404).send({ error: 'Aventure indisponible', code: 'no_adventure' });
    return { ok: true };
  });
  app.post('/kids/adventure/milestone', { ...kidAuth, config: { kidOk: true, rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const b = z.object({ id: z.string().regex(MILESTONE_RE) }).safeParse(req.body ?? {});
    if (!b.success) return reply.code(400).send({ error: 'Étape inconnue', code: 'bad_milestone' });
    const r = await milestone(c.profile, b.data.id);
    if (r.error === 'too_many') return reply.code(429).send({ error: 'Trop d’étapes', code: 'too_many' });
    if (r.error) return reply.code(404).send({ error: 'Aventure indisponible', code: 'no_adventure' });
    return r;
  });
  app.post('/kids/adventure/restart', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    return restartAdventure(c.profile);
  });

  app.get('/kids/me', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    return shape(c.profile);
  });

  // Catalogue de l'enfant : vidéos Kids de sa tranche d'âge ou plus jeunes ; seules les gratuites si le parent n'a plus d'abonnement.
  app.get('/kids/talks', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const time = await timeState(c.profile);
    if (time.timeUp) return { profile: shape(c.profile), talks: [], resume: [], time };
    const open = await parentAllowed(c.parent.sub, c.parent.role);
    const minQ = await getNumber('quiz_min_questions');
    const quizDefault = isOn(await getSetting('quiz_default_enabled'));
    const { rows } = await pool.query(
      `SELECT t.id, t.title, t.speaker, t.language, t.access, t.source, t.kids_bands AS "kidsBands", t.duration_seconds AS "durationSeconds",
              t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key, t.featured, left(regexp_replace(t.description, '\\s+', ' ', 'g'), 140) AS summary,
              COALESCE(k.completed, false) AS completed, COALESCE(k.position_ms, 0) AS "positionMs",
              (COALESCE(t.quiz_enabled, $5::boolean) AND ${kidHasQuizSql('t.id', '$6')}) AS "hasQuiz",
              (SELECT max(stars) FROM kid_quiz_attempts a WHERE a.profile_id = $1 AND a.talk_id = t.id) AS stars
         FROM talks t LEFT JOIN kid_progress k ON k.talk_id = t.id AND k.profile_id = $1
        WHERE t.video_status = 'ready' AND ${visibleSql('t')} AND ${bandOkSql('t', 2)} AND ${catalogSql('t', 1, 7)} AND kid_ok('talk', t.id) AND ($3::boolean OR t.access = 'free') AND NOT EXISTS (SELECT 1 FROM sale_offers so_ WHERE so_.kind = 'talk' AND so_.item_id = t.id)
        ORDER BY (t.kids_bands[1] = $4) DESC, COALESCE(t.publish_at, t.created_at) DESC LIMIT 60`,
      [c.profile.id, c.profile.band, open, c.profile.band, quizDefault, minQ, c.profile.catalog_mode]);
    for (const r of rows) {
      r.posterUrl = await posterOfRow(r);
      delete r.poster_key; delete r.external_thumb; delete r.series_poster_key;
    }
    const resume = rows.filter((r) => r.positionMs >= 5000 && !r.completed).slice(0, 6);
    // Bandeau Kids du thème Premium : « illustration » (défaut) ou image de la vidéo mise en avant (réglage Admin → Paramètres → Kids).
    const heroMode = (await getSetting('kids_hero_mode')) === 'featured' ? 'featured' : 'illustration';
    return { profile: shape(c.profile), talks: rows, resume, time, heroMode };
  });

  const progressBody = z.object({ positionMs: z.number().int().min(0).max(86_400_000), durationMs: z.number().int().min(0).max(86_400_000).default(0) });
  app.put('/kids/progress/:id', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = progressBody.parse(req.body ?? {});
    if ((await timeState(c.profile)).timeUp) return reply.code(403).send({ error: "C'est fini pour aujourd'hui", code: 'kid_time_up' });
    if (!(await kidCanSee(c.profile, id))) return reply.code(404).send({ error: 'Vidéo introuvable', code: 'kid_locked' });
    const done = b.durationMs > 0 && b.positionMs >= Math.min(b.durationMs * 0.95, b.durationMs - 30_000);
    await pool.query(
      `INSERT INTO kid_progress(profile_id, talk_id, position_ms, completed) VALUES ($1, $2, $3, $4)
       ON CONFLICT (profile_id, talk_id) DO UPDATE SET position_ms = EXCLUDED.position_ms, completed = kid_progress.completed OR EXCLUDED.completed, updated_at = now()`,
      [c.profile.id, id, b.positionMs, done]);
    return { ok: true, completed: done };
  });

  // ------------------------------------------------------------------ Quiz, étoiles, badges, révision (26.2)
  const learningOf = (c) => hasLearningTier(c.parent.sub);

  // Questions d'un quiz pour l'enfant : 5 au plus, jamais les réponses. Le tirage change à chaque essai.
  // lang : langue d'affichage de l'enfant (fr, en, ar) ; le quiz est servi dans cette langue si elle est validée.
  async function kidQuestions(profile, talkId, wanted) {
    if (!(await kidCanSee(profile, talkId))) return null;
    const minQ = await getNumber('quiz_min_questions');
    const meta = (await pool.query(
      `SELECT COALESCE(t.quiz_enabled, $2::boolean) AS on, (SELECT count(*) FROM kid_quiz_attempts a WHERE a.profile_id = $3 AND a.talk_id = t.id)::int AS tries
         FROM talks t WHERE t.id = $1`, [talkId, isOn(await getSetting('quiz_default_enabled')), profile.id])).rows[0];
    if (!meta || !meta.on) return null;
    const lang = await kidQuizLang(talkId, wanted, minQ);
    if (!lang) return null;
    const { rows } = await pool.query(
      `SELECT * FROM (${kidQuizSql('$1', '$3')}) x ORDER BY md5(x.id::text || $2::text) LIMIT ${KID_QUESTIONS}`, [talkId, String(meta.tries), lang]);
    return { lang, questions: rows.sort((a, b) => (a.evidence_ms ?? 1e9) - (b.evidence_ms ?? 1e9)) };
  }
  const langQuery = z.object({ lang: z.enum(QUIZ_LANGS).optional().catch(undefined) });

  app.get('/kids/talks/:id/quiz', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const { lang } = langQuery.parse(req.query ?? {});
    if ((await timeState(c.profile)).timeUp) return reply.code(403).send({ error: "C'est fini pour aujourd'hui", code: 'kid_time_up' });
    const qs = await kidQuestions(c.profile, id, lang || 'fr');
    if (!qs) return reply.code(404).send({ error: "Pas de quiz pour cette vidéo", code: 'no_quiz' });
    return { lang: qs.lang, questions: qs.questions.map((q) => ({ id: q.id, question: q.question, options: q.options })) };
  });

  const submitBody = z.object({
    answers: z.array(z.object({ questionId: z.guid(), index: z.number().int().min(0).max(3) })).min(1).max(KID_QUESTIONS),
    lang: z.enum(QUIZ_LANGS).optional(), // langue reçue avec les questions (explications dans la même langue)
  });
  app.post('/kids/talks/:id/quiz/submit', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { id } = idSchema.parse(req.params);
    const b = submitBody.parse(req.body ?? {});
    if ((await timeState(c.profile)).timeUp) return reply.code(403).send({ error: "C'est fini pour aujourd'hui", code: 'kid_time_up' });
    if (!(await kidCanSee(c.profile, id))) return reply.code(404).send({ error: 'Vidéo introuvable', code: 'kid_locked' });
    const lang = await kidQuizLang(id, b.lang || 'fr', 1);
    if (!lang || (b.lang && lang !== b.lang)) return reply.code(404).send({ error: "Pas de quiz pour cette vidéo", code: 'no_quiz' });
    const ids = [...new Set(b.answers.map((a) => a.questionId))];
    if (ids.length !== b.answers.length) return reply.code(400).send({ error: 'Réponses en double' });
    const { rows } = await pool.query(
      `SELECT * FROM (${kidQuizSql('$1', '$3')}) x WHERE x.id = ANY($2::uuid[])`, [id, ids, lang]);
    if (rows.length !== ids.length) return reply.code(400).send({ error: 'Question inconnue' });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const results = b.answers.map((a) => {
      const q = byId.get(a.questionId);
      return { questionId: q.id, chosen: a.index, correct: a.index === q.correct_index, correctIndex: q.correct_index, explanation: q.explanation, evidenceMs: q.evidence_ms };
    });
    const score = results.filter((r) => r.correct).length;
    const percent = Math.round((100 * score) / results.length);
    const stars = starsOf(percent);
    const before = await starTotal(c.profile.id);
    await pool.query('INSERT INTO kid_quiz_attempts(profile_id, talk_id, score, total, percent, stars) VALUES ($1, $2, $3, $4, $5, $6)', [c.profile.id, id, score, results.length, percent, stars]);
    const learning = await learningOf(c);
    let newBadges = [];
    let nextReview = null;
    if (learning) {
      await recordKidAttempt(c.profile.id, id, percent);
      newBadges = await awardBadges(c.profile.id);
      nextReview = (await pool.query('SELECT due_on::text AS "dueOn" FROM kid_revision WHERE profile_id = $1 AND talk_id = $2', [c.profile.id, id])).rows[0]?.dueOn ?? null;
    }
    return { score, total: results.length, percent, stars, totalStars: await starTotal(c.profile.id), previousStars: before, newBadges, nextReview, results };
  });

  // Résumé : étoiles (tous les paliers) ; badges et « à rejouer aujourd'hui » (Apprentissage).
  app.get('/kids/summary', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const learning = await learningOf(c);
    const out = { time: await timeState(c.profile), learning, stars: await starTotal(c.profile.id), quizzes: (await pool.query('SELECT count(*)::int AS n FROM kid_quiz_attempts WHERE profile_id = $1', [c.profile.id])).rows[0].n,
      watched: (await pool.query('SELECT count(*)::int AS n FROM kid_progress WHERE profile_id = $1 AND completed', [c.profile.id])).rows[0].n, badges: [], allBadges: KID_BADGES, due: [] };
    if (learning) {
      out.badges = (await pool.query('SELECT code, earned_at AS "earnedAt" FROM kid_badges WHERE profile_id = $1 ORDER BY earned_at', [c.profile.id])).rows;
      const open = await parentAllowed(c.parent.sub, c.parent.role);
      const { rows } = await pool.query(
        `SELECT t.id, t.title, t.speaker, t.source, t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key
           FROM kid_revision r JOIN talks t ON t.id = r.talk_id
          WHERE r.profile_id = $1 AND r.due_on IS NOT NULL AND r.due_on <= (now() AT TIME ZONE 'Europe/Paris')::date
            AND t.video_status = 'ready' AND ${visibleSql('t')} AND ${bandOkSql('t', 2)} AND ${catalogSql('t', 1, 4)} AND kid_ok('talk', t.id) AND kid_quiz_ok(t.id) AND ($3::boolean OR t.access = 'free') AND NOT EXISTS (SELECT 1 FROM sale_offers so_ WHERE so_.kind = 'talk' AND so_.item_id = t.id)
          ORDER BY r.due_on LIMIT 6`, [c.profile.id, c.profile.band, open, c.profile.catalog_mode]);
      for (const r of rows) { r.posterUrl = await posterOfRow(r); delete r.poster_key; delete r.external_thumb; delete r.series_poster_key; }
      out.due = rows;
    }
    out.actions = await actionCounts(c.profile.id);
    return out;
  });


  // Temps passé : la page enfant « pingue » toutes les 30 s pendant qu'elle est ouverte. Le serveur mesure lui-même le temps écoulé.
  app.post('/kids/ping', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    return addPing(c.profile);
  });

  // ------------------------------------------------------------------ Contrôle parental (26.3) — parent connecté, pas de jeton enfant
  const ownProfile = async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const p = (await pool.query('SELECT * FROM kid_profiles WHERE id = $1 AND user_id = $2', [id, req.user.account])).rows[0];
    if (!p) { reply.code(404).send({ error: 'Profil introuvable' }); return null; }
    return p;
  };

  app.get('/me/kids/profiles/:id/controls', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const time = await timeState(p);
    return { dailyLimitMin: p.daily_limit_min, catalogMode: p.catalog_mode, usedSec: time.usedSec, leftSec: time.leftSec, min: MIN_LIMIT, max: MAX_LIMIT };
  });

  const controlsBody = z.object({
    dailyLimitMin: z.number().int().min(MIN_LIMIT).max(MAX_LIMIT).nullable().optional(),
    catalogMode: z.enum(['all', 'selected']).optional(),
  }).refine((x) => Object.keys(x).length > 0);
  app.put('/me/kids/profiles/:id/controls', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const b = controlsBody.parse(req.body ?? {});
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (b.dailyLimitMin !== undefined) await client.query('UPDATE kid_profiles SET daily_limit_min = $2 WHERE id = $1', [p.id, b.dailyLimitMin]);
      // Changement de mode : on garde ce que l'enfant voit aujourd'hui (rien n'apparaît ni ne disparaît sans que le parent le décide).
      if (b.catalogMode && b.catalogMode !== p.catalog_mode) {
        const eligible = (await client.query(`SELECT t.id FROM talks t WHERE t.video_status = 'ready' AND ${visibleSql('t')} AND ${bandOkSql('t', 1)}`, [p.band])).rows.map((r) => r.id);
        const seen = (await client.query(`SELECT t.id FROM talks t WHERE t.id = ANY($3::uuid[]) AND ${catalogSql('t', 1, 2)}`, [p.id, p.catalog_mode, eligible])).rows.map((r) => r.id);
        const seenSet = new Set(seen);
        await client.query('DELETE FROM kid_catalog WHERE profile_id = $1', [p.id]);
        if (b.catalogMode === 'selected') {
          if (seen.length) await client.query('INSERT INTO kid_catalog(profile_id, talk_id, allowed) SELECT $1, x, true FROM unnest($2::uuid[]) x', [p.id, seen]);
        } else {
          const hidden = eligible.filter((x) => !seenSet.has(x));
          if (hidden.length) await client.query('INSERT INTO kid_catalog(profile_id, talk_id, allowed) SELECT $1, x, false FROM unnest($2::uuid[]) x', [p.id, hidden]);
        }
        await client.query('UPDATE kid_profiles SET catalog_mode = $2 WHERE id = $1', [p.id, b.catalogMode]);
      }
      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; } finally { client.release(); }
    const q = (await pool.query('SELECT daily_limit_min, catalog_mode FROM kid_profiles WHERE id = $1', [p.id])).rows[0];
    return { dailyLimitMin: q.daily_limit_min, catalogMode: q.catalog_mode };
  });

  // Vidéos Kids que ce profil pourrait voir (âge compatible), avec l'état « autorisé » selon le mode choisi.
  app.get('/me/kids/profiles/:id/catalog', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const { rows } = await pool.query(
      `SELECT t.id, t.title, t.speaker, t.kids_bands AS "kidsBands", t.duration_seconds AS "durationSeconds", t.access, ${catalogSql('t', 2, 3)} AS allowed
         FROM talks t WHERE t.video_status = 'ready' AND ${visibleSql('t')} AND ${bandOkSql('t', 1)} AND kid_ok('talk', t.id)
        ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT 200`, [p.band, p.id, p.catalog_mode]);
    return { mode: p.catalog_mode, talks: rows };
  });

  app.put('/me/kids/profiles/:id/catalog', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const b = z.object({ talkIds: z.array(z.guid()).min(1).max(200), allowed: z.boolean() }).parse(req.body ?? {});
    // Mode « tout sauf » : seul le blocage est enregistré ; mode « sélection » : seule l'autorisation est enregistrée.
    const keep = p.catalog_mode === 'selected' ? b.allowed : !b.allowed;
    await pool.query('DELETE FROM kid_catalog WHERE profile_id = $1 AND talk_id = ANY($2::uuid[])', [p.id, b.talkIds]);
    if (keep) {
      await pool.query('INSERT INTO kid_catalog(profile_id, talk_id, allowed) SELECT $1, t.id, $3 FROM talks t WHERE t.id = ANY($2::uuid[]) AND ' + bandOkSql('t', 4),
        [p.id, b.talkIds, b.allowed, p.band]);
    }
    return { ok: true };
  });

  // Rapport de progression : par enfant, sans classement ni comparaison.
  app.get('/me/kids/report', auth, async (req, reply) => {
    if (await off(reply)) return;
    const days = z.coerce.number().int().min(1).max(90).catch(7).parse(req.query?.days);
    const learning = await hasLearningTier(req.user.account);
    const pref = (await pool.query('SELECT kids_report_email AS "email" FROM users WHERE id = $1', [req.user.account])).rows[0];
    return { ...(await kidReport(req.user.account, days, learning)), email: pref.email };
  });

  app.put('/me/kids/report-prefs', auth, async (req) => {
    const b = z.object({ email: z.boolean() }).parse(req.body ?? {});
    await pool.query('UPDATE users SET kids_report_email = $2 WHERE id = $1', [req.user.account, b.email]);
    return { ok: true, email: b.email };
  });

  // Envoi immédiat du rapport (7 jours) à l'adresse du parent.
  app.post('/me/kids/report/send', auth, async (req, reply) => {
    const n = await sendReportNow(req.user.account);
    return n ? { ok: true } : reply.code(409).send({ error: "Aucun profil enfant", code: 'no_profile' });
  });

  // Sortie de l'espace enfant : seul le code parental rend un jeton normal.
  app.post('/kids/exit', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const b = z.object({ code: z.string().max(10) }).parse(req.body ?? {});
    const r = await checkPin(c.parent.sub, b.code);
    if (!r.ok) {
      const code = r.locked ? 'locked' : 'bad_pin';
      return reply.code(403).send({ error: r.locked ? `Trop d'essais : réessayez dans ${r.minutes} min` : 'Code incorrect', code, left: r.left });
    }
    // Retour au profil adulte qui était actif à l'entrée (s'il appartient bien à ce compte), sinon au titulaire.
    const acct = c.parent.account || c.parent.sub;
    let u = null;
    if (c.from) u = (await pool.query(`SELECT id, email, name, role, locale FROM users WHERE id = $1 AND (id = $2 OR owner_id = $2)`, [c.from, acct])).rows[0];
    if (!u) u = (await pool.query('SELECT id, email, name, role, locale FROM users WHERE id = $1', [acct])).rows[0];
    return { token: app.jwt.sign({ sub: u.id, role: u.role }), user: u };
  });

  // ------------------------------------------------------------------ « Mes petites actions »
  // Le parent propose des actions concrètes à un enfant ; l'enfant dit « je l'ai fait » ; le parent valide. L'enfant ne peut jamais valider.
  const MAX_OPEN_ACTIONS = 20;
  const actionBody = z.object({ title: z.string().trim().min(1).max(120) });
  const actionIds = z.object({ id: z.guid(), aid: z.guid() });
  const actionCounts = async (profileId) => {
    const r = (await pool.query(`SELECT count(*) FILTER (WHERE status = 'todo')::int AS todo, count(*) FILTER (WHERE status = 'claimed')::int AS claimed,
        count(*) FILTER (WHERE status = 'validated')::int AS validated FROM kid_actions WHERE profile_id = $1`, [profileId])).rows[0];
    return r;
  };
  const actionRows = async (profileId) => (await pool.query(
    `SELECT id, title, status, created_at AS "createdAt", claimed_at AS "claimedAt", validated_at AS "validatedAt" FROM kid_actions
      WHERE profile_id = $1 ORDER BY (status = 'validated'), created_at DESC LIMIT 100`, [profileId])).rows;

  // Parent : liste, ajout, validation, suppression (profil du parent connecté seulement).
  app.get('/me/kids/profiles/:id/actions', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    return { actions: await actionRows(p.id), counts: await actionCounts(p.id) };
  });
  app.post('/me/kids/profiles/:id/actions', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const b = actionBody.parse(req.body ?? {});
    const open = (await actionCounts(p.id));
    if (open.todo + open.claimed >= MAX_OPEN_ACTIONS) return reply.code(409).send({ error: `Déjà ${MAX_OPEN_ACTIONS} actions en cours : validez ou supprimez-en d'abord`, code: 'limit' });
    const r = await pool.query('INSERT INTO kid_actions(profile_id, title) VALUES ($1, $2) RETURNING id', [p.id, b.title]);
    return reply.code(201).send({ id: r.rows[0].id });
  });
  app.post('/me/kids/profiles/:id/actions/:aid/validate', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const { aid } = actionIds.parse(req.params);
    const r = await pool.query(`UPDATE kid_actions SET status = 'validated', validated_at = now() WHERE id = $1 AND profile_id = $2 AND status <> 'validated'`, [aid, p.id]);
    if (!r.rowCount) return reply.code(404).send({ error: 'Action introuvable ou déjà validée' });
    return { ok: true };
  });
  app.delete('/me/kids/profiles/:id/actions/:aid', auth, async (req, reply) => {
    const p = await ownProfile(req, reply); if (!p) return;
    const { aid } = actionIds.parse(req.params);
    const r = await pool.query('DELETE FROM kid_actions WHERE id = $1 AND profile_id = $2', [aid, p.id]);
    if (!r.rowCount) return reply.code(404).send({ error: 'Action introuvable' });
    return { ok: true };
  });

  // Enfant : voir ses actions et dire « je l'ai fait » (en attente de la validation du parent).
  app.get('/kids/actions', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    return { actions: await actionRows(c.profile.id), counts: await actionCounts(c.profile.id) };
  });
  app.post('/kids/actions/:aid/claim', kidAuth, async (req, reply) => {
    const c = await ctx(req, reply); if (!c) return;
    const { aid } = z.object({ aid: z.guid() }).parse(req.params);
    const r = await pool.query(`UPDATE kid_actions SET status = 'claimed', claimed_at = now() WHERE id = $1 AND profile_id = $2 AND status = 'todo'`, [aid, c.profile.id]);
    if (!r.rowCount) return reply.code(404).send({ error: 'Action introuvable' });
    return { ok: true };
  });
}
