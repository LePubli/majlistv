// Point d'entrée de l'API Mejliss TV.
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import jwt from '@fastify/jwt';
import { z } from 'zod';
import { config } from './config.js';
import { pool, migrate, ensureAdmin, withMigrationLock } from './db.js';
import authRoutes from './routes/auth.js';
import profilesRoutes from './routes/profiles.js';
import adminRoutes from './routes/admin.js';
import talksRoutes from './routes/talks.js';
import categoriesAdminRoutes from './routes/categoriesAdmin.js'; // nouveau catalogue, phase 2
import catalogueCategoriesRoutes from './routes/catalogueCategories.js'; // nouveau catalogue, phase 3
import uploadRoutes from './routes/uploads.js';
import mediaImportRoutes from './routes/mediaImport.js'; // étape Import : copier une vidéo externe chez nous
import hlsRoutes from './routes/hls.js';
import transcriptRoutes from './routes/transcripts.js';
import billingRoutes from './routes/billing.js';
import pricingRegionsRoutes from './routes/pricingRegions.js';
import { ensureCors } from './storage.js';
import { getSetting, getNumber, isOn } from './settings.js';
import { currentUser } from './userstate.js';
import settingsRoutes from './routes/settings.js';
import libraryRoutes from './routes/library.js';
import todayRoutes from './routes/today.js';
import searchRoutes from './routes/search.js';
import seoRoutes from './routes/seo.js';
import legalRoutes from './routes/legal.js';
import importRoutes from './routes/imports.js';
import watchRoutes from './routes/watch.js';
import twoFactorRoutes from './routes/twofactor.js'; // étape 31 : double authentification
import tvLoginRoutes from './routes/tvLogin.js'; // application TV : connexion par code (migration 117)
import healthRoutes from './routes/health.js'; // étape 29 : santé du serveur
import backupRoutes from './routes/backup.js'; // étape 37 : rapports de sauvegarde
import errorsRoutes from './routes/errors.js'; // étape 39 : suivi des erreurs
import { recordError, startErrors } from './errors.js';
import { startHealth } from './health.js';
import gdprRoutes from './routes/gdpr.js'; // étape 36 : exporter / supprimer ses données
import salesRoutes from './routes/sales.js';
import liveTvRoutes from './routes/liveTv.js'; // TV en direct (indépendante des événements) // étape C-1 : contenus payants à l'unité
import { applySalePaid, applySaleRefund } from './sales.js';
import lifecycleRoutes from './routes/lifecycle.js'; // étape 33 : e-mails de cycle de vie
import { startLifecycle } from './lifecycle.js';
import experimentsRoutes from './routes/experiments.js'; // amélioration 7.2 : tests A/B
import menusRoutes from './routes/menus.js'; // projet Menus : menus nommés et emplacements
import adsRoutes from './routes/ads.js'; // étape 24c : publicité plein écran au lancement de l'application
import cardsRoutes from './routes/cards.js';
import homeRoutes from './routes/home.js';
import dashboardRoutes from './routes/dashboard.js';
import financeRoutes from './routes/finance.js';
import kidsAdminRoutes from './routes/kidsAdmin.js';
import kidsReviewRoutes from './routes/kidsReview.js';
import subtitleQualityRoutes from './routes/subtitleQuality.js';
import studioContentRoutes from './routes/studio_content.js';
import themesRoutes from './routes/themes.js';
import appearanceRoutes from './routes/appearance.js'; // étape I1 : Admin → Apparence (thème du site)
import textsRoutes from './routes/texts.js'; // étape I2 : Admin → Textes (textes modifiables)
import themePackRoutes from './routes/themePacks.js'; // lot T : thèmes uploadables Mejliss (.zip)
import extPackRoutes from './routes/extPacks.js'; // lot X1 : extensions déclaratives Mejliss (.zip)
import { reloadExtensions } from './extensions.js';
import pagesRoutes from './routes/pages.js'; // étape I3 : Admin → Pages (pages en blocs)
import moderationRoutes from './routes/moderation.js';
import activityRoutes from './routes/activity.js'; // étape S3 : Studio → Activité (pause, priorité, plage horaire)
import overviewRoutes from './routes/overview.js'; // étape S3 : tableau de bord et contenus du Studio
import moduleRoutes, { discoverModules, registerModules, migrateModules, allModules, startModules } from './modules.js'; // étape M1 : socle des modules (api/src/modules/<id>/)
import { startAudit } from './audit.js';
import featureRoutes, { registerFeatureGuard, allFeatures } from './features.js';
import speakersRoutes from './routes/speakers.js';
import formatRoutes from './routes/formats.js'; // étape B : formats de contenu et page Catalogue
import * as ext from './ext.js'; // étape M3a : le menu « Séries » n'apparaît que s'il y a une série (fournie par le module series)
import { startMailer } from './mailer.js';
import { startWatchAuto } from './watchAdd.js';
import { startAiAuto } from './aiAuto.js';
import aiAutoRoutes from './routes/aiAuto.js';
import { reqSerializer } from './logRedact.js'; // relecture 25/11 : jetons masqués dans le journal
import { startSearchSync } from './search.js';

// trustProxy : liste des proxys de confiance ('loopback' = le nginx local), et surtout pas « true »,
// qui ferait confiance à l'en-tête X-Forwarded-For envoyé par le visiteur lui-même — de quoi
// contourner les limites de débit et tenter une force brute sur /auth/login. Voir config.js.
const app = Fastify({ logger: { serializers: { req: reqSerializer } }, trustProxy: config.trustProxy });

await app.register(helmet);
await app.register(cors, { origin: config.corsOrigin.split(','), credentials: true });
// 100 requêtes par minute et par adresse ; RATE_LIMIT_MAX (facultatif) sert aux tests automatiques, qui en font davantage.
await app.register(rateLimit, { max: Number(process.env.RATE_LIMIT_MAX) || 100, timeWindow: '1 minute' });
await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: config.jwtExpires } });
startAudit(app); // journal des actions de l'équipe (étape 20) : à poser AVANT les routes pour qu'elles en héritent
registerFeatureGuard(app); // étape A : routes des fonctions coupées fermées, mode maintenance — aussi AVANT les routes

// Vérifie le token JWT, puis que le compte existe toujours, n'est pas suspendu, et applique son rôle actuel.
app.decorate('authenticate', async (req, reply) => {
  try {
    await req.jwtVerify();
  } catch {
    return reply.code(401).send({ error: 'Non authentifié' });
  }
  const user = await currentUser(req.user.sub, req.user.iat);
  if (!user) return reply.code(401).send({ error: 'Compte indisponible' });
  req.user.role = user.role;
  req.user.account = user.account; // compte principal (abonnement, facturation, profils enfants) : = sub pour le profil principal
  if (!req.user.kid) void ext.emit('user.active', req.user.sub).catch(() => {}); // mois d'activité (cohortes) : sans attendre, sans jamais gêner la requête
  // Jeton « espace enfant » : il ne sert qu'aux routes marquées config.kidOk (étape 26.1) ; partout ailleurs il est refusé.
  if (req.user.kid && !req.routeOptions?.config?.kidOk) return reply.code(403).send({ error: 'Espace enfant : action réservée au parent', code: 'kid_mode' });
});

// Utilisateur connecté s'il y en a un (sinon null) : pages publiques qui varient selon l'abonné.
app.decorate('optionalUser', async (req) => {
  try { await req.jwtVerify(); } catch { return null; }
  if (req.user.kid) return null; // un jeton enfant est traité comme un visiteur anonyme, sauf là où l'espace enfant est prévu (kidContext)
  const u = await currentUser(req.user.sub, req.user.iat);
  if (u) void ext.emit('user.active', req.user.sub).catch(() => {});
  return u;
});

// Contexte « espace enfant » : { profile, parent } si le jeton est un jeton enfant valide, sinon null.
app.decorate('kidContext', async (req) => {
  try { await req.jwtVerify(); } catch { return null; }
  if (!req.user.kid) return null;
  const parent = await currentUser(req.user.sub, req.user.iat);
  if (!parent) return null;
  const { rows } = await pool.query('SELECT * FROM kid_profiles WHERE id = $1 AND user_id = $2', [req.user.kid, req.user.sub]);
  return rows[0] ? { profile: rows[0], parent, from: req.user.from || null } : null;
});

// Vérifie le token puis le rôle (ex. app.requireRole('admin')).
app.decorate('requireRole', (...roles) => async (req, reply) => {
  await app.authenticate(req, reply);
  if (reply.sent) return reply;
  if (!roles.includes(req.user.role)) {
    return reply.code(403).send({ error: 'Accès refusé' });
  }
});

// Messages de validation par défaut en français (zod 4) ; les messages écrits à la main dans les schémas restent prioritaires.
z.config(z.locales.fr());

// Erreurs de validation (zod) -> 400.
app.setErrorHandler((err, req, reply) => {
  if (err.name === 'ZodError') {
    return reply.code(400).send({ error: 'Données invalides', details: err.issues });
  }
  req.log.error(err);
  // Étape 39 : les erreurs serveur (pas les refus 4xx) sont enregistrées dans Admin → Erreurs, sans attendre ni bloquer la réponse.
  if (!err.statusCode || err.statusCode >= 500) {
    void recordError({ source: 'api', message: err.message, stack: err.stack, route: req.routeOptions?.url || req.url, method: req.method, status: err.statusCode || 500, userAgent: String(req.headers['user-agent'] || '') });
  }
  reply.code(err.statusCode || 500).send({ error: err.statusCode ? err.message : 'Erreur serveur' });
});

app.get('/health', async () => {
  await pool.query('SELECT 1');
  return { status: 'ok' };
});

// Identifiant de lecteur Dailymotion : lettres et chiffres seulement (il sert à bâtir l'adresse d'un script), sinon rien.
const dailymotionPlayerId = (v) => (/^[A-Za-z0-9]{3,20}$/.test(String(v || '').trim()) ? String(v).trim() : '');

// Configuration publique (nom de l'application) utilisée par les front-ends.
app.get('/config', async () => {
  const on = async (k) => isOn(await getSetting(k));
  const show = {};
  for (const k of ['access', 'duration', 'speaker', 'category', 'language', 'description', 'favorite', 'progress']) show[k] = await on(`card_show_${k}`);
  // Le menu « Séries » n'apparaît que s'il y a au moins une série à montrer.
  const features = await allFeatures();
  const hasSeries = features.series && (await ext.call('series.list', [], { limit: 1 })).length > 0;
  const hasBooks = features.books && (await pool.query("SELECT 1 FROM books b WHERE b.published AND (EXISTS (SELECT 1 FROM book_files f WHERE f.book_id = b.id AND f.rights_confirmed) OR EXISTS (SELECT 1 FROM book_links l WHERE l.book_id = b.id)) LIMIT 1")).rowCount > 0;
  // Fonction Prière (étape 23a) : réglages par défaut de l'administrateur ; les horaires sont calculés côté site / application.
  const prayer = features.prayer ? {
    defaultEnabled: await on('mod_prayer_default_enabled'), pill: await on('mod_prayer_pill'), method: await getSetting('mod_prayer_method'), asr: await getSetting('mod_prayer_asr'),
    blockMinutes: await getNumber('mod_prayer_block_minutes'), maxBlockMinutes: await getNumber('mod_prayer_max_block_minutes'), city: await getSetting('mod_prayer_city'),
    // Amélioration 4.3 : même décalage de la date hégirienne que les saisons (Admin → Paramètres → Saisons), -2 à +2 jours.
    hijriOffset: Math.max(-2, Math.min(2, Math.round(await getNumber('hijri_offset_days')) || 0)),
  } : null;
  return {
    // Thème visuel (« Classique » ou « Nuit et or ») : celui par défaut et le choix laissé au visiteur.
    skin: { def: ['nuit', 'bleu', 'premium'].includes(await getSetting('skin_default')) ? await getSetting('skin_default') : 'classique', choice: await on('skin_choice') },
    prayer, features, modules: await allModules(), hasSeries, hasBooks, stats: await on('stats_enabled'), appName: await getSetting('app_name'), trialDays: Number(await getSetting('trial_days')) || 0, dailymotionPlayerId: dailymotionPlayerId(await getSetting('dailymotion_player_id')),
    // Réglages des vignettes (Admin → Paramètres → Vignettes) : le site les applique tels quels.
    cards: { hover: await on('card_hover'), preview: await on('card_preview'), previewDelay: await getNumber('card_preview_delay'), previewSeconds: await getNumber('card_preview_seconds'), show },
  };
});

await discoverModules(app.log); // fiches des modules + réglages qu'ils déclarent (avant les routes)
await app.register(featureRoutes);
await app.register(moduleRoutes);
await app.register(authRoutes);
await app.register(profilesRoutes);
await app.register(adminRoutes);
await app.register(talksRoutes);
await app.register(catalogueCategoriesRoutes); // nouveau catalogue, phase 3 : catégories publiques
await app.register(categoriesAdminRoutes); // nouveau catalogue, phase 2 : administration de la taxonomie
await app.register(formatRoutes);
await app.register(uploadRoutes);
await app.register(mediaImportRoutes);
await app.register(hlsRoutes);
await app.register(transcriptRoutes);
await app.register(billingRoutes);
await app.register(pricingRegionsRoutes);
await app.register(settingsRoutes);
await app.register(libraryRoutes);
await app.register(todayRoutes);
await app.register(searchRoutes);
await app.register(seoRoutes);
await app.register(legalRoutes);
await app.register(importRoutes);
await app.register(watchRoutes);
await app.register(aiAutoRoutes);
await app.register(adsRoutes);
await app.register(experimentsRoutes);
await app.register(menusRoutes);
await app.register(healthRoutes);
await app.register(backupRoutes);
await app.register(errorsRoutes);
await app.register(lifecycleRoutes);
await app.register(gdprRoutes);
await app.register(twoFactorRoutes);
await app.register(tvLoginRoutes);
await app.register(salesRoutes);
await app.register(liveTvRoutes);
// Paiement unique confirmé / remboursé : contenus payants à l'unité (les cartes cadeaux réagissent de leur côté).
ext.on('stripe.checkout.payment', (client, session) => (session.metadata?.sale_purchase_id ? applySalePaid(client, session) : false));
ext.on('stripe.charge.refunded', applySaleRefund);
await app.register(studioContentRoutes);
await app.register(themesRoutes);
await app.register(appearanceRoutes);
await app.register(textsRoutes);
await app.register(pagesRoutes);
await app.register(themePackRoutes);
await app.register(extPackRoutes);
await app.register(moderationRoutes);
await app.register(activityRoutes);
await app.register(overviewRoutes);
await app.register(speakersRoutes);
await app.register(dashboardRoutes);
await app.register(financeRoutes);
await app.register(kidsAdminRoutes);
await app.register(kidsReviewRoutes); // Kids : verrou de validation des contenus (étape 2 « univers »)
await app.register(subtitleQualityRoutes);
await app.register(homeRoutes);
await app.register(cardsRoutes);
await registerModules(app); // routes de chaque module (cartes cadeaux : api/src/modules/gifts)

await withMigrationLock(async () => {
await migrate();
await migrateModules(app.log); // migrations propres aux modules + version installée
});
await reloadExtensions(); // lot X1 : blocs, textes et réglages des extensions actives
await ensureAdmin();
await ensureCors();
await app.listen({ port: config.port, host: '0.0.0.0' });
startSearchSync(app.log);
startHealth(app.log); // étape 29 : mesures du serveur + alertes
startErrors(app.log); // étape 39 : nettoyage quotidien des erreurs enregistrées
startLifecycle(app.log); // étape 33 : reprise, bienvenue, retour (désactivé tant que l'admin ne l'active pas)
startMailer(app.log); // file d'e-mails (inactive tant que l'envoi n'est pas configuré)
startWatchAuto(app.log); // veille : ajout automatique des nouveautés, chaîne par chaîne
startAiAuto(app.log); // quiz et « Passer à l'action » automatiques (veille et rattrapage)
await startModules(app); // tâches de fond de chaque module (citations, e-mails de révision, bilan, Kids, chaînes, statistiques, alertes…)
