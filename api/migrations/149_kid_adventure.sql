-- Mejliss Kids, étape 11 : « La grande aventure » (jeu 3D de ChatGPT), côté Mejliss. Le jeu est un dossier de fichiers statiques du site
-- (/aventure/…) qui parle à la page Mejliss par messages (protocole v1, docs/KIDS-AVENTURE-PROTOCOLE.md) : il n'appelle jamais l'API.
-- La page Mejliss garde pour chaque enfant : UNE sauvegarde sur le serveur (jamais le navigateur) et la liste des étapes accomplies.
-- Verrou de validation : l'aventure (adresse + version) est invisible des enfants tant qu'Epok ne l'a pas validée ; changer l'adresse
-- ou la version la remet « à valider » (kid_reviews, kind 'adventure', un seul élément).
-- Une étape accomplie = 2 points au Jardin, UNE SEULE FOIS par étape : « Recommencer » efface la sauvegarde, jamais les étapes
-- (la plante ne recule jamais et ne regagne rien).

CREATE TABLE kid_adventure_config (
  id         uuid PRIMARY KEY DEFAULT '5a1d0a11-0000-4000-8000-00000000a001' CHECK (id = '5a1d0a11-0000-4000-8000-00000000a001'),
  url        text NOT NULL DEFAULT '',                     -- /aventure/index.html (vide = pas d'aventure)
  version    text NOT NULL DEFAULT '',                     -- version du jeu livrée par ChatGPT (ex. 0.1.0)
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (url = '' OR url ~ '^/aventure/([a-z0-9_-]{1,40}/){0,5}[a-z0-9_-]{1,40}\.html$')
);
INSERT INTO kid_adventure_config DEFAULT VALUES;

CREATE TABLE kid_adventure_saves (
  profile_id uuid PRIMARY KEY REFERENCES kid_profiles(id) ON DELETE CASCADE,
  version    int  NOT NULL CHECK (version BETWEEN 1 AND 999),   -- version du FORMAT de sauvegarde, choisie par le jeu
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (pg_column_size(data) <= 262144)
);

CREATE TABLE kid_adventure_milestones (
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  milestone  text NOT NULL CHECK (milestone ~ '^[a-z0-9][a-z0-9_.-]{1,60}$'),
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, milestone)
);

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge', 'game', 'voyage', 'adventure'));

CREATE FUNCTION kid_review_adventure() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.url, NEW.version) IS NOT DISTINCT FROM (OLD.url, OLD.version) THEN RETURN NEW; END IF;
  PERFORM kid_changed('adventure', NEW.id, '');
  RETURN NEW;
END $$;
CREATE TRIGGER kid_adventure_review AFTER INSERT OR UPDATE ON kid_adventure_config FOR EACH ROW EXECUTE FUNCTION kid_review_adventure();

CREATE FUNCTION kid_adventure_garden() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM kid_garden_award(NEW.profile_id, 'adv:' || NEW.milestone, 2);
  RETURN NULL;
END $$;
CREATE TRIGGER kid_adventure_garden AFTER INSERT ON kid_adventure_milestones FOR EACH ROW EXECUTE FUNCTION kid_adventure_garden();
