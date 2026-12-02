// Accueil vitrine (étape 12.1) : bannière du haut + rangées (nouveautés, une par catégorie).
// GET /home est public ; l'image de la bannière personnalisée se règle côté admin.
import { z } from 'zod';
import { pool } from '../db.js';
import { presignGet, putObject, deleteObject } from '../storage.js';
import { visibleSql } from '../visibility.js';
import { getSetting, getNumber, isOn, saveSettings } from '../settings.js';
import * as ext from '../ext.js'; // étape M3a : séries fournies par le module series
import { featureOn } from '../features.js';
import { inCategorySql, adultSql } from '../taxonomy.js';
import { posterOfRow, SERIES_POSTER } from '../talkCards.js';

const HERO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const CARD = `t.id, t.title, t.speaker, t.language, t.access, t.source, t.video_ref, t.category_id AS "categoryId", c.name AS category, c.tr AS "categoryTr", t.level, (SELECT slug FROM formats WHERE id = t.format_id) AS format, 
  t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key, t.description`;
const FROM = 'FROM talks t LEFT JOIN category_names c ON c.id = t.category_id';
const clip = (s, n) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };

// Même mise en forme que les autres listes : lien de miniature temporaire, pas de clé interne.
async function card(r, { withDescription = false } = {}) { // summary : extrait pour la vignette agrandie
  const out = { ...r };
  out.posterUrl = await posterOfRow(r); // la sienne, sinon l'affiche de sa série, sinon celle de la plateforme
  out.summary = clip(r.description, withDescription ? 240 : 170);
  for (const k of ['poster_key', 'external_thumb', 'series_poster_key', 'description']) delete out[k];
  if (out.source === 'upload') delete out.video_ref;
  return out;
}

// Adresse de bouton acceptée : chemin du site ou lien https.
const safeLink = (u) => (/^\/(?!\/)/.test(u) || /^https:\/\//i.test(u) ? u : '');

// « Pour vous » (Amélioration 2.6) : conférences proches de celles que le membre a mises en favoris (poids 2) ou « à regarder plus tard » (poids 1).
// Proximité = même intervenant (poids ×2) + catégories communes. Sont exclues : les conférences déjà dans ces deux listes et celles déjà terminées.
export async function forYouTalks(userId, vis, size) {
  const useFav = await featureOn('favorites'); const useLater = await featureOn('watchlater');
  if (!useFav && !useLater) return [];
  const seeds = [useFav ? 'SELECT talk_id, 2 AS w FROM favorites WHERE user_id = $1' : '', useLater ? 'SELECT talk_id, 1 AS w FROM watch_later WHERE user_id = $1' : ''].filter(Boolean).join(' UNION ALL ');
  const { rows } = await pool.query(
    `WITH seeds AS (${seeds}),
          sp AS (SELECT lower(t.speaker) AS s, sum(sd.w)::int AS w FROM seeds sd JOIN talks t ON t.id = sd.talk_id WHERE coalesce(t.speaker, '') <> '' GROUP BY 1),
          cat AS (SELECT cid, sum(w)::int AS w FROM (
                    SELECT t.category_id AS cid, sd.w FROM seeds sd JOIN talks t ON t.id = sd.talk_id WHERE t.category_id IS NOT NULL
                    UNION ALL SELECT tc.category_id, sd.w FROM seeds sd JOIN talk_categories tc ON tc.talk_id = sd.talk_id) x GROUP BY cid)
     SELECT * FROM (
       SELECT ${CARD}, COALESCE((SELECT w FROM sp WHERE sp.s = lower(t.speaker)), 0) * 2
                + COALESCE((SELECT sum(w) FROM cat WHERE cat.cid = t.category_id OR cat.cid IN (SELECT tc.category_id FROM talk_categories tc WHERE tc.talk_id = t.id)), 0) AS score,
              COALESCE(t.publish_at, t.created_at) AS recent
         ${FROM}
        WHERE t.video_status = 'ready' AND ${vis}
          AND t.id NOT IN (SELECT talk_id FROM seeds)
          AND NOT EXISTS (SELECT 1 FROM watch_progress wp WHERE wp.user_id = $1 AND wp.talk_id = t.id AND wp.completed)) z
      WHERE score > 0 ORDER BY score DESC, recent DESC LIMIT $2`, [userId, size]);
  return rows.map(({ score, recent, ...x }) => x);
}

export default async function homeRoutes(app) {
  const adminOnly = { preHandler: app.requireRole('admin') };

  // Bande « Espace Kids » de l'accueil : les dernières vidéos Kids (aperçu seulement : un clic mène à l'espace Kids, où le parent choisit le profil).
  app.get('/home/kids', async () => {
    if (!isOn(await getSetting('kids_enabled'))) return { enabled: false, talks: [] };
    const { rows } = await pool.query(
      `SELECT t.id, t.title, t.speaker, t.access, t.kids_bands AS "kidsBands", t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key
         FROM talks t WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready' AND ${visibleSql('t')} AND kid_ok('talk', t.id)
        ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT 10`);
    for (const r of rows) { r.posterUrl = await posterOfRow(r); delete r.poster_key; delete r.external_thumb; delete r.series_poster_key; }
    return { enabled: true, talks: rows };
  });

  // Bloc « À la une » de l'accueil en blocs : les vidéos mises à la une (jusqu'à 5) ; à défaut, la plus récente (fallback = true).
  app.get('/home/featured', async () => {
    const vis = `${visibleSql('t')} AND ${adultSql('t')}`;
    let { rows } = await pool.query(`SELECT ${CARD} ${FROM} WHERE t.featured AND t.video_status = 'ready' AND ${vis} ORDER BY t.featured_at DESC LIMIT 5`);
    const fallback = rows.length === 0;
    if (fallback) rows = (await pool.query(`SELECT ${CARD} ${FROM} WHERE t.video_status = 'ready' AND ${vis} ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT 1`)).rows;
    return { fallback, items: await Promise.all(rows.map((r) => card(r, { withDescription: true }))) };
  });

  app.get('/home', async (req) => {
    const viewer = await app.optionalUser(req); // connecté : ses thèmes préférés passent en premier
    const mode = await getSetting('home_hero_mode');
    const size = await getNumber('home_row_size');
    const vis = `${visibleSql('t')} AND ${adultSql('t')}`; // catalogue adultes : sans les vidéos réservées aux enfants

    let hero = { mode: 'text' };
    if (mode === 'featured') {
      const { rows } = await pool.query(`SELECT ${CARD} ${FROM} WHERE t.featured AND t.video_status = 'ready' AND ${vis} ORDER BY t.featured_at DESC LIMIT 5`);
      if (rows.length) hero = { mode: 'featured', items: await Promise.all(rows.map((r) => card(r, { withDescription: true }))) };
    } else if (mode === 'custom') {
      const key = await getSetting('home_hero_image_key');
      hero = {
        mode: 'custom',
        title: await getSetting('home_hero_title'), subtitle: await getSetting('home_hero_subtitle'),
        ctaLabel: await getSetting('home_hero_cta_label'), ctaUrl: safeLink(await getSetting('home_hero_cta_url')),
        videoUrl: /^https:\/\//i.test(await getSetting('home_hero_video_url')) ? await getSetting('home_hero_video_url') : '',
        imageUrl: key ? await presignGet(key) : null,
      };
    }

    const rows = [];
    if (isOn(await getSetting('home_row_new'))) {
      const r = await pool.query(`SELECT ${CARD} ${FROM} WHERE t.video_status = 'ready' AND ${vis} ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT $1`, [size]);
      if (r.rows.length) rows.push({ key: 'new', title: null, talks: await Promise.all(r.rows.map((x) => card(x))) });
    }
    // « Pour vous » : seulement pour un membre connecté qui a des favoris ou des conférences à regarder plus tard.
    if (viewer && isOn(await getSetting('home_row_foryou'))) {
      const fy = await forYouTalks(viewer.sub, vis, size);
      if (fy.length) rows.push({ key: 'foryou', title: null, talks: await Promise.all(fy.map((x) => card(x))) });
    }
    if (isOn(await getSetting('home_row_series')) && (await featureOn('series'))) {
      const list = await ext.call('series.list', [], { limit: size });
      if (list.length) rows.push({ key: 'series', title: null, series: list });
    }
    // « Pour commencer » : les vidéos de niveau débutant, pour un visiteur qui découvre le sujet.
    if (isOn(await getSetting('home_row_beginner'))) {
      const r = await pool.query(`SELECT ${CARD} ${FROM} WHERE t.level = 'beginner' AND t.video_status = 'ready' AND ${vis} ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT $1`, [size]);
      if (r.rows.length) rows.push({ key: 'beginner', title: null, talks: await Promise.all(r.rows.map((x) => card(x))) });
    }
    if (isOn(await getSetting('home_rows_categories'))) {
      // Une rangée par catégorie principale (sous-catégories et catégories supplémentaires comprises), les plus fournies d'abord.
      // Les vidéos sans catégorie n'ont pas de rangée (elles sont dans « Nouveautés »).
      const { rows: cats } = await pool.query(
        `SELECT c.id, c.name, (SELECT count(*)::int FROM talks t WHERE t.video_status = 'ready' AND ${vis} AND ${inCategorySql('t', 'c.id')}) AS n
           FROM categories c WHERE c.parent_id IS NULL ORDER BY n DESC, c.name LIMIT 12`);
      for (const c of cats.filter((x) => x.n > 0)) {
        const r = await pool.query(`SELECT ${CARD} ${FROM} WHERE ${inCategorySql('t', 1)} AND t.video_status = 'ready' AND ${vis} ORDER BY COALESCE(t.publish_at, t.created_at) DESC LIMIT $2`, [c.id, size]);
        rows.push({ key: `cat:${c.id}`, title: c.name, categoryId: c.id, total: c.n, talks: await Promise.all(r.rows.map((x) => card(x))) });
      }
    }
    // Thèmes préférés du visiteur : leurs rangées viennent d'abord (après « Nouveautés »), marquées forYou.
    if (viewer) {
      const favIds = (await pool.query('SELECT favorite_categories AS c FROM users WHERE id = $1', [viewer.sub])).rows[0]?.c || [];
      // Un thème préféré peut être une sous-catégorie : la rangée de sa catégorie principale est « pour vous ».
      const fav = favIds.length ? (await pool.query('SELECT DISTINCT COALESCE(parent_id, id) AS top FROM categories WHERE id = ANY($1::int[])', [favIds])).rows.map((r) => r.top) : [];
      if (fav.length) {
        for (const r of rows) r.forYou = r.categoryId != null && fav.includes(r.categoryId);
        const top = (r) => ['new', 'foryou', 'series', 'beginner'].includes(r.key);
        const head = rows.filter(top); const mine = rows.filter((r) => !top(r) && r.forYou); const rest = rows.filter((r) => !top(r) && !r.forYou);
        rows.splice(0, rows.length, ...head, ...mine, ...rest);
      }
    }
    return { hero, rows };
  });

  // « Dans la même veine » (fiche vidéo) : même intervenant d'abord, puis même catégorie, puis les plus récentes pour compléter.
  app.get('/talks/:id/similar', async (req, reply) => {
    const { id } = z.object({ id: z.guid() }).parse(req.params);
    const vis = `${visibleSql('t')} AND ${adultSql('t')}`;
    const cur = (await pool.query('SELECT speaker, category_id FROM talks WHERE id = $1', [id])).rows[0];
    if (!cur) return reply.code(404).send({ error: 'Vidéo introuvable' });
    const size = Math.min(await getNumber('home_row_size'), 12);
    const { rows } = await pool.query(
      `SELECT ${CARD}, (CASE WHEN $2 <> '' AND lower(t.speaker) = lower($2) THEN 2 ELSE 0 END + CASE WHEN $3::int IS NOT NULL AND (t.category_id = $3 OR EXISTS (SELECT 1 FROM talk_categories tc WHERE tc.talk_id = t.id AND tc.category_id = $3)) THEN 1 ELSE 0 END) AS score
         ${FROM} WHERE t.id <> $1 AND t.video_status = 'ready' AND ${vis}
        ORDER BY score DESC, COALESCE(t.publish_at, t.created_at) DESC LIMIT $4`, [id, cur.speaker || '', cur.category_id, size]);
    return Promise.all(rows.map((r) => { const { score, ...x } = r; return card(x); }));
  });

  // Image de la bannière personnalisée (JPEG / PNG / WebP en data-URL, 2,5 Mo max).
  app.post('/admin/home/hero-image', { ...adminOnly, bodyLimit: 4 * 1024 * 1024 }, async (req, reply) => {
    const { image } = z.object({ image: z.string().max(3_500_000) }).parse(req.body ?? {});
    const m = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return reply.code(400).send({ error: 'Image JPEG, PNG ou WebP attendue' });
    const buf = Buffer.from(m[2], 'base64');
    const magic = (m[1] === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8)
      || (m[1] === 'image/png' && buf.subarray(1, 4).toString() === 'PNG')
      || (m[1] === 'image/webp' && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP');
    if (!magic || buf.length > 2.5 * 1024 * 1024) return reply.code(400).send({ error: 'Image invalide ou trop lourde (2,5 Mo maximum)' });
    const old = await getSetting('home_hero_image_key');
    const key = `site/hero-${Date.now()}.${HERO_TYPES[m[1]]}`;
    await putObject(key, buf, m[1]);
    await saveSettings({ home_hero_image_key: key }, req.user.sub);
    if (old?.startsWith('site/')) await deleteObject(old).catch(() => {});
    return reply.code(201).send({ imageUrl: await presignGet(key) });
  });

  app.get('/admin/home/hero-image', adminOnly, async () => {
    const key = await getSetting('home_hero_image_key');
    return { imageUrl: key ? await presignGet(key) : null };
  });

  app.delete('/admin/home/hero-image', adminOnly, async (req, reply) => {
    const old = await getSetting('home_hero_image_key');
    await saveSettings({ home_hero_image_key: null }, req.user.sub);
    if (old?.startsWith('site/')) await deleteObject(old).catch(() => {});
    return reply.code(204).send();
  });
}
