-- Veille : ajout automatique, réglé chaîne par chaîne. Désactivé par défaut : rien ne change pour les sources déjà suivies.
ALTER TABLE watch_sources
  ADD COLUMN IF NOT EXISTS auto_add             boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_since           timestamptz,                          -- seules les vidéos trouvées depuis sont ajoutées seules
  ADD COLUMN IF NOT EXISTS configured           boolean     NOT NULL DEFAULT false,   -- réglages enregistrés au moins une fois
  ADD COLUMN IF NOT EXISTS publication          text        NOT NULL DEFAULT 'draft' CHECK (publication IN ('draft', 'published')),
  ADD COLUMN IF NOT EXISTS speaker_from_channel boolean     NOT NULL DEFAULT true,    -- intervenant = nom de la source
  ADD COLUMN IF NOT EXISTS speaker              text        NOT NULL DEFAULT '',      -- sinon ce nom (vide = aucun)
  ADD COLUMN IF NOT EXISTS category_id          integer     REFERENCES categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS auto_category        boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS audience             text        NOT NULL DEFAULT 'adult' CHECK (audience IN ('adult', 'kids', 'both')),
  ADD COLUMN IF NOT EXISTS kids_bands           text[]      NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS language             text        NOT NULL DEFAULT 'fr',
  ADD COLUMN IF NOT EXISTS translate_to         text[]      NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS access               text        NOT NULL DEFAULT 'free' CHECK (access IN ('free', 'premium')),
  ADD COLUMN IF NOT EXISTS min_minutes          integer     NOT NULL DEFAULT 0 CHECK (min_minutes BETWEEN 0 AND 600),
  ADD COLUMN IF NOT EXISTS rights_confirmed     boolean     NOT NULL DEFAULT false,   -- attestation donnée pour toute la chaîne
  ADD COLUMN IF NOT EXISTS rights_confirmed_at  timestamptz,
  ADD COLUMN IF NOT EXISTS rights_by  uuid        REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE watch_items
  ADD COLUMN IF NOT EXISTS auto_added  boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS skip_reason text    NOT NULL DEFAULT '',   -- 'short' : écartée par la durée minimale
  ADD COLUMN IF NOT EXISTS auto_error  text    NOT NULL DEFAULT '';   -- l'ajout automatique a échoué : à traiter à la main
