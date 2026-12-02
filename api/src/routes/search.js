// Recherche dans le catalogue : Meilisearch si configuré (fautes de frappe tolérées, extraits, passages horodatés),
// sinon recherche SQL simple. Les extraits de transcription d'une vidéo premium ne sont montrés qu'aux
// personnes qui y ont accès (abonné, propriétaire, admin).
import { inCategorySql, adultSql } from '../taxonomy.js';
import { z } from 'zod';
import { visibleSql } from '../visibility.js';
import { pool } from '../db.js';
import { presignGet } from '../storage.js';
import { hasActiveSubscription } from '../access.js';
import { saleMap, notOnSaleSql } from '../sales.js';
import { INDEX, meili, meiliConf, queryWords } from '../search.js';
import { filterShape, filterSql, hasFilters } from '../talkFilters.js';
import * as ext from '../ext.js'; // étape M3a : séries fournies par le module series
import { posterOfRow, SERIES_POSTER } from '../talkCards.js';

const schema = z.object({
  q: z.string().trim().min(1).max(100),
  category: z.coerce.number().int().positive().optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
  offset: z.coerce.number().int().min(0).max(1000).default(0),
  ...filterShape, // phase 5 : langue, audio, sous-titres, durée, progression, ressources
});

const CARD = `t.id, t.title, t.speaker, t.language, t.access, t.source, t.video_ref, t.organizer_id, c.name AS category, c.tr AS "categoryTr", t.level, (SELECT slug FROM formats WHERE id = t.format_id) AS format, 
  t.duration_seconds AS "durationSeconds", t.poster_key, t.external_thumb, ${SERIES_POSTER} AS series_poster_key, t.description`;
const PRE = '⟦';
const POST = '⟧';

// Extrait le plus parlant : d'abord la transcription, puis les traductions, puis la description.
function pickSnippet(f, canSeeText) {
  const order = canSeeText ? ['transcript', 'transcriptOther', 'description'] : ['description'];
  for (const k of order) if (f?.[k] && f[k].includes(PRE)) return { field: k, text: f[k] };
  return null;
}

export default async function searchRoutes(app) {
  app.get('/search', async (req) => {
    const p = schema.parse(req.query);
    const viewer = await app.optionalUser(req);
    const subscriber = viewer ? await hasActiveSubscription(viewer.sub) : false;
    // Contenu en vente à l'unité : transcription visible seulement après achat (canSee est complété plus bas, une fois les résultats connus).
    let onSale = new Map();
    const staff = (row) => viewer && (viewer.role === 'admin' || viewer.sub === row.organizer_id);
    const canSee = (row) => {
      const s = onSale.get(row.id);
      if (s) return Boolean(s.owned) || staff(row);
      return row.access === 'free' || subscriber || staff(row);
    };

    // Avec des filtres, Meilisearch ne sait pas tout filtrer : on lui demande les 200 meilleurs résultats, puis PostgreSQL filtre
    // et on pagine nous-mêmes (sinon les pages seraient incomplètes et le total faux).
    const wide = hasFilters(p) || Boolean(p.level);
    let engine = 'sql';
    let ids = null;
    let total = 0;
    const formatted = new Map();
    const c = await meiliConf();
    if (c) {
      try {
        const r = await meili(c, 'POST', `/indexes/${INDEX}/search`, {
          q: p.q, limit: wide ? 200 : p.limit, offset: wide ? 0 : p.offset,
          filter: p.category ? ['showAdults != false', `categoryIds = ${p.category}`] : ['showAdults != false'],
          attributesToRetrieve: ['id'],
          attributesToCrop: ['transcript', 'transcriptOther', 'description'], cropLength: 24, cropMarker: '…',
          attributesToHighlight: ['title', 'speaker', 'transcript', 'transcriptOther', 'description'], highlightPreTag: PRE, highlightPostTag: POST,
        }, 5000);
        ids = r.hits.map((h) => h.id);
        total = r.estimatedTotalHits ?? ids.length;
        for (const h of r.hits) formatted.set(h.id, h._formatted);
        engine = 'meilisearch';
      } catch (err) {
        req.log.warn(`Recherche Meilisearch indisponible, repli SQL : ${err.message}`);
      }
    }

    let rows;
    if (ids) {
      const vals = [ids];
      let where = `t.id = ANY($1) AND t.video_status = 'ready' AND ${visibleSql('t')} AND ${adultSql('t')}`;
      if (p.level) { vals.push(p.level); where += ` AND t.level = $${vals.length}`; }
      where += ' ' + (await filterSql(p, vals, viewer?.sub ?? null));
      const res = await pool.query(`SELECT ${CARD} FROM talks t LEFT JOIN category_names c ON c.id = t.category_id WHERE ${where}`, vals);
      const byId = new Map(res.rows.map((r) => [r.id, r]));
      rows = ids.map((id) => byId.get(id)).filter(Boolean);
      if (wide) { total = rows.length; rows = rows.slice(p.offset, p.offset + p.limit); }
    } else {
      // Repli SQL : $1 mot cherché, $2 catégorie, $3 limite, $4 décalage, puis les filtres.
      const q = p.q.replace(/[%_\\]/g, '\\$&');
      const vals = [q, p.category ?? null, p.limit, p.offset];
      const extra = await filterSql(p, vals, viewer?.sub ?? null);
      const where = `t.video_status = 'ready' AND ${visibleSql('t')}
        AND (t.title ILIKE '%' || $1 || '%' OR t.speaker ILIKE '%' || $1 || '%' OR t.description ILIKE '%' || $1 || '%'
             OR (${viewer?.role === 'admin' ? 'TRUE' : subscriber ? notOnSaleSql('talk', 't.id') : `t.access = 'free' AND ${notOnSaleSql('talk', 't.id')}`} AND t.transcript_text ILIKE '%' || $1 || '%'))
        AND ($2::int IS NULL OR ${inCategorySql('t', 2)})
        AND ${adultSql('t')}
        AND (${p.level ? `t.level = '${p.level}'` : 'TRUE'}) ${extra}`;
      // Le décompte réutilise les mêmes paramètres : $3 et $4 y sont cités pour que PostgreSQL les accepte.
      total = (await pool.query(`SELECT count(*)::int AS n FROM talks t WHERE ${where} AND $3::int IS NOT NULL AND $4::int IS NOT NULL`, vals)).rows[0].n;
      rows = (await pool.query(`SELECT ${CARD} FROM talks t LEFT JOIN category_names c ON c.id = t.category_id WHERE ${where}
        ORDER BY t.created_at DESC LIMIT $3 OFFSET $4`, vals)).rows;
    }

    onSale = await saleMap('talk', rows.map((r) => r.id), viewer?.sub ?? null);
    // Une vidéo réservée n'apparaît pas parce qu'un mot figure dans sa transcription (on pourrait la deviner mot par mot) :
    // pour qui n'y a pas accès, il faut une correspondance dans le titre, l'intervenant ou la description.
    if (engine === 'meilisearch') rows = rows.filter((r) => canSee(r) || ['title', 'speaker', 'description'].some((k) => formatted.get(r.id)?.[k]?.includes(PRE)));

    // Passages horodatés (vidéos envoyées accessibles) : jusqu'à 3 par vidéo, dans l'ordre de la vidéo.
    // Mots de la requête + mots réellement trouvés par Meilisearch (corrige les fautes de frappe : « relativitée » → « relativité »).
    const found = [];
    for (const f of formatted.values()) {
      for (const k of ['transcript', 'transcriptOther']) {
        for (const m of (f?.[k] || '').matchAll(/⟦([^⟧]{3,40})⟧/g)) found.push(m[1]);
      }
    }
    const words = [...new Set([...queryWords(p.q), ...queryWords(found.join(' '))])].slice(0, 10);
    const momentIds = rows.filter((r) => canSee(r)).map((r) => r.id); // toutes sources : YouTube / Vimeo transcrits aussi
    const moments = new Map();
    if (words.length && momentIds.length) {
      const pats = words.map((w) => `%${w.replace(/[%_\\]/g, '\\$&')}%`);
      const { rows: segs } = await pool.query(
        `SELECT talk_id, start_ms, text FROM (
           SELECT s.talk_id, s.start_ms, s.text,
                  row_number() OVER (PARTITION BY s.talk_id ORDER BY (s.lang = t.transcript_language) DESC, s.start_ms) AS rn
           FROM transcript_segments s JOIN talks t ON t.id = s.talk_id
           WHERE s.talk_id = ANY($1) AND s.text ILIKE ANY($2)) x
         WHERE rn <= 3 ORDER BY talk_id, start_ms`, [momentIds, pats]);
      for (const s of segs) {
        if (!moments.has(s.talk_id)) moments.set(s.talk_id, []);
        moments.get(s.talk_id).push({ ms: s.start_ms, text: s.text.length > 160 ? s.text.slice(0, 157) + '…' : s.text });
      }
    }

    const labels = await ext.call('series.episodeLabels', () => new Map(), rows.map((r) => r.id)); // place de chaque résultat dans une série
    const hits = [];
    for (const r of rows) {
      const see = canSee(r);
      const snip = pickSnippet(formatted.get(r.id), see);
      hits.push({
        id: r.id, title: r.title, speaker: r.speaker, language: r.language, access: r.access, source: r.source, level: r.level,
        video_ref: r.source === 'upload' ? undefined : r.video_ref, category: r.category, durationSeconds: r.durationSeconds,
        posterUrl: await posterOfRow(r),
        snippet: snip ? snip.text : null,
        snippetFrom: snip ? snip.field : null,
        moments: moments.get(r.id) || [],
        series: labels.get(r.id) || null,
      });
    }
    // Séries dont le titre, l'intervenant ou la présentation contiennent la recherche (première page seulement).
    const series = p.offset === 0 ? await ext.call('series.list', [], { limit: 6, q: p.q, category: p.category || null, level: p.level || null }) : [];
    return { engine, total, hits, series, markers: [PRE, POST] };
  });
}
