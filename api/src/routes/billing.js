// Abonnements Stripe : formules, paiement (Checkout), gestion (portail client) et webhook.
// Clés, prix et durée d'essai sont lus dans les paramètres du back-office (pas besoin de redéployer pour les changer).
import { trialAvailable, claimTrial } from '../trialClaims.js'; // relecture 25/11 : essai gratuit une fois par personne
import Stripe from 'stripe';
import { z } from 'zod';
import { config } from '../config.js';
import { pool } from '../db.js';
import { getSetting, getNumber, isOn } from '../settings.js';
import { enqueueForUser } from '../mailer.js';
import { fmtDate, fmtMoney } from '../emails.js';
import { hasLearningTier } from '../access.js';
import { anyRegion, learningPriceIds, normalizeCountry, regionForCountry } from '../pricingRegions.js';
import { priceAssignment, recordPriceExposure, priceShown, xpMeta } from '../xpRuntime.js'; // 7.2 : test de prix
import * as ext from '../ext.js'; // étape M3a : cartes cadeaux et rémunération réagissent aux événements de paiement

// Texte de renonciation au droit de rétractation (contenu numérique). Changer le texte = changer la version.
export const WAIVER_VERSION = '2026-10-12';
export const WAIVER_TEXT = {
  fr: "Je demande l'accès immédiat aux vidéos et je reconnais perdre mon droit de rétractation de 14 jours dès le début de l'accès (article L221-28 du Code de la consommation). J'accepte les conditions générales de vente.",
  en: 'I request immediate access to the conferences and acknowledge that I lose my 14-day right of withdrawal once access begins. I accept the terms of sale.',
  ar: 'أطلب الوصول الفوري إلى المحاضرات وأقرّ بفقدان حقي في التراجع خلال 14 يومًا بمجرد بدء الوصول. أوافق على شروط البيع.',
};
const SUBMIT_TEXT = {
  fr: "Sans résiliation, l'abonnement se renouvelle automatiquement. Résiliable à tout moment depuis Mon compte.",
  en: 'Unless cancelled, the subscription renews automatically. Cancel any time from My account.',
  ar: 'يتجدد الاشتراك تلقائيًا ما لم يُلغَ. يمكن الإلغاء في أي وقت من صفحة حسابي.',
};
const lang2 = (l) => (['fr', 'en', 'ar'].includes(String(l || '').slice(0, 2)) ? String(l).slice(0, 2) : 'fr');

const toDate = (sec) => (sec ? new Date(sec * 1000) : null);

export function makeStripe(secretKey) {
  const opts = { maxNetworkRetries: 2, timeout: 20000 };
  if (config.stripe.apiBase) { // réservé aux tests (faux serveur Stripe)
    const u = new URL(config.stripe.apiBase);
    Object.assign(opts, { host: u.hostname, port: u.port, protocol: u.protocol.replace(':', '') });
  }
  return new Stripe(secretKey, opts);
}

let clientCache = { key: null, client: null };

// Client Stripe seul (cartes cadeaux : paiement unique, sans identifiants de prix), ou null si la clé secrète n'est pas saisie.
export async function stripeClient() {
  const secret = await getSetting('stripe_secret_key');
  if (!secret) return null;
  if (clientCache.key !== secret) clientCache = { key: secret, client: makeStripe(secret) };
  return clientCache.client;
}

// Configuration Stripe actuelle, ou null si le paiement n'est pas configuré.
export async function stripeContext() {
  const [secret, monthly, yearly, lm, ly] = await Promise.all([getSetting('stripe_secret_key'), getSetting('stripe_price_monthly'), getSetting('stripe_price_yearly'),
    getSetting('stripe_price_learn_monthly'), getSetting('stripe_price_learn_yearly')]);
  if (!secret || !monthly || !yearly) return null;
  if (clientCache.key !== secret) clientCache = { key: secret, client: makeStripe(secret) };
  // Palier Apprentissage : vendu seulement si ses deux prix sont renseignés.
  return { stripe: clientCache.client, prices: { month: monthly, year: yearly }, learn: lm && ly ? { month: lm, year: ly } : null };
}

// Prix affichés saisis dans le back-office (centimes). Servent à montrer les formules tant que Stripe n'est pas configuré.
const toCents = (v) => { const n = Math.round(Number(String(v || '').replace(',', '.')) * 100); return Number.isFinite(n) && n > 0 ? n : 0; };
async function listedPlans(tier = 'standard') {
  const currency = await getSetting('plan_currency');
  const out = [];
  const keys = tier === 'learning' ? [['month', 'plan_learn_price_monthly'], ['year', 'plan_learn_price_yearly']] : [['month', 'plan_price_monthly'], ['year', 'plan_price_yearly']];
  for (const [interval, key] of keys) {
    const amount = toCents(await getSetting(key));
    if (amount) out.push({ interval, amount, currency });
  }
  return out;
}
// Moyens proposés en plus de la carte (SEPA, Bancontact, iDEAL, Link) : liste saisie dans les paramètres, limitée aux moyens connus.
export const EXTRA_METHODS = ['sepa_debit', 'bancontact', 'ideal', 'link'];
export async function extraMethods() {
  const wanted = String(await getSetting('payment_methods_extra') || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  return EXTRA_METHODS.filter((m) => wanted.includes(m));
}
// Carte (qui porte Apple Pay et Google Pay) + PayPal + moyens locaux choisis.
const methodsList = async () => ['card', ...(isOn(await getSetting('paypal_enabled')) ? ['paypal'] : []), ...(await extraMethods())];

export default async function billingRoutes(app) {
  const off = (reply) => reply.code(503).send({ error: "Le paiement n'est pas configuré" });

  // --- Formules (public) : toujours affichées. Avec Stripe, les montants sont lus chez Stripe (donc modifiables sans toucher
  // au code) ; sinon ce sont les prix saisis dans le back-office, et le paiement est annoncé « bientôt disponible » (enabled: false).
  let plansCache = { sig: '', at: 0, data: null };
  const priceMemo = new Map();
  app.get('/billing/plans', async (req, reply) => {
    if (req.query?.visitor) reply.header('cache-control', 'no-store'); // réponse propre à ce visiteur (test de prix)
    const ctx = await stripeContext();
    const trialDays = await getNumber('trial_days');
    const methods = await methodsList();
    const trialNoCard = trialDays > 0 && isOn(await getSetting('trial_no_card'));
    // `plans` : formule standard (inchangé). `learning` : palier Apprentissage (mêmes champs).
    const layout = async () => ({ highlight: await getSetting('pricing_highlight'), order: await getSetting('pricing_order') }); // présentation de la page Tarifs (7.2)
    const fromSettings = async () => ({
      layout: await layout(), enabled: false, source: 'settings', plans: await listedPlans(), trialDays, trialNoCard, methods, wallets: isOn(await getSetting('payment_wallets_shown')), regionalPricing: false, region: null,
      learning: { enabled: false, plans: await listedPlans('learning') },
    });
    if (!ctx) return fromSettings();
    // Montants lus chez Stripe, gardés 10 minutes par identifiant de prix.
    const readPrices = async (prices) => {
      const out = [];
      for (const [interval, id] of Object.entries(prices)) {
        let hit = priceMemo.get(id);
        if (!hit || Date.now() - hit.at > 10 * 60 * 1000) {
          const p = await ctx.stripe.prices.retrieve(id);
          hit = { at: Date.now(), v: { interval, amount: p.unit_amount, currency: p.currency } };
          priceMemo.set(id, hit);
        }
        out.push(hit.v);
      }
      return out;
    };
    const sig = `${clientCache.key}|${ctx.prices.month}|${ctx.prices.year}|${ctx.learn?.month || ''}|${ctx.learn?.year || ''}`;
    if (!plansCache.data || plansCache.sig !== sig || Date.now() - plansCache.at > 10 * 60 * 1000) {
      try {
        plansCache = { sig, at: Date.now(), data: { standard: await readPrices(ctx.prices), learning: ctx.learn ? await readPrices(ctx.learn) : [] } };
      } catch (err) {
        // Stripe injoignable : on montre quand même les formules, mais on ne propose pas de payer.
        req.log.error(err);
        return fromSettings();
      }
    }
    // Étape 44 — tarif du pays choisi par le membre (groupe défini dans Admin → Tarifs par pays) ; sinon tarif général.
    const regionalPricing = await anyRegion();
    const country = normalizeCountry(req.query?.country);
    let region = country ? await regionForCountry(country) : null;
    let standard = plansCache.data.standard;
    let learnPlans = plansCache.data.learning;
    if (region) {
      try {
        standard = await readPrices({ month: region.month, year: region.year });
        if (ctx.learn && region.learnMonth && region.learnYear) learnPlans = await readPrices({ month: region.learnMonth, year: region.learnYear });
      } catch (err) {
        req.log.error(err); // prix de groupe illisible : tarif général plutôt qu'une page cassée
        region = null; standard = plansCache.data.standard; learnPlans = plansCache.data.learning;
      }
    }
    // Amélioration 7.2 — test de prix : ce visiteur voit les prix de sa variante (lus chez Stripe, donc égaux à ce qui sera facturé).
    // Pays à tarification régionale : pas de test. Exposition enregistrée seulement si les prix de la variante ont bien été lus.
    const pa = await priceAssignment(req.query?.visitor, req.headers['user-agent'], Boolean(region));
    if (pa) {
      try {
        if (pa.key !== 'A' && (pa.prices.month || pa.prices.year)) standard = await readPrices({ month: pa.prices.month || ctx.prices.month, year: pa.prices.year || ctx.prices.year });
        await recordPriceExposure(pa);
      } catch (err) {
        req.log.error(err); // prix de test illisible : prix normal, et le visiteur n'est pas compté
        standard = region ? standard : plansCache.data.standard;
      }
    }
    // Palier Apprentissage non configuré chez Stripe : on montre les prix saisis, sans bouton de paiement.
    const learning = ctx.learn ? { enabled: true, plans: learnPlans } : { enabled: false, plans: await listedPlans('learning') };
    return { layout: await layout(), enabled: true, source: 'stripe', plans: standard, trialDays, trialNoCard, methods, wallets: isOn(await getSetting('payment_wallets_shown')), learning,
      regionalPricing, region: region ? { id: region.id, name: region.name, country } : null };
  });

  // --- Mon abonnement ---
  app.get('/billing/status', { preHandler: app.authenticate }, async (req) => {
    const { rows } = await pool.query(
      `SELECT status, tier, billing_interval AS interval, current_period_end AS "currentPeriodEnd", trial_end AS "trialEnd",
              cancel_at_period_end AS "cancelAtPeriodEnd"
         FROM subscriptions WHERE user_id = $1
        ORDER BY (status IN ('trialing', 'active', 'past_due')) DESC, updated_at DESC LIMIT 1`,
      [req.user.account]
    );
    const sub = rows[0] || null;
    const { rows: u } = await pool.query('SELECT premium_until FROM users WHERE id = $1', [req.user.account]);
    const complimentaryUntil = u[0]?.premium_until && new Date(u[0].premium_until) > new Date() ? u[0].premium_until : null;
    const paid = Boolean(sub) && ['trialing', 'active', 'past_due'].includes(sub.status)
      && (!sub.currentPeriodEnd || new Date(sub.currentPeriodEnd) > new Date(Date.now() - 2 * 86400000));
    const active = paid || Boolean(complimentaryUntil);
    // Palier : « learning » = Apprentissage (aussi pour un administrateur) ; « standard » = visionnage + quiz de fin de vidéo.
    const learning = await hasLearningTier(req.user.account);
    return { enabled: Boolean(await stripeContext()), active, tier: learning ? 'learning' : active ? 'standard' : null, learning, subscription: sub, complimentaryUntil };
  });

  // Client Stripe de l'utilisateur (créé à la première souscription, recréé si le compte Stripe a changé).
  async function customerFor(stripe, userId) {
    const { rows } = await pool.query('SELECT id, email, name, stripe_customer_id FROM users WHERE id = $1', [userId]);
    const user = rows[0];
    if (user.stripe_customer_id) {
      try {
        const c = await stripe.customers.retrieve(user.stripe_customer_id);
        if (!c.deleted) return user.stripe_customer_id;
      } catch (err) {
        if (err.code !== 'resource_missing') throw err;
      }
    }
    const customer = await stripe.customers.create(
      { email: user.email, name: user.name, metadata: { user_id: user.id } },
      { idempotencyKey: `customer-${user.id}-${Date.now() - (Date.now() % 60000)}` }
    );
    const res = await pool.query('UPDATE users SET stripe_customer_id = $2 WHERE id = $1 RETURNING stripe_customer_id', [userId, customer.id]);
    return res.rows[0].stripe_customer_id;
  }

  const strict = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

  app.post('/billing/checkout', { preHandler: app.authenticate, ...strict }, async (req, reply) => {
    const ctx = await stripeContext();
    if (!ctx) return off(reply);
    const { interval, tier, waiver, returnTo, visitor, country } = z.object({ interval: z.enum(['month', 'year']), tier: z.enum(['standard', 'learning']).default('standard'), waiver: z.boolean().optional(), returnTo: z.string().max(300).optional(), visitor: z.string().max(64).optional(), country: z.string().max(2).optional() }).parse(req.body);
    if (tier === 'learning' && !ctx.learn) return reply.code(503).send({ error: "La formule Apprentissage n'est pas encore disponible" });
    // Étape 44 : prix du groupe de pays choisi par le membre (Apprentissage : prix du groupe s'il existe, sinon prix général).
    const region = await regionForCountry(country);
    let priceId = (tier === 'learning' ? ctx.learn : ctx.prices)[interval];
    if (region) {
      const own = tier === 'learning' ? (interval === 'month' ? region.learnMonth : region.learnYear) : (interval === 'month' ? region.month : region.year);
      if (own) priceId = own;
    }
    // Amélioration 7.2 — test de prix (formule standard, hors pays à tarification régionale) : le prix facturé est celui de la variante
    // MONTRÉE à ce visiteur (une ligne d'exposition existe), jamais un prix qu'il n'a pas vu.
    let xp = null;
    if (tier === 'standard' && !region) {
      const pa = await priceAssignment(visitor, req.headers['user-agent'], false);
      if (pa && await priceShown(pa)) {
        xp = pa;
        if (pa.key !== 'A' && pa.prices[interval]) priceId = pa.prices[interval];
      }
    }
    // Page à retrouver après le paiement (ex. la vidéo qui a donné envie de s'abonner) : chemin du site uniquement.
    const back = returnTo && /^\/(?![\/\\])/.test(returnTo) ? returnTo : '';
    // Renonciation expresse au droit de rétractation, exigée avant tout paiement (contenu numérique).
    if (waiver !== true) return reply.code(400).send({ error: 'Merci de cocher la case de renonciation au droit de rétractation.', code: 'waiver_required' });
    const live = await pool.query(
      "SELECT 1 FROM subscriptions WHERE user_id = $1 AND status IN ('trialing', 'active', 'past_due') LIMIT 1", [req.user.account]);
    if (live.rowCount) return reply.code(409).send({ error: 'Abonnement déjà actif : utilise « Gérer mon abonnement »' });
    // L'essai gratuit n'est offert qu'une fois par compte.
    const before = await pool.query('SELECT 1 FROM subscriptions WHERE user_id = $1 LIMIT 1', [req.user.account]);
    const customer = await customerFor(ctx.stripe, req.user.account);
    const trialDays = await getNumber('trial_days');
    const webUrl = await getSetting('web_url');
    const subscription_data = { metadata: { user_id: req.user.account, ...(region ? { pricing_region: region.name.slice(0, 80) } : {}), ...(xp ? { xp_exp: xp.id, xp_vh: xp.hash } : {}) } };
    // Une fois par personne : une autre adresse de la même boîte (points Gmail, « +étiquette ») ne rouvre pas l'essai.
    const mailRow = (await pool.query('SELECT email FROM users WHERE id = $1', [req.user.account])).rows[0];
    const trialApplies = trialDays > 0 && !before.rowCount && await trialAvailable(pool, req.user.account, mailRow?.email);
    if (trialApplies) await claimTrial(pool, req.user.account, mailRow?.email);
    if (trialApplies) subscription_data.trial_period_days = trialDays;
    // Essai sans carte : Stripe ne demande aucun moyen de paiement pendant l'essai ; à son terme, sans carte ajoutée, l'abonnement est annulé.
    const noCard = trialApplies && isOn(await getSetting('trial_no_card'));
    if (noCard) subscription_data.trial_settings = { end_behavior: { missing_payment_method: 'cancel' } };
    const { rows: me } = await pool.query('SELECT email, locale FROM users WHERE id = $1', [req.user.account]);
    const l = lang2(me[0].locale);
    // Preuve horodatée du consentement (texte exact, version, adresse IP, navigateur).
    await pool.query(
      `INSERT INTO consents(user_id, email, kind, version, text, context, ip, user_agent) VALUES ($1, $2, 'withdrawal_waiver', $3, $4, $5, $6, $7)`,
      [req.user.account, me[0].email, WAIVER_VERSION, WAIVER_TEXT[l], `checkout:${tier}:${interval}`, req.ip, String(req.headers['user-agent'] || '').slice(0, 300)]
    );
    const params = {
      mode: 'subscription',
      customer,
      client_reference_id: req.user.account,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data,
      ...(noCard ? { payment_method_collection: 'if_required' } : {}),
      allow_promotion_codes: true, // codes promo créés dans Stripe → Produits → Coupons
      custom_text: { submit: { message: SUBMIT_TEXT[l] } },
      locale: l === 'ar' ? 'auto' : l,
      success_url: `${webUrl}/account?billing=success${back ? `&next=${encodeURIComponent(back)}` : ''}`,
      cancel_url: `${webUrl}/pricing?canceled=1${back ? `&from=${encodeURIComponent(back)}` : ''}`,
    };
    if (isOn(await getSetting('stripe_automatic_tax'))) {
      // TVA calculée par Stripe Tax selon l'adresse du client (prix « taxes incluses » recommandés).
      Object.assign(params, {
        automatic_tax: { enabled: true },
        billing_address_collection: 'required',
        customer_update: { address: 'auto', name: 'auto' },
        tax_id_collection: { enabled: true },
      });
    }
    // PayPal et moyens locaux (SEPA, Bancontact, iDEAL, Link) : demandés explicitement quand ils sont choisis dans les paramètres ; si Stripe
    // en refuse un (pas activé sur le compte, ou indisponible pour cet abonnement), on retombe sur le choix automatique de Stripe
    // (carte, Apple Pay, Google Pay) plutôt que d'échouer. Apple Pay et Google Pay font partie de « card » : rien à demander.
    let session;
    const wanted = await methodsList();
    if (wanted.length > 1) {
      try {
        session = await ctx.stripe.checkout.sessions.create({ ...params, payment_method_types: wanted });
      } catch (err) {
        if (!(err && err.type === 'StripeInvalidRequestError' && /payment_method/i.test(`${err.param || ''} ${err.message || ''}`))) throw err;
        req.log.warn(`Moyen de paiement refusé par Stripe, choix automatique : ${err.message}`);
      }
    }
    if (!session) session = await ctx.stripe.checkout.sessions.create(params);
    return { url: session.url };
  });

  app.post('/billing/portal', { preHandler: app.authenticate, ...strict }, async (req, reply) => {
    const ctx = await stripeContext();
    if (!ctx) return off(reply);
    const { rows } = await pool.query('SELECT stripe_customer_id FROM users WHERE id = $1', [req.user.account]);
    if (!rows[0]?.stripe_customer_id) return reply.code(404).send({ error: "Aucun abonnement pour l'instant" });
    const session = await ctx.stripe.billingPortal.sessions.create({
      customer: rows[0].stripe_customer_id,
      return_url: `${await getSetting('web_url')}/account`,
    });
    return { url: session.url };
  });

  // --- Webhook : Stripe appelle cette adresse, la signature garantit qu'il s'agit bien de Stripe ---
  await app.register(async (hook) => {
    // Corps brut indispensable pour vérifier la signature.
    hook.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => done(null, body));

    async function applySubscription(client, sub, eventCreated) {
      const learnIds = await learningPriceIds(); // prix généraux et prix par pays du palier Apprentissage
      const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      let userId = sub.metadata?.user_id || null;
      if (customerId) {
        const u = await client.query('SELECT id FROM users WHERE stripe_customer_id = $1', [customerId]);
        if (u.rows[0]) userId = u.rows[0].id;
      }
      if (!userId) return false;
      const found = await client.query('SELECT 1 FROM users WHERE id = $1', [userId]);
      if (!found.rowCount) return false;
      const item = sub.items?.data?.[0];
      // Selon la version de l'API Stripe, la fin de période est sur l'abonnement ou sur son article.
      const periodEnd = sub.current_period_end ?? item?.current_period_end ?? null;
      await client.query(
        `INSERT INTO subscriptions (id, user_id, status, price_id, billing_interval, current_period_end, trial_end, cancel_at_period_end, event_created, tier)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, price_id = EXCLUDED.price_id, billing_interval = EXCLUDED.billing_interval, tier = EXCLUDED.tier,
           current_period_end = EXCLUDED.current_period_end, trial_end = EXCLUDED.trial_end,
           cancel_at_period_end = EXCLUDED.cancel_at_period_end, event_created = EXCLUDED.event_created, updated_at = now()
         WHERE subscriptions.event_created <= EXCLUDED.event_created`,
        [sub.id, userId, sub.status, item?.price?.id || null, item?.price?.recurring?.interval || null,
          toDate(periodEnd), toDate(sub.trial_end), Boolean(sub.cancel_at_period_end || sub.cancel_at), eventCreated,
          learnIds.includes(item?.price?.id) ? 'learning' : 'standard']
      );
      if (customerId) await client.query('UPDATE users SET stripe_customer_id = COALESCE(stripe_customer_id, $2) WHERE id = $1', [userId, customerId]);
      // Test de prix (7.2) : abonnement démarré (essai gratuit compris) par un visiteur à qui une variante a été montrée.
      const xm = xpMeta(sub.metadata);
      if (xm && ['trialing', 'active'].includes(sub.status)) {
        await client.query('UPDATE experiment_exposures SET subscribed_at = COALESCE(subscribed_at, now()) WHERE experiment_id = $1 AND visitor_hash = $2', [xm.exp, xm.vh]);
      }
      return true;
    }

    // Utilisateur lié à un client Stripe (ou à l'abonnement via ses métadonnées).
    async function userFor(client, obj) {
      const customerId = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id;
      if (customerId) {
        const u = await client.query('SELECT id, locale FROM users WHERE stripe_customer_id = $1', [customerId]);
        if (u.rows[0]) return u.rows[0];
      }
      const meta = obj.metadata?.user_id || obj.subscription_details?.metadata?.user_id;
      if (meta) {
        const u = await client.query('SELECT id, locale FROM users WHERE id = $1', [meta]);
        if (u.rows[0]) return u.rows[0];
      }
      return null;
    }

    // E-mails liés au paiement. Chaque envoi a une clé unique : un événement rejoué n'envoie rien en double.
    async function notify(client, event) {
      const obj = event.data.object;
      const user = await userFor(client, obj);
      if (!user) return;
      const loc = user.locale;
      if (event.type === 'customer.subscription.trial_will_end' && obj.trial_end) {
        const price = obj.items?.data?.[0]?.price;
        await enqueueForUser(client, user.id, 'trial_ending', {
          date: fmtDate(obj.trial_end * 1000, loc), amount: price ? fmtMoney(price.unit_amount, price.currency, loc) : '',
          interval: price?.recurring?.interval, path: '/account',
        }, `trial_end:${obj.id}:${obj.trial_end}`);
      } else if (event.type === 'customer.subscription.updated' && obj.cancel_at_period_end && event.data.previous_attributes
        && event.data.previous_attributes.cancel_at_period_end === false) {
        const end = obj.cancel_at || obj.current_period_end || obj.items?.data?.[0]?.current_period_end;
        await enqueueForUser(client, user.id, 'subscription_canceled', { date: end ? fmtDate(end * 1000, loc) : '', path: '/account' }, `cancel:${obj.id}:${end}`);
      } else if (event.type === 'customer.subscription.deleted') {
        await enqueueForUser(client, user.id, 'subscription_ended', { path: '/pricing' }, `ended:${obj.id}`);
      } else if (event.type === 'invoice.paid' && obj.amount_paid > 0) {
        await enqueueForUser(client, user.id, 'payment_succeeded', {
          amount: fmtMoney(obj.amount_paid, obj.currency, loc), url: obj.hosted_invoice_url || undefined, path: obj.hosted_invoice_url ? undefined : '/account',
        }, `paid:${obj.id}`);
      } else if (event.type === 'invoice.payment_failed') {
        await enqueueForUser(client, user.id, 'payment_failed', { amount: fmtMoney(obj.amount_due, obj.currency, loc), path: '/account' }, `failed:${obj.id}:${obj.attempt_count || 1}`);
      }
    }

    // Litige ouvert par le titulaire de la carte (« contestation » auprès de sa banque, relecture 25/11) : on retrouve le compte,
    // on met fin tout de suite à ses abonnements chez Stripe (l'accès se ferme par l'événement « abonnement terminé » qui suit)
    // et on laisse une trace dans le journal d'audit (Admin → Journal). Les réponses à la banque se font dans le tableau de bord Stripe.
    // Rien ici ne doit faire échouer le webhook : une erreur est écrite dans le journal du serveur.
    async function onDispute(client, ctx, d, log) {
      let user = null; let ended = 0; let note = '';
      try {
        const chargeId = typeof d.charge === 'string' ? d.charge : d.charge?.id;
        const charge = chargeId ? await ctx.stripe.charges.retrieve(chargeId) : null;
        user = charge ? await userFor(client, charge) : null;
        const customerId = charge && (typeof charge.customer === 'string' ? charge.customer : charge.customer?.id);
        if (user && customerId) {
          const subs = await ctx.stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 20 });
          for (const sub of subs.data) {
            if (!['active', 'trialing', 'past_due'].includes(sub.status)) continue;
            await ctx.stripe.subscriptions.cancel(sub.id);
            ended += 1;
          }
        }
      } catch (err) { note = ` (erreur : ${String(err.message).slice(0, 120)})`; log.error(err); }
      const amount = d.amount != null ? `${(d.amount / 100).toFixed(2)} ${String(d.currency || '').toUpperCase()}` : '';
      await client.query(
        `INSERT INTO audit_log(actor_id, actor_name, actor_role, method, route, target, fields, summary, status)
         VALUES (NULL, 'Stripe', 'system', 'POST', '/billing/webhook charge.dispute.created', $1, '{}', $2, 200)`,
        [user ? `user=${user.id}` : '', `Litige ${d.id || ''} ${amount} (${d.reason || 'motif inconnu'}) : ${user ? `abonnement(s) terminé(s) : ${ended}` : 'compte non retrouvé'}${note}. À traiter dans le tableau de bord Stripe.`.slice(0, 500)]);
    }

    hook.post('/billing/webhook', { config: { rateLimit: { max: 300, timeWindow: '1 minute' } } }, async (req, reply) => {
      const ctx = await stripeContext();
      const whSecret = await getSetting('stripe_webhook_secret');
      if (!ctx || !whSecret) return off(reply);
      let event;
      try {
        event = ctx.stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], whSecret);
      } catch {
        return reply.code(400).send({ error: 'Signature invalide' });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const fresh = await client.query('INSERT INTO stripe_events(id, type) VALUES ($1, $2) ON CONFLICT DO NOTHING', [event.id, event.type]);
        if (fresh.rowCount) {
          const obj = event.data.object;
          if (event.type.startsWith('customer.subscription.')) {
            await applySubscription(client, obj, event.created);
            await notify(client, event);
          } else if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
            await notify(client, event);
            if (event.type === 'invoice.paid' && obj.amount_paid > 0) { // test de prix (7.2) : première facture payée + revenu encaissé
              const xm = xpMeta(obj.subscription_details?.metadata || obj.lines?.data?.[0]?.metadata);
              if (xm) await client.query('UPDATE experiment_exposures SET paid_at = COALESCE(paid_at, now()), revenue_cents = revenue_cents + $3 WHERE experiment_id = $1 AND visitor_hash = $2', [xm.exp, xm.vh, obj.amount_paid]);
            }
            if (event.type === 'invoice.paid' && obj.amount_paid > 0) { // publicité : première facture payée d'un compte venu d'une publicité = conversion « achat »
              const u = await userFor(client, obj);
              const at = u && (await client.query('UPDATE ad_attributions SET subscribed_at = now() WHERE user_id = $1 AND subscribed_at IS NULL RETURNING ad_id', [u.id])).rows[0];
              if (at) await client.query("INSERT INTO ad_conversions(ad_id, day, kind, n) VALUES ($1, current_date, 'subscription', 1) ON CONFLICT (ad_id, day, kind) DO UPDATE SET n = ad_conversions.n + 1", [at.ad_id]);
            }
            if (event.type === 'invoice.paid') await ext.emit('stripe.invoice.paid', client, obj); // module revenue : base de la rémunération des chaînes
          } else if ((event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') && obj.mode === 'payment') {
            await ext.emit('stripe.checkout.payment', client, obj); // paiement unique : carte cadeau (module gifts)
          } else if (event.type === 'charge.refunded') {
            await ext.emit('stripe.charge.refunded', client, obj); // modules gifts puis revenue
          } else if (event.type === 'charge.dispute.created') {
            await onDispute(client, ctx, obj, req.log);
          } else if (event.type === 'checkout.session.completed' && obj.mode === 'subscription' && obj.subscription) {
            // Filet de sécurité si l'événement d'abonnement arrive plus tard : on récupère l'état actuel chez Stripe.
            const sub = await ctx.stripe.subscriptions.retrieve(obj.subscription);
            await applySubscription(client, sub, event.created);
          }
        }
        await client.query('COMMIT');
        return { received: true };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        req.log.error(err);
        return reply.code(500).send({ error: 'Traitement impossible' }); // Stripe réessaiera
      } finally {
        client.release();
      }
    });
  });
}
