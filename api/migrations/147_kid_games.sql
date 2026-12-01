-- Mejliss Kids, étape 9 : jeux en famille (mime, vrai ou faux, mot mystère, histoire en désordre…). Contenu importé depuis les fichiers
-- JSON de ChatGPT, invisible des enfants tant que l'administrateur ne l'a pas validé, langue par langue (kid_reviews, kind 'game').
-- Le jeu se joue à plusieurs, avec des cartes : l'application montre les règles et un paquet de cartes (aucun classement, aucun score).
-- « On a joué ! » : 2 points au Jardin, une seule fois par jeu (comme les quiz : refaire ne rapporte rien).

CREATE TABLE kid_games (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key        text NOT NULL UNIQUE,                         -- mk-jeu-68-vrai-faux
  version    text NOT NULL DEFAULT '1.0.0',
  band       text NOT NULL CHECK (band IN ('3-5', '6-8', '9-12', '13-15')),
  position   int  NOT NULL DEFAULT 0,
  texts      jsonb NOT NULL DEFAULT '{}',                  -- { fr: {titre, nombre_joueurs, duree_indicative, materiel[], regles_completes[]}, en: {...}, ar: {...} }
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kid_game_cards (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id    uuid NOT NULL REFERENCES kid_games(id) ON DELETE CASCADE,
  key        text NOT NULL UNIQUE,
  version    text NOT NULL DEFAULT '1.0.0',
  position   int  NOT NULL DEFAULT 0,
  group_key  text,                                         -- histoire_id (histoire en désordre) : les scènes d'une même histoire
  texts      jsonb NOT NULL DEFAULT '{}',                  -- { fr: {action | affirmation, reponse, explication | indices[] | titre_histoire, scene, solution_ordre}, en: {...}, ar: {...} }
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_game_cards_game ON kid_game_cards(game_id, position);

CREATE TABLE kid_game_plays (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  game_id    uuid NOT NULL REFERENCES kid_games(id) ON DELETE CASCADE,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_game_plays ON kid_game_plays(profile_id, game_id);

-- Langues dans lesquelles le jeu est COMPLET : titre, règles, et TOUTES les cartes remplies (un objet non vide).
CREATE FUNCTION kid_game_langs(gid uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT COALESCE(array_agg(l ORDER BY l), '{}') FROM unnest(ARRAY['ar', 'en', 'fr']) l, kid_games g
   WHERE g.id = gid
     AND length(trim(COALESCE(g.texts -> l ->> 'titre', ''))) > 0
     AND jsonb_typeof(g.texts -> l -> 'regles_completes') = 'array' AND jsonb_array_length(g.texts -> l -> 'regles_completes') > 0
     AND EXISTS (SELECT 1 FROM kid_game_cards c WHERE c.game_id = gid)
     AND NOT EXISTS (SELECT 1 FROM kid_game_cards c WHERE c.game_id = gid
                       AND (jsonb_typeof(c.texts -> l) IS DISTINCT FROM 'object' OR c.texts -> l = '{}'::jsonb))
$$;

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge', 'game'));

CREATE FUNCTION kid_review_game() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gid uuid; l text;
BEGIN
  IF TG_TABLE_NAME = 'kid_games' THEN
    gid := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'game' AND item_id = OLD.id; RETURN OLD; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.band, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.band, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  ELSE
    gid := COALESCE(NEW.game_id, OLD.game_id);
    IF TG_OP = 'UPDATE' AND (NEW.game_id, NEW.position, NEW.group_key, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.game_id, OLD.position, OLD.group_key, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('game', gid, l); END LOOP;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER kid_games_review AFTER INSERT OR UPDATE OR DELETE ON kid_games FOR EACH ROW EXECUTE FUNCTION kid_review_game();
CREATE TRIGGER kid_game_cards_review AFTER INSERT OR UPDATE OR DELETE ON kid_game_cards FOR EACH ROW EXECUTE FUNCTION kid_review_game();

CREATE FUNCTION kid_game_plays_garden() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM kid_garden_award(NEW.profile_id, 'game:' || NEW.game_id, 2);
  RETURN NULL;
END $$;
CREATE TRIGGER kid_game_plays_garden AFTER INSERT ON kid_game_plays FOR EACH ROW EXECUTE FUNCTION kid_game_plays_garden();
