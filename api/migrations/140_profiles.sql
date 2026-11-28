-- Profils adultes (« Qui regarde ? », comme Netflix) : un compte (e-mail + abonnement) contient plusieurs profils.
-- Un profil adulte est une ligne de `users` rattachée au compte principal (owner_id) : toutes les données personnelles
-- (historique, favoris, quiz, révision, bilan…) se séparent donc d'elles-mêmes, sans changer ces tables.
-- Le compte principal (owner_id NULL) garde l'e-mail, le mot de passe, l'abonnement, la facturation et les profils enfants.
ALTER TABLE users ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_avatar text;
CREATE INDEX IF NOT EXISTS idx_users_owner ON users(owner_id) WHERE owner_id IS NOT NULL;
-- Un profil ne peut pas lui-même avoir de profils.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_owner_not_self;
ALTER TABLE users ADD CONSTRAINT users_owner_not_self CHECK (owner_id IS NULL OR owner_id <> id);
