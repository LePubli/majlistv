// Administration → « Kids & familles » → Validation des contenus. Administrateur seulement.
//   GET  /admin/kids/review?state=pending|legacy|approved&kind=&page=      liste et compteurs
//   GET  /admin/kids/review/:kind/:id?lang=                              contenu complet + empreinte
//   POST /admin/kids/review/:kind/:id/approve  { lang, fingerprint }     visible des enfants
//   POST /admin/kids/review/:kind/:id/hide     { lang }                  masqué aux enfants
//   GET  /studio/kids/waiting?id=             Studio : MES contenus en attente de validation (organisateur, administrateur)
import { z } from 'zod';
import { presignGet } from '../storage.js';
import { KINDS, reviewCounts, reviewList, reviewState, loadContent, fingerprint, approve, withdraw, waitingFor } from '../kidReview.js';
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
  collection: 'collection', universe: 'univers ou thème',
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

  app.post('/admin/kids/review/:kind/:id/hide', adminOnly, async (req, reply) => {
    const p = params.parse(req.params);
    const b = z.object({ lang }).parse(req.body ?? {});
    if ((await withdraw({ ...p, lang: b.lang })) === 'missing') return missing(reply);
    req.auditSummary = `Kids : ${LABEL[p.kind]} ${p.id}${b.lang ? ` (${b.lang})` : ''} masqué aux enfants`;
    return { item: await reviewState(p.kind, p.id, b.lang), counts: await reviewCounts() };
  });
}
