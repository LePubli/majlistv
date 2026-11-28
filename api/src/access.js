// Droit d'accès aux vidéos premium : abonnement Stripe en cours (essai, actif ou en retard de paiement)
// ou accès offert par un admin (users.premium_until).
import { pool } from './db.js';

// Le délai de grâce de 2 jours après la fin de période évite de couper l'accès si un webhook arrive en retard.
// Un profil adulte (users.owner_id) hérite de l'abonnement, de l'accès offert et du rôle du compte principal.
const ACCT = "(SELECT COALESCE(owner_id, id) FROM users WHERE id = $1)";

export async function hasActiveSubscription(userId) {
  if (!userId) return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM users WHERE id = ${ACCT} AND premium_until > now()
     UNION ALL
     SELECT 1 FROM subscriptions
      WHERE user_id = ${ACCT} AND status IN ('trialing', 'active', 'past_due')
        AND (current_period_end IS NULL OR current_period_end > now() - interval '2 days')
     LIMIT 1`,
    [userId]
  );
  return rowCount > 0;
}

// Palier « Apprentissage » (score, courbe, série de jours, attestations) : abonnement de ce palier en cours, ou compte administrateur.
export async function hasLearningTier(userId) {
  if (!userId) return false;
  const { rowCount } = await pool.query(
    `SELECT 1 FROM users WHERE id = ${ACCT} AND role = 'admin'
     UNION ALL
     SELECT 1 FROM users WHERE id = ${ACCT} AND premium_until > now() AND premium_tier = 'learning'
     UNION ALL
     SELECT 1 FROM subscriptions
      WHERE user_id = ${ACCT} AND tier = 'learning' AND status IN ('trialing', 'active', 'past_due')
        AND (current_period_end IS NULL OR current_period_end > now() - interval '2 days')
     LIMIT 1`,
    [userId]
  );
  return rowCount > 0;
}
