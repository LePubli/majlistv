// Mejliss Kids, étape 5 : le Jardin de la foi (migration 144). Le calcul (points, plafond, baisse) est fait par la base ;
// ce fichier lit l'état d'une plante et le met en forme. Aucun chiffre n'est montré à l'enfant : seulement le stade (1 à 6),
// « a soif » (plus de 3 jours sans activité : elle redescend) et « a assez bu aujourd'hui » (plafond de 10 points atteint).
import { pool } from './db.js';

export const STAGE_MIN = [0, 10, 30, 60, 100, 150];
export const DAILY_MAX = 10;
// Style des images selon l'âge de celui qui regarde : enfantin jusqu'à 8 ans, réaliste à partir de 9 ans (décision du 30/11).
export const gardenStyle = (band) => (band === '9-12' || band === '13-15' ? 'realiste' : 'enfantin');

/** État d'une plante (la baisse due à l'inactivité est calculée jusqu'à aujourd'hui avant la lecture). */
export async function plantOf(profileId, db = pool) {
  const { rows } = await db.query(
    `SELECT g.points, kid_stage(g.points) AS stage, (kid_today() - g.last_active) > 3 AS thirsty,
            (g.day = kid_today() AND g.day_points >= $2) AS full
       FROM kid_garden_settle($1) g`, [profileId, DAILY_MAX]);
  return rows[0];
}

/** Plante de l'enfant + jardin de sa famille (les autres profils enfants du même parent), sans aucun chiffre. */
export async function gardenFor(profile, db = pool) {
  const me = await plantOf(profile.id, db);
  const kids = (await db.query('SELECT id, name, avatar, band FROM kid_profiles WHERE user_id = $1 ORDER BY created_at, id', [profile.user_id])).rows;
  const family = [];
  for (const k of kids) {
    const p = k.id === profile.id ? me : await plantOf(k.id, db);
    family.push({ id: k.id, name: k.name, avatar: k.avatar, stage: p.stage, thirsty: p.thirsty, me: k.id === profile.id });
  }
  return { style: gardenStyle(profile.band), stage: me.stage, thirsty: me.thirsty, full: me.full, family };
}

/** Vue du parent : stade de chacun de ses enfants (pas de classement) et ce qui a fait grandir la plante récemment. */
export async function gardenForParent(parentId, db = pool) {
  const kids = (await db.query('SELECT id, name, avatar, band FROM kid_profiles WHERE user_id = $1 ORDER BY created_at, id', [parentId])).rows;
  const out = [];
  for (const k of kids) {
    const p = await plantOf(k.id, db);
    const recent = (await db.query(
      `SELECT split_part(key, ':', 1) AS kind, count(*)::int AS n FROM kid_garden_events
        WHERE profile_id = $1 AND created_at > now() - interval '7 days' GROUP BY 1 ORDER BY 1`, [k.id])).rows;
    out.push({ id: k.id, name: k.name, avatar: k.avatar, style: gardenStyle(k.band), stage: p.stage, thirsty: p.thirsty, full: p.full, week: recent });
  }
  return { profiles: out };
}
