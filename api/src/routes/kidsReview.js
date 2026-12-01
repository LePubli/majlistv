// Administration → « Kids & familles » → Validation des contenus. Administrateur seulement.
//   GET  /admin/kids/review?state=pending|legacy|approved&kind=&page=      liste et compteurs
//   GET  /admin/kids/review/:kind/:id?lang=                              contenu complet + empreinte
//   POST /admin/kids/review/:kind/:id/approve  { lang, fingerprint }     visible des enfants
//   POST /admin/kids/review/:kind/:id/hide     { lang }                  masqué aux enfants
//   POST /admin/kids/review/batch  { action: approve|hide|delete, items:[{kind,id,lang}] | filter:{state,kind} }   actions en lot
//   GET  /studio/kids/waiting?id=             Studio : MES contenus en attente de validation (organisateur, administrateur)
import { z } from 'zod';
import { presignGet } from '../storage.js';
import { KINDS, reviewCounts, reviewList, reviewState, loadContent, fingerprint, approve, withdraw, waitingFor, batchTargets, approveBatch, withdrawBatch, deleteBatch, BATCH_MAX } from '../kidReview.js';
import { importBody, importQuizzes } from '../kidTQuiz.js';
import { challengeImport, importChallenges } from '../kidChallenges.js';
import { gameImport, importGames } from '../kidGames.js';
import { voyageImport, importVoyage } from '../kidVoyage.js';
import { adaptQuiz, adaptChallenges, adaptVoyage } from '../kidAdapt.js';
import { adventureConfig, setAdventure, URL_RE } from '../kidAdventure.js';
import { pool } from '../db.js';
import { managedSpeakers } from '../channelAccess.js';
import { getSetting, isOn } from '../settings.js';

const params = z.object({ kind: z.enum(KINDS), id: z.guid() });
const lang = z.string().regex(/^([a-z]{2,3}(-[A-Za-z0-9]{2,8})?)?$/).default('');
const listQuery = z.object({
  state: z.enum(['pending', 'legacy', 'approved']).default('pending'),
  kind: z.enum(KINDS).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const LABEL = {
  talk: 'vidéo', quiz: 'quiz', subs: 'sous-titres', story: 'histoire du soir', short: 'short', series: 'série',
  collection: 'collection', universe: 'univers ou thème', tquiz: 'quiz thématique', challenge: 'défi du mois', game: 'jeu en famille', voyage: 'étape du Grand Voyage', adventure: 'La grande aventure (jeu 3D)',
};

const sign = async (key) => (key ? presignGet(key).catch(() => null) : null);

// Ce que l'administrateur doit voir pour décider : le contenu, plus des liens temporaires vers les images et les sons.
async function view(kind, content) {
  if (kind === 'talk') return { ...content, posterUrl: (await sign(content.poster_key)) || content.external_thumb || null };
  if (kind === 'story') {
    return { ...content, coverUrl: await sign(content.cover_key), chapters: await Promise.all(content.chapters.map(async (c) => ({ title: c.title, audioUrl: await sign(c.audio_key) }))) };
  }
  if (kind === 'short') {
    return { ...content, videoUrl: content.play === 'youtube' ? null : await sign(content.video_key), posterUrl: (await sign(content.poster_key)) || content.thumb_url || null };
  }
  if (kind === 'series') return { ...content, posterUrl: await sign(content.poster_key), coverUrl: await sign(content.cover_key) };
  return content;
}

export default async function kidsReviewRoutes(app) {
  const adminOnly = { preHandler: app.requireRole('admin') };
  const missing = (reply) => reply.code(404).send({ error: 'Contenu introuvable' });

  app.get('/studio/kids/waiting', { preHandler: app.requireRole('organizer', 'admin') }, async (req) => {
    const q = z.object({ id: z.guid().optional() }).parse(req.query);
    if (!isOn(await getSetting('kids_enabled'))) return { total: 0, items: [] };
    return waitingFor({ userId: req.user.sub, speakers: await managedSpeakers(req.user.sub), id: q.id ?? null });
  });

  // Quiz thématiques : import des fichiers JSON de ChatGPT (un quiz ou un lot « elements »). Rien n'est visible des enfants avant validation.
  app.post('/admin/kids/tquizzes/import', { ...adminOnly, bodyLimit: 2 * 1024 * 1024 }, async (req, reply) => {
    const b = importBody.safeParse(adaptQuiz(req.body ?? {}));
    if (!b.success) return reply.code(400).send({ error: `Fichier refusé : ${b.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`, code: 'bad_file' });
    const r = await importQuizzes(b.data.elements);
    req.auditSummary = `Kids : import de quiz thématiques (${r.created} créés, ${r.updated} modifiés, ${r.unchanged} inchangés)`;
    return r;
  });
  // Défis du mois : même principe (fichier JSON de ChatGPT, `mois` facultatif, validation par langue).
  app.post('/admin/kids/challenges/import', { ...adminOnly, bodyLimit: 2 * 1024 * 1024 }, async (req, reply) => {
    const b = challengeImport.safeParse(adaptChallenges(req.body ?? {}));
    if (!b.success) return reply.code(400).send({ error: `Fichier refusé : ${b.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`, code: 'bad_file' });
    const r = await importChallenges(b.data.elements);
    req.auditSummary = `Kids : import de défis du mois (${r.created} créés, ${r.updated} modifiés, ${r.unchanged} inchangés)`;
    return r;
  });
  // Jeux en famille : même principe (fichier JSON de ChatGPT, validation par langue).
  app.post('/admin/kids/games/import', { ...adminOnly, bodyLimit: 2 * 1024 * 1024 }, async (req, reply) => {
    const b = gameImport.safeParse(req.body ?? {});
    if (!b.success) return reply.code(400).send({ error: `Fichier refusé : ${b.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`, code: 'bad_file' });
    const r = await importGames(b.data.elements);
    req.auditSummary = `Kids : import de jeux en famille (${r.created} créés, ${r.updated} modifiés, ${r.unchanged} inchangés)`;
    return r;
  });
  // Grand Voyage : une étape par fichier (ou plusieurs dans « elements »), validation par langue.
  app.post('/admin/kids/voyage/import', { ...adminOnly, bodyLimit: 2 * 1024 * 1024 }, async (req, reply) => {
    const b = voyageImport.safeParse(adaptVoyage(req.body ?? {}));
    if (!b.success) return reply.code(400).send({ error: `Fichier refusé : ${b.error.issues.slice(0, 3).map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`, code: 'bad_file' });
    const r = await importVoyage(b.data.elements);
    req.auditSummary = `Kids : import du Grand Voyage (${r.created} créées, ${r.updated} modifiées, ${r.unchanged} inchangées)`;
    return r;
  });
  // La grande aventure : adresse du dossier du jeu (/aventure/…html) et version ; un changement remet « à valider ».
  app.get('/admin/kids/adventure', adminOnly, async () => adventureConfig());
  app.put('/admin/kids/adventure', adminOnly, async (req, reply) => {
    const b = z.object({ url: z.string().max(140).refine((u) => u === '' || URL_RE.test(u), 'Adresse attendue : /aventure/…/index.html'), version: z.string().max(30).regex(/^[A-Za-z0-9._-]*$/) }).safeParse(req.body ?? {});
    if (!b.success) return reply.code(400).send({ error: `Réglage refusé : ${b.error.issues[0].message}`, code: 'bad_adventure' });
    const r = await setAdventure(b.data);
    req.auditSummary = `Kids : réglage de la grande aventure (${b.data.url || 'aucune'} ${b.data.version})`;
    return r;
  });
  app.get('/admin/kids/tquizzes', adminOnly, async () => {
    const { rows } = await pool.query(
      `SELECT z.id, z.key, z.band, z.bands, z.version, z.texts -> 'fr' ->> 'titre' AS title, (SELECT count(*)::int FROM kid_tquestions q WHERE q.quiz_id = z.id) AS questions,
              kid_tq_langs(z.id) AS langs,
              ARRAY(SELECT r.lang FROM kid_reviews r WHERE r.kind = 'tquiz' AND r.item_id = z.id AND r.status <> 'pending' ORDER BY r.lang) AS approved
         FROM kid_tquizzes z ORDER BY z.band, z.position, z.key`);
    return { items: rows };
  });

  app.get('/admin/kids/review', adminOnly, async (req) => {
    const q = listQuery.parse(req.query);
    return { counts: await reviewCounts(), ...(await reviewList(q)) };
  });

  app.get('/admin/kids/review/:kind/:id', adminOnly, async (req, reply) => {
    const p = params.parse(req.params);
    const l = lang.parse(req.query?.lang);
    const item = await reviewState(p.kind, p.id, l);
    const content = item && (await loadContent(p.kind, p.id, l));
    if (!content) return missing(reply);
    reply.header('cache-control', 'no-store');
    return { item, content: await view(p.kind, content), fingerprint: fingerprint(content) };
  });

  app.post('/admin/kids/review/:kind/:id/approve', adminOnly, async (req, reply) => {
    const p = params.parse(req.params);
    const b = z.object({ lang, fingerprint: z.string().regex(/^[0-9a-f]{64}$/) }).parse(req.body ?? {});
    const r = await approve({ ...p, lang: b.lang, seen: b.fingerprint, userId: req.user.sub });
    if (r === 'missing') return missing(reply);
    if (r === 'changed') return reply.code(409).send({ error: 'Ce contenu a changé depuis son affichage : relisez-le avant de le valider.', code: 'changed' });
    req.auditSummary = `Kids : ${LABEL[p.kind]} ${p.id}${b.lang ? ` (${b.lang})` : ''} validé pour les enfants`;
    return { item: await reviewState(p.kind, p.id, b.lang), counts: await reviewCounts() };
  });


  // Actions en lot : sur une sélection ({ items }) ou sur tout ce que filtre l'écran ({ filter }). Suppression : contenus importés seulement.
  const batchBody = z.object({
    action: z.enum(['approve', 'hide', 'delete']),
    items: z.array(z.object({ kind: z.enum(KINDS), id: z.guid(), lang })).min(1).max(BATCH_MAX).optional(),
    filter: z.object({ state: z.enum(['pending', 'legacy', 'approved']), kind: z.enum(KINDS).optional() }).optional(),
  }).refine((b) => Boolean(b.items) !== Boolean(b.filter), { message: 'Donnez une sélection (items) OU un filtre (filter).' });
  app.post('/admin/kids/review/batch', { ...adminOnly, bodyLimit: 512 * 1024 }, async (req, reply) => {
    const b = batchBody.parse(req.body ?? {});
    const targets = await batchTargets(b);
    let result;
    if (b.action === 'approve') result = await approveBatch(targets, req.user.sub);
    else if (b.action === 'hide') result = await withdrawBatch(targets);
    else result = await deleteBatch(targets);
    const n = result.approved ?? result.hidden ?? result.deleted ?? 0;
    req.auditSummary = `Kids : ${b.action === 'approve' ? 'validation' : b.action === 'hide' ? 'masquage' : 'suppression'} en lot (${n} sur ${targets.length})`;
    return { ...result, total: targets.length, counts: await reviewCounts() };
  });

  app.post('/admin/kids/review/:kind/:id/hide', adminOnly, async (req, reply) => {
    const p = params.parse(req.params);
    const b = z.object({ lang }).parse(req.body ?? {});
    if ((await withdraw({ ...p, lang: b.lang })) === 'missing') return missing(reply);
    req.auditSummary = `Kids : ${LABEL[p.kind]} ${p.id}${b.lang ? ` (${b.lang})` : ''} masqué aux enfants`;
    return { item: await reviewState(p.kind, p.id, b.lang), counts: await reviewCounts() };
  });
}
