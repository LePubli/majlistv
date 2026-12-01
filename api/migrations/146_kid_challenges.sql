-- Mejliss Kids, étape 8 : défis du mois. Contenu importé depuis les fichiers JSON de ChatGPT (comme les quiz thématiques, étape 7),
-- invisible des enfants tant que l'administrateur ne l'a pas validé, langue par langue (kid_reviews, kind 'challenge').
-- L'enfant dit « j'ai relevé le défi » : cela crée une petite action « en attente » chez le parent (kid_actions, étape B5), que le
-- parent valide comme les autres (pastille, notification, rapport). La validation donne 3 points au Jardin (déclencheur de l'étape 5).

CREATE TABLE kid_challenges (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key        text NOT NULL UNIQUE,                           -- mk-defi-35-observer-plante
  version    text NOT NULL DEFAULT '1.0.0',
  band       text NOT NULL CHECK (band IN ('3-5', '6-8', '9-12', '13-15')),
  month      int CHECK (month BETWEEN 1 AND 12),             -- NULL : proposé tous les mois (ex. échantillons sans calendrier)
  position   int NOT NULL DEFAULT 0,
  texts      jsonb NOT NULL DEFAULT '{}',                    -- { fr: {titre, consigne, etapes[], accompagnement, calendrier}, en: {...}, ar: {...} }
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Une action de l'enfant peut venir d'un défi (une fois par défi et par mois).
ALTER TABLE kid_actions ADD COLUMN challenge_id uuid REFERENCES kid_challenges(id) ON DELETE SET NULL, ADD COLUMN challenge_period text;
CREATE UNIQUE INDEX idx_kid_actions_challenge ON kid_actions(profile_id, challenge_id, challenge_period) WHERE challenge_id IS NOT NULL;

-- Langues dans lesquelles le défi est COMPLET (titre, consigne, au moins une étape non vide).
CREATE FUNCTION kid_ch_langs(cid uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT COALESCE(array_agg(l ORDER BY l), '{}') FROM unnest(ARRAY['ar', 'en', 'fr']) l, kid_challenges c
   WHERE c.id = cid
     AND length(trim(COALESCE(c.texts -> l ->> 'titre', ''))) > 0
     AND length(trim(COALESCE(c.texts -> l ->> 'consigne', ''))) > 0
     AND jsonb_typeof(c.texts -> l -> 'etapes') = 'array' AND jsonb_array_length(c.texts -> l -> 'etapes') BETWEEN 1 AND 8
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(c.texts -> l -> 'etapes') s WHERE length(trim(s)) = 0)
$$;

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge'));

CREATE FUNCTION kid_review_challenge() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE l text;
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'challenge' AND item_id = OLD.id; RETURN OLD; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.band, NEW.month, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.band, OLD.month, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('challenge', NEW.id, l); END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER kid_challenges_review AFTER INSERT OR UPDATE OR DELETE ON kid_challenges FOR EACH ROW EXECUTE FUNCTION kid_review_challenge();
