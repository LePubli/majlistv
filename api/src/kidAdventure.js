// Mejliss Kids, étape 11 : « La grande aventure ». Côté serveur : réglage (adresse + version du jeu), validation d'Epok, sauvegarde par enfant,
// étapes accomplies. Le jeu lui-même (fichiers statiques /aventure/…) ne parle jamais à l'API : la page Mejliss relaie ses messages (protocole v1).
import { pool } from './db.js';

export const ADV_ID = '5a1d0a11-0000-4000-8000-00000000a001';
export const SAVE_MAX = 256 * 1024;
export const MAX_MILESTONES = 200;
/** Dossier du jeu dans le site : /aventure/ puis des dossiers simples (lettres, chiffres, _ et -), jamais « .. » ni autre site. */
export const URL_RE = /^\/aventure\/([a-z0-9_-]{1,40}\/){0,5}[a-z0-9_-]{1,40}\.html$/;
export const MILESTONE_RE = /^[a-z0-9][a-z0-9_.-]{1,60}$/;

export async function adventureConfig() {
  return (await pool.query('SELECT url, version, updated_at AS "updatedAt", kid_ok(\'adventure\', id, \'\') AS validated FROM kid_adventure_config')).rows[0];
}

/** Réglage par l'administrateur : changer l'adresse ou la version remet l'aventure « à valider » (déclencheur). */
export async function setAdventure({ url, version }) {
  await pool.query('UPDATE kid_adventure_config SET url = $1, version = $2, updated_at = now()', [url, version]);
  return adventureConfig();
}

/** Ce que voit l'enfant : l'aventure si elle est réglée ET validée, avec SA sauvegarde et ses étapes ; sinon « pas encore ». */
export async function adventureForKid(profile) {
  const c = await adventureConfig();
  if (!c.url || !c.validated) return { available: false };
  const s = (await pool.query('SELECT version, data, updated_at AS "updatedAt" FROM kid_adventure_saves WHERE profile_id = $1', [profile.id])).rows[0];
  const m = (await pool.query('SELECT milestone FROM kid_adventure_milestones WHERE profile_id = $1 ORDER BY at', [profile.id])).rows.map((r) => r.milestone);
  return { available: true, url: c.url, gameVersion: c.version, save: s ? { version: s.version, data: s.data, updatedAt: s.updatedAt } : null, milestones: m };
}

async function playable() { const c = await adventureConfig(); return !!(c.url && c.validated); }

/** Sauvegarde complète (remplace la précédente). 256 Ko maximum ; le jeu choisit le numéro de version de son format. */
export async function saveAdventure(profile, version, data) {
  if (!(await playable())) return { error: 'unavailable' };
  if (Buffer.byteLength(JSON.stringify(data)) > SAVE_MAX) return { error: 'too_big' };
  await pool.query(
    `INSERT INTO kid_adventure_saves(profile_id, version, data) VALUES ($1, $2, $3)
       ON CONFLICT (profile_id) DO UPDATE SET version = EXCLUDED.version, data = EXCLUDED.data, updated_at = now()`, [profile.id, version, JSON.stringify(data)]);
  return { ok: true };
}

/** Étape accomplie : comptée UNE SEULE FOIS par enfant (2 points au Jardin par le déclencheur). */
export async function milestone(profile, id) {
  if (!(await playable())) return { error: 'unavailable' };
  const n = (await pool.query('SELECT count(*)::int AS n FROM kid_adventure_milestones WHERE profile_id = $1', [profile.id])).rows[0].n;
  if (n >= MAX_MILESTONES) return { error: 'too_many' };
  const r = await pool.query('INSERT INTO kid_adventure_milestones(profile_id, milestone) VALUES ($1, $2) ON CONFLICT DO NOTHING', [profile.id, id]);
  return { counted: r.rowCount === 1 };
}

/** « Recommencer » : la sauvegarde disparaît, les étapes déjà accomplies restent (la plante ne recule jamais, ne regagne rien). */
export async function restartAdventure(profile) {
  await pool.query('DELETE FROM kid_adventure_saves WHERE profile_id = $1', [profile.id]);
  return { ok: true };
}
