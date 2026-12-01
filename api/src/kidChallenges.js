// Mejliss Kids, étape 8 : défis du mois. Import des fichiers « lot » de ChatGPT, lecture pour l'enfant, « j'ai relevé le défi ».
// Un défi relevé devient une petite action en attente chez le parent (kid_actions) : le parent la valide, le Jardin donne alors 3 points.
import { z } from 'zod';
import { pool } from './db.js';
import { TQ_BANDS, TQ_LANGS } from './kidTQuiz.js';

const side = z.object({
  titre: z.string().max(120).optional(), consigne: z.string().max(500).optional(),
  etapes: z.array(z.string().max(300)).max(8).optional(), accompagnement: z.string().max(500).optional(), calendrier: z.string().max(300).optional(),
}).passthrough();
const item = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{2,80}$/),
  version: z.string().max(20).optional(), ordre: z.number().int().optional(),
  mois: z.number().int().min(1).max(12).optional(),
  tranches_age: z.array(z.enum(TQ_BANDS)).length(1, 'Une seule tranche d’âge par défi'),
  fr: side.extend({ titre: z.string().min(1).max(120), consigne: z.string().min(1).max(500), etapes: z.array(z.string().min(1).max(300)).min(1).max(8) }),
  en: side.optional(), ar: side.optional(),
  nature: z.string().max(200).optional(), source: z.record(z.string(), z.any()).optional(),
}).passthrough();
export const challengeImport = z.object({ elements: z.array(item).min(1).max(200) }).or(item.transform((x) => ({ elements: [x] })));

const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

export async function importChallenges(elements) {
  const out = { created: 0, updated: 0, unchanged: 0, items: [] };
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    for (const x of elements) {
      const row = { band: x.tranches_age[0], month: x.mois ?? null, position: x.ordre ?? 0, texts: clean({ fr: x.fr, en: x.en ?? {}, ar: x.ar ?? {} }), nature: x.nature ?? '', source: clean(x.source), version: x.version ?? '1.0.0' };
      const e = (await c.query('SELECT * FROM kid_challenges WHERE key = $1 FOR UPDATE', [x.id])).rows[0];
      let state = 'unchanged';
      if (!e) {
        await c.query('INSERT INTO kid_challenges(key, version, band, month, position, texts, nature, source) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [x.id, row.version, row.band, row.month, row.position, row.texts, row.nature, row.source]);
        state = 'created';
      } else if (e.band !== row.band || e.month !== row.month || e.position !== row.position || !same(e.texts, row.texts) || e.nature !== row.nature || !same(e.source, row.source) || e.version !== row.version) {
        await c.query('UPDATE kid_challenges SET version=$2, band=$3, month=$4, position=$5, texts=$6, nature=$7, source=$8, updated_at=now() WHERE id=$1', [e.id, row.version, row.band, row.month, row.position, row.texts, row.nature, row.source]);
        state = 'updated';
      }
      out[state]++; out.items.push({ key: x.id, state });
    }
    await c.query('COMMIT');
  } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
  return out;
}

async function langOf(id, wanted, db = pool) {
  const order = [wanted, 'fr', 'en', 'ar'].filter((l, i, a) => TQ_LANGS.includes(l) && a.indexOf(l) === i);
  const { rows } = await db.query(
    `SELECT l FROM unnest($2::text[]) WITH ORDINALITY AS u(l, n) WHERE kid_ok('challenge', $1::uuid, l) AND l = ANY(kid_ch_langs($1::uuid)) ORDER BY n LIMIT 1`, [id, order]);
  return rows[0]?.l ?? null;
}

/** Défis de ce mois pour la tranche d'âge de l'enfant (ceux du mois, plus ceux proposés tous les mois), validés, avec l'état de l'enfant. */
export async function challengesForKid(profile, wanted) {
  const { rows } = await pool.query(
    `SELECT c.id, c.month, c.texts, a.status, to_char(kid_today(), 'YYYY-MM') AS period
       FROM kid_challenges c
       LEFT JOIN kid_actions a ON a.challenge_id = c.id AND a.profile_id = $1 AND a.challenge_period = to_char(kid_today(), 'YYYY-MM')
      WHERE c.band = $2 AND (c.month IS NULL OR c.month = EXTRACT(month FROM kid_today())::int)
      ORDER BY c.position, c.created_at`, [profile.id, profile.band]);
  const out = [];
  for (const c of rows) {
    const lang = await langOf(c.id, wanted);
    if (!lang) continue;
    const t = c.texts[lang];
    out.push({ id: c.id, lang, fallback: lang !== wanted, title: t.titre, instruction: t.consigne, steps: t.etapes.length === 1 && t.etapes[0] === t.consigne ? [] : t.etapes, adultHelp: t.accompagnement || '', monthly: c.month != null, state: c.status === 'validated' ? 'validated' : c.status === 'claimed' ? 'claimed' : 'todo' });
  }
  return out;
}

/** « J'ai relevé le défi » : une petite action en attente chez le parent. Une fois par défi et par mois. */
export async function claimChallenge(profile, id, wanted) {
  const c = (await pool.query(`SELECT id, band, month, texts FROM kid_challenges WHERE id = $1`, [id])).rows[0];
  if (!c || c.band !== profile.band) return { error: 'not_found' };
  const now = (await pool.query(`SELECT EXTRACT(month FROM kid_today())::int AS m, to_char(kid_today(), 'YYYY-MM') AS p`)).rows[0];
  if (c.month != null && c.month !== now.m) return { error: 'not_found' };
  const lang = await langOf(id, wanted);
  if (!lang) return { error: 'not_found' };
  const title = String(c.texts[lang].titre).slice(0, 120);
  const r = await pool.query(
    `INSERT INTO kid_actions(profile_id, title, status, claimed_at, challenge_id, challenge_period) VALUES ($1, $2, 'claimed', now(), $3, $4)
     ON CONFLICT (profile_id, challenge_id, challenge_period) WHERE challenge_id IS NOT NULL DO NOTHING RETURNING id`, [profile.id, title, id, now.p]);
  return r.rowCount ? { ok: true } : { error: 'already' };
}
