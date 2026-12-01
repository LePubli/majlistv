-- Mejliss Kids, étape 10 : Le Grand Voyage (lecture). Une histoire du Coran racontée en ÉTAPES (Youssouf d'abord, puis Adam) :
-- ouverture de Jeddi, récit paraphrasé, lecture adaptée à l'âge, questions, clôture. Contenu importé depuis les fichiers JSON de
-- ChatGPT, invisible des enfants tant que l'administrateur ne l'a pas validé, langue par langue (kid_reviews, kind 'voyage').
-- Arrivée à la fin d'une étape : 3 points au Jardin, une seule fois par étape.

CREATE TABLE kid_voyage_steps (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key        text NOT NULL UNIQUE,                         -- mk-voyage-yusuf-etape-01
  story      text NOT NULL,                                -- yusuf (déduit de l'identifiant)
  version    text NOT NULL DEFAULT '1.0.0',
  position   int  NOT NULL DEFAULT 1,                      -- numéro de l'étape dans l'histoire
  bands      text[] NOT NULL,                              -- tranches d'âge concernées
  texts      jsonb NOT NULL DEFAULT '{}',                  -- { fr: {titre, sous_titre, ouverture_jeddi, recit_source_paraphrase, adaptations_par_age{}, interactions[], questions[], cloture_jeddi, contexte_geographique}, en, ar }
  citations  jsonb NOT NULL DEFAULT '[]',                  -- citations_canoniques (référence, texte arabe et traduction s'ils sont livrés)
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_voyage_story ON kid_voyage_steps(story, position);

CREATE TABLE kid_voyage_arrivals (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  step_id    uuid NOT NULL REFERENCES kid_voyage_steps(id) ON DELETE CASCADE,
  lang       text NOT NULL,
  score      int  NOT NULL,
  total      int  NOT NULL,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_voyage_arrivals ON kid_voyage_arrivals(profile_id, step_id);

-- Langues dans lesquelles l'étape est COMPLÈTE : titre, ouverture, récit, clôture, questions, et une lecture adaptée pour CHAQUE tranche d'âge.
CREATE FUNCTION kid_voyage_langs(sid uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT COALESCE(array_agg(l ORDER BY l), '{}') FROM unnest(ARRAY['ar', 'en', 'fr']) l, kid_voyage_steps s
   WHERE s.id = sid
     AND length(trim(COALESCE(s.texts -> l ->> 'titre', ''))) > 0
     AND length(trim(COALESCE(s.texts -> l ->> 'ouverture_jeddi', ''))) > 0
     AND length(trim(COALESCE(s.texts -> l ->> 'recit_source_paraphrase', ''))) > 0
     AND length(trim(COALESCE(s.texts -> l ->> 'cloture_jeddi', ''))) > 0
     AND jsonb_typeof(s.texts -> l -> 'questions') = 'array' AND jsonb_array_length(s.texts -> l -> 'questions') > 0
     AND NOT EXISTS (SELECT 1 FROM unnest(s.bands) b
                      WHERE length(trim(COALESCE(s.texts -> l -> 'adaptations_par_age' -> b ->> 'lecture', ''))) = 0)
$$;

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz', 'challenge', 'game', 'voyage'));

CREATE FUNCTION kid_review_voyage() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE l text;
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'voyage' AND item_id = OLD.id; RETURN OLD; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.bands, NEW.texts, NEW.citations, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.bands, OLD.texts, OLD.citations, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('voyage', NEW.id, l); END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER kid_voyage_review AFTER INSERT OR UPDATE OR DELETE ON kid_voyage_steps FOR EACH ROW EXECUTE FUNCTION kid_review_voyage();

CREATE FUNCTION kid_voyage_garden() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM kid_garden_award(NEW.profile_id, 'voyage:' || NEW.step_id, 3);
  RETURN NULL;
END $$;
CREATE TRIGGER kid_voyage_garden AFTER INSERT ON kid_voyage_arrivals FOR EACH ROW EXECUTE FUNCTION kid_voyage_garden();
