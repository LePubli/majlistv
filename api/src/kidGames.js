// Mejliss Kids, étape 9 : jeux en famille. Import des fichiers « lot » de ChatGPT, règles et cartes pour l'enfant, « On a joué ! ».
// Aucun score ni classement : les cartes se jouent à voix haute, en famille. Les réponses des cartes sont cachées par l'écran
// jusqu'à « Voir la réponse » (un parent est présent : ce n'est pas un secret de sécurité).
import { z } from 'zod';
import { pool } from './db.js';
import { TQ_BANDS, TQ_LANGS } from './kidTQuiz.js';

const idRe = /^[a-z0-9][a-z0-9_-]{2,80}$/;
const card = z.object({
  id: z.string().regex(idRe), version: z.string().max(20).optional(), ordre: z.number().int().optional(),
  histoire_id: z.string().max(80).optional(),
  fr: z.record(z.string(), z.any()).refine((o) => Object.keys(o).length > 0, 'Carte vide'),
  en: z.record(z.string(), z.any()).optional(), ar: z.record(z.string(), z.any()).optional(),
  nature: z.string().max(200).optional(), source: z.record(z.string(), z.any()).optional(),
}).passthrough();
const game = z.object({
  id: z.string().regex(idRe), version: z.string().max(20).optional(), ordre: z.number().int().optional(),
  tranches_age: z.array(z.enum(TQ_BANDS)).min(1).max(4),
  fr: z.object({
    titre: z.string().min(1).max(120), nombre_joueurs: z.string().max(120).optional(), duree_indicative: z.string().max(120).optional(),
    materiel: z.array(z.string().max(200)).max(12).optional(), regles_completes: z.array(z.string().min(1).max(500)).min(1).max(15),
    cartes: z.array(card).min(1).max(60),
  }).passthrough(),
  en: z.record(z.string(), z.any()).optional(), ar: z.record(z.string(), z.any()).optional(),
  nature: z.string().max(200).optional(), source: z.record(z.string(), z.any()).optional(),
}).passthrough();
export const gameImport = z.object({ elements: z.array(game).min(1).max(50) }).or(game.transform((x) => ({ elements: [x] })));

const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const sideOf = (x) => { if (!x) return {}; const { cartes, ...r } = x; return r; };

export async function importGames(elements) {
  const out = { created: 0, updated: 0, unchanged: 0, removedCards: 0, items: [] };
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const x of elements) {
      const texts = clean({ fr: sideOf(x.fr), en: sideOf(x.en), ar: sideOf(x.ar) });
      const row = { band: x.tranches_age[0], bands: [...new Set(x.tranches_age)], position: x.ordre ?? 0, texts, nature: x.nature ?? '', source: clean(x.source), version: x.version ?? '1.0.0' };
      const e = (await c.query('SELECT * FROM kid_games WHERE key = $1 FOR UPDATE', [x.id])).rows[0];
      let id, state = 'unchanged';
      if (!e) {
        id = (await c.query('INSERT INTO kid_games(key, version, band, bands, position, texts, nature, source) VALUES ($1,$2,$3,$8,$4,$5,$6,$7) RETURNING id', [x.id, row.version, row.band, row.position, texts, row.nature, row.source, row.bands])).rows[0].id;
        state = 'created';
      } else {
        id = e.id;
        if (e.band !== row.band || !same(e.bands, row.bands) || e.position !== row.position || !same(e.texts, texts) || e.nature !== row.nature || !same(e.source, row.source) || e.version !== row.version) {
          await c.query('UPDATE kid_games SET version=$2, band=$3, position=$4, texts=$5, nature=$6, source=$7, bands=$8, updated_at=now() WHERE id=$1', [id, row.version, row.band, row.position, texts, row.nature, row.source, row.bands]);
          state = 'updated';
        }
      }
      const keep = [];
      for (const [i, k] of x.fr.cartes.entries()) {
        const ct = clean({ fr: k.fr, en: k.en ?? {}, ar: k.ar ?? {} });
        const r = { position: k.ordre ?? i + 1, group: k.histoire_id ?? null, texts: ct, nature: k.nature ?? '', source: clean(k.source), version: k.version ?? '1.0.0' };
        keep.push(k.id);
        const ex = (await c.query('SELECT * FROM kid_game_cards WHERE key = $1 FOR UPDATE', [k.id])).rows[0];
        if (!ex) {
          await c.query('INSERT INTO kid_game_cards(game_id, key, version, position, group_key, texts, nature, source) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [id, k.id, r.version, r.position, r.group, ct, r.nature, r.source]);
          if (state === 'unchanged') state = 'updated';
        } else if (ex.game_id !== id || ex.position !== r.position || ex.group_key !== r.group || !same(ex.texts, ct) || ex.nature !== r.nature || !same(ex.source, r.source) || ex.version !== r.version) {
          await c.query('UPDATE kid_game_cards SET game_id=$2, version=$3, position=$4, group_key=$5, texts=$6, nature=$7, source=$8, updated_at=now() WHERE id=$1', [ex.id, id, r.version, r.position, r.group, ct, r.nature, r.source]);
          if (state === 'unchanged') state = 'updated';
        }
      }
      const gone = await c.query('DELETE FROM kid_game_cards WHERE game_id = $1 AND NOT (key = ANY($2::text[]))', [id, keep]);
      if (gone.rowCount) { out.removedCards += gone.rowCount; if (state === 'unchanged') state = 'updated'; }
      out[state]++; out.items.push({ key: x.id, state, cards: keep.length });
    }
    await c.query('COMMIT');
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
  return out;
}

async function langOf(id, wanted, db = pool) {
  const order = [wanted, 'fr', 'en', 'ar'].filter((l, i, a) => TQ_LANGS.includes(l) && a.indexOf(l) === i);
  const { rows } = await db.query(
    `SELECT l FROM unnest($2::text[]) WITH ORDINALITY AS u(l, n) WHERE kid_ok('game', $1::uuid, l) AND l = ANY(kid_game_langs($1::uuid)) ORDER BY n LIMIT 1`, [id, order]);
  return rows[0]?.l ?? null;
}

const head = (g, lang, wanted, extra = {}) => {
  const t = g.texts[lang] || {};
  return { id: g.id, lang, fallback: lang !== wanted, title: t.titre, players: t.nombre_joueurs || '', duration: t.duree_indicative || '', materials: t.materiel || [], rules: t.regles_completes || [], ...extra };
};

export async function gamesForKid(profile, wanted) {
  const { rows } = await pool.query(
    `SELECT g.id, g.texts, (SELECT count(*)::int FROM kid_game_cards c WHERE c.game_id = g.id) AS cards,
            EXISTS (SELECT 1 FROM kid_game_plays p WHERE p.profile_id = $1 AND p.game_id = g.id) AS played
       FROM kid_games g WHERE $2 = ANY(g.bands) ORDER BY g.position, g.created_at`, [profile.id, profile.band]);
  const out = [];
  for (const g of rows) { const lang = await langOf(g.id, wanted); if (lang) out.push(head(g, lang, wanted, { cards: g.cards, played: g.played })); }
  return out;
}

export async function gameForKid(profile, id, wanted) {
  const g = (await pool.query('SELECT id, bands, texts FROM kid_games WHERE id = $1', [id])).rows[0];
  if (!g || !g.bands.includes(profile.band)) return null;
  const lang = await langOf(id, wanted);
  if (!lang) return null;
  const cards = (await pool.query('SELECT id, group_key, texts FROM kid_game_cards WHERE game_id = $1 ORDER BY position, created_at', [id])).rows;
  return head(g, lang, wanted, { cards: cards.map((c) => ({ id: c.id, group: c.group_key, fields: c.texts[lang] })) });
}

/** « On a joué ! » : 2 points au Jardin, une seule fois par jeu (le déclencheur est idempotent). */
export async function playedGame(profile, id, wanted) {
  const g = (await pool.query('SELECT bands FROM kid_games WHERE id = $1', [id])).rows[0];
  if (!g || !g.bands.includes(profile.band) || !(await langOf(id, wanted))) return false;
  await pool.query('INSERT INTO kid_game_plays(profile_id, game_id) VALUES ($1, $2)', [profile.id, id]);
  return true;
}
