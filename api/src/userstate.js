// État actuel d'un compte (rôle, suspension) : le rôle d'un jeton peut dater de plusieurs jours, la base fait foi.
// Mis en cache 10 s pour éviter une requête SQL par appel.
import { pool } from './db.js';

const cache = new Map();
export const forgetUser = (id) => cache.delete(id);

// iat : date d'émission du jeton (secondes). Un jeton émis avant un changement de mot de passe est refusé.
export async function currentUser(id, iat) {
  let hit = cache.get(id);
  if (!hit || Date.now() - hit.at >= 10000) {
    // Un profil adulte dépend du compte principal : compte suspendu ou mot de passe changé = profils aussi coupés.
    const { rows } = await pool.query(
      `SELECT u.id, u.role, u.owner_id, (u.disabled_at IS NOT NULL OR o.disabled_at IS NOT NULL) AS disabled,
              GREATEST(u.sessions_valid_after, o.sessions_valid_after) AS valid_after
         FROM users u LEFT JOIN users o ON o.id = u.owner_id WHERE u.id = $1`, [id]);
    const r = rows[0];
    hit = { at: Date.now(), user: r && !r.disabled ? { sub: r.id, role: r.role, account: r.owner_id || r.id } : null, validAfter: r?.valid_after ? new Date(r.valid_after).getTime() : 0 };
    cache.set(id, hit);
  }
  if (hit.user && iat && hit.validAfter && iat * 1000 < hit.validAfter - 1000) return null;
  return hit.user;
}
