-- Mejliss Kids, étape 7 : quiz thématiques (hors vidéo) — « Les gestes gentils », « Les récits du Coran »…
-- Le contenu vient des fichiers JSON de ChatGPT (format « lot ») importés par l'administrateur ; il reste INVISIBLE des enfants
-- tant que l'administrateur ne l'a pas validé, langue par langue (kid_reviews, kind 'tquiz', lang = fr / en / ar).
-- Une question modifiée, ajoutée ou retirée remet toutes les langues du quiz « à valider ».

CREATE TABLE kid_tquizzes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key        text NOT NULL UNIQUE,                         -- identifiant stable du fichier (mk-quiz-3-5-bienveillance)
  version    text NOT NULL DEFAULT '1.0.0',
  band       text NOT NULL CHECK (band IN ('3-5', '6-8', '9-12', '13-15')),
  position   int  NOT NULL DEFAULT 0,
  texts      jsonb NOT NULL DEFAULT '{}',                  -- { fr: {titre, consigne, accompagnement_adulte}, en: {...}, ar: {...} }
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kid_tquestions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id    uuid NOT NULL REFERENCES kid_tquizzes(id) ON DELETE CASCADE,
  key        text NOT NULL UNIQUE,                         -- mk-q-35-vie-1
  version    text NOT NULL DEFAULT '1.0.0',
  position   int  NOT NULL DEFAULT 0,
  texts      jsonb NOT NULL DEFAULT '{}',                  -- { fr: {question, choix[], bonne_reponse_index, explication}, en: {...}, ar: {...} }
  nature     text NOT NULL DEFAULT '',
  source     jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_tquestions_quiz ON kid_tquestions(quiz_id, position);

CREATE TABLE kid_tq_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  quiz_id    uuid NOT NULL REFERENCES kid_tquizzes(id) ON DELETE CASCADE,
  lang       text NOT NULL DEFAULT 'fr',
  score      int NOT NULL,
  total      int NOT NULL,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_kid_tq_attempts ON kid_tq_attempts(profile_id, quiz_id, at DESC);

-- Un texte de question est-il complet dans cette langue ? (question, 2 à 4 choix non vides, bonne réponse valide)
CREATE FUNCTION kid_tq_complete(t jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT t IS NOT NULL AND jsonb_typeof(t) = 'object'
     AND length(trim(COALESCE(t ->> 'question', ''))) > 0
     AND jsonb_typeof(t -> 'choix') = 'array' AND jsonb_array_length(t -> 'choix') BETWEEN 2 AND 4
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(t -> 'choix') c WHERE length(trim(c)) = 0)
     AND jsonb_typeof(t -> 'bonne_reponse_index') = 'number'
     AND (t ->> 'bonne_reponse_index')::numeric >= 0 AND (t ->> 'bonne_reponse_index')::numeric < jsonb_array_length(t -> 'choix')
$$;

-- Langues dans lesquelles le quiz est COMPLET (titre + toutes les questions).
CREATE FUNCTION kid_tq_langs(qid uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT COALESCE(array_agg(l ORDER BY l), '{}') FROM unnest(ARRAY['ar', 'en', 'fr']) l
   WHERE EXISTS (SELECT 1 FROM kid_tquizzes z WHERE z.id = qid AND length(trim(COALESCE(z.texts -> l ->> 'titre', ''))) > 0)
     AND EXISTS (SELECT 1 FROM kid_tquestions q WHERE q.quiz_id = qid)
     AND NOT EXISTS (SELECT 1 FROM kid_tquestions q WHERE q.quiz_id = qid AND NOT kid_tq_complete(q.texts -> l))
$$;

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe', 'tquiz'));

-- Verrou : toute modification du contenu remet les trois langues « à valider » (la ligne n'existe que si le quiz a déjà été relu).
CREATE FUNCTION kid_review_tquiz() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE qid uuid; l text;
BEGIN
  IF TG_TABLE_NAME = 'kid_tquizzes' THEN
    qid := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'tquiz' AND item_id = OLD.id; RETURN OLD; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.band, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.band, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  ELSE
    qid := COALESCE(NEW.quiz_id, OLD.quiz_id);
    IF TG_OP = 'UPDATE' AND (NEW.quiz_id, NEW.position, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.quiz_id, OLD.position, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('tquiz', qid, l); END LOOP;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER kid_tquizzes_review AFTER INSERT OR UPDATE OR DELETE ON kid_tquizzes FOR EACH ROW EXECUTE FUNCTION kid_review_tquiz();
CREATE TRIGGER kid_tquestions_review AFTER INSERT OR UPDATE OR DELETE ON kid_tquestions FOR EACH ROW EXECUTE FUNCTION kid_review_tquiz();

-- Jardin : un quiz thématique terminé (quelle que soit la note) = 2 points, une seule fois par quiz (refaire ne rapporte rien).
CREATE FUNCTION kid_tq_attempts_garden() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM kid_garden_award(NEW.profile_id, 'tquiz:' || NEW.quiz_id, 2);
  RETURN NULL;
END $$;
CREATE TRIGGER kid_tq_attempts_garden AFTER INSERT ON kid_tq_attempts FOR EACH ROW EXECUTE FUNCTION kid_tq_attempts_garden();
