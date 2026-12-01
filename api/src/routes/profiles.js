// Profils adultes (« Qui regarde ? »), un compte = plusieurs profils, comme Netflix. Les profils enfants (Mejliss Kids) sont listés au même endroit.
//   GET    /me/profiles               profils adultes + profils enfants du compte, profil courant
//   POST   /me/profiles               crée un profil adulte { name, avatar }
//   PATCH  /me/profiles/:id           renomme / change l'avatar d'un profil adulte
//   DELETE /me/profiles/:id           supprime un profil adulte et toutes ses données (pas le profil principal)
//   POST   /me/profiles/:id/switch    donne le jeton de ce profil (le profil doit être dans le même compte)
// Un profil adulte est une ligne de `users` rattachée au compte principal (users.owner_id) : e-mail, mot de passe, abonnement,
// facturation et profils enfants restent ceux du compte principal ; historique, favoris, quiz, révision et bilan sont propres au profil.
import { z } from 'zod';
import { pool } from '../db.js';
import { patchOf } from '../zpatch.js';
import { forgetUser } from '../userstate.js';

export const PROFILE_AVATARS = ['lion', 'owl', 'fox', 'turtle', 'rabbit', 'bear', 'camel', 'star', 'moon', 'book', 'tree', 'sun'];
const idSchema = z.object({ id: z.guid() });
const bodySchema = z.object({ name: z.string().trim().min(1).max(30), avatar: z.enum(PROFILE_AVATARS).optional() });
const shapeAdult = (r, current) => ({ id: r.id, name: r.name, avatar: r.profile_avatar || 'star', isOwner: !r.owner_id, current: r.id === current });

export default async function profilesRoutes(app) {
  const auth = { preHandler: app.authenticate };

  // Tous les profils du compte : le principal (owner_id NULL) puis les autres, par ancienneté.
  const adults = async (account) => (await pool.query(
    'SELECT id, name, profile_avatar, owner_id FROM users WHERE id = $1 OR owner_id = $1 ORDER BY (owner_id IS NULL) DESC, created_at, id', [account])).rows;

  app.get('/me/profiles', auth, async (req) => {
    const account = req.user.account;
    const [a, k] = await Promise.all([
      adults(account),
      pool.query('SELECT id, name, avatar, band FROM kid_profiles WHERE user_id = $1 ORDER BY created_at, id', [account]),
    ]);
    const adultsList = a.map((r) => shapeAdult(r, req.user.sub));
    const kids = k.rows.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, band: r.band }));
    return {
      current: req.user.sub,
      adults: adultsList,
      kids,
      avatars: PROFILE_AVATARS,
      // « Qui regarde ? » ne s'affiche que s'il y a plus d'un profil (adulte ou enfant).
      needsPicker: adultsList.length + kids.length > 1,
    };
  });

  app.post('/me/profiles', auth, async (req, reply) => {
    const b = bodySchema.parse(req.body ?? {});
    const account = req.user.account;
    const dup = (await pool.query('SELECT 1 FROM users WHERE (id = $1 OR owner_id = $1) AND lower(name) = lower($2)', [account, b.name])).rowCount;
    if (dup) return reply.code(409).send({ error: 'Un profil porte déjà ce prénom', code: 'duplicate' });
    const o = (await pool.query('SELECT locale FROM users WHERE id = $1', [account])).rows[0];
    // Pas d'e-mail ni de mot de passe utilisables : le profil n'existe que dans le compte principal. Aucune notification propre.
    const r = (await pool.query(
      `INSERT INTO users(email, password_hash, name, role, locale, owner_id, profile_avatar, notify_push, notify_lifecycle, notify_weekly, kids_report_email, practice_email, kids_pending_email, onboarded_at)
       VALUES ('profil-' || gen_random_uuid() || '@profils.invalid', '!', $2, 'user', $3, $1, $4, false, false, false, false, false, false, now())
       RETURNING id, name, profile_avatar, owner_id`, [account, b.name, o?.locale || 'fr', b.avatar || 'star'])).rows[0];
    return reply.code(201).send(shapeAdult(r, req.user.sub));
  });

  app.patch('/me/profiles/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const b = patchOf(bodySchema).parse(req.body ?? {});
    const account = req.user.account;
    const cur = (await pool.query('SELECT id FROM users WHERE id = $1 AND (id = $2 OR owner_id = $2)', [id, account])).rows[0];
    if (!cur) return reply.code(404).send({ error: 'Profil introuvable' });
    if (b.name) {
      const dup = (await pool.query('SELECT 1 FROM users WHERE (id = $1 OR owner_id = $1) AND lower(name) = lower($2) AND id <> $3', [account, b.name, id])).rowCount;
      if (dup) return reply.code(409).send({ error: 'Un profil porte déjà ce prénom', code: 'duplicate' });
    }
    const sets = []; const vals = [id];
    if (b.name) { vals.push(b.name); sets.push(`name = $${vals.length}`); }
    if (b.avatar) { vals.push(b.avatar); sets.push(`profile_avatar = $${vals.length}`); }
    if (!sets.length) return reply.code(400).send({ error: 'Rien à modifier' });
    const r = (await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING id, name, profile_avatar, owner_id`, vals)).rows[0];
    return shapeAdult(r, req.user.sub);
  });

  app.delete('/me/profiles/:id', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    // Seuls les profils rattachés au compte se suppriment ; le profil principal porte l'e-mail et l'abonnement : on ne le supprime pas ici.
    const r = await pool.query('DELETE FROM users WHERE id = $1 AND owner_id = $2', [id, req.user.account]);
    if (!r.rowCount) return reply.code(404).send({ error: 'Profil introuvable (le profil principal ne se supprime pas ici)' });
    forgetUser(id);
    return reply.code(204).send();
  });

  app.post('/me/profiles/:id/switch', auth, async (req, reply) => {
    const { id } = idSchema.parse(req.params);
    const p = (await pool.query('SELECT id, role, name, locale FROM users WHERE id = $1 AND (id = $2 OR owner_id = $2) AND disabled_at IS NULL', [id, req.user.account])).rows[0];
    if (!p) return reply.code(404).send({ error: 'Profil introuvable' });
    const o = (await pool.query('SELECT email FROM users WHERE id = $1', [req.user.account])).rows[0];
    return { token: app.jwt.sign({ sub: p.id, role: p.role }), user: { id: p.id, email: o?.email, name: p.name, role: p.role, locale: p.locale } };
  });
}
