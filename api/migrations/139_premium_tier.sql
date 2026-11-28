-- Formule offerte depuis le back-office : « standard » (accès aux vidéos premium) ou « learning » (Apprentissage).
-- Sans cette colonne, tout accès offert (users.premium_until) ne donnait que la formule classique.
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_tier text NOT NULL DEFAULT 'standard';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_premium_tier_check;
ALTER TABLE users ADD CONSTRAINT users_premium_tier_check CHECK (premium_tier IN ('standard', 'learning'));
-- Les cartes cadeaux offertes par l'agence peuvent aussi donner la formule Apprentissage.
ALTER TABLE gift_cards ADD COLUMN IF NOT EXISTS tier text NOT NULL DEFAULT 'standard';
ALTER TABLE gift_cards DROP CONSTRAINT IF EXISTS gift_cards_tier_check;
ALTER TABLE gift_cards ADD CONSTRAINT gift_cards_tier_check CHECK (tier IN ('standard', 'learning'));
-- Profils enfants : plus de plafond (0 = illimité). On retire l'ancienne valeur enregistrée pour l'abonnement Apprentissage.
DELETE FROM app_settings WHERE key = 'kids_max_learning';
