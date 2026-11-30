-- Mejliss Kids, verrou de validation (voir migration 141) : textes et images des séries montrées aux enfants.
-- Les épisodes sont des vidéos : chacun est déjà validé à part.
CREATE FUNCTION kid_review_series() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'series' AND item_id = OLD.id; RETURN OLD; END IF;
  IF (NEW.title, NEW.description, NEW.speaker, NEW.poster_key, NEW.cover_key)
       IS DISTINCT FROM (OLD.title, OLD.description, OLD.speaker, OLD.poster_key, OLD.cover_key)
     OR (OLD.audience = 'adult' AND NEW.audience <> 'adult')
     OR NOT (NEW.kids_bands <@ OLD.kids_bands)
  THEN PERFORM kid_changed('series', NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER series_kid_review AFTER UPDATE OR DELETE ON series FOR EACH ROW EXECUTE FUNCTION kid_review_series();

CREATE FUNCTION kid_review_season() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.title <> '' THEN PERFORM kid_changed('series', NEW.series_id); END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.title IS DISTINCT FROM OLD.title THEN PERFORM kid_changed('series', NEW.series_id); END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER seasons_kid_review AFTER INSERT OR UPDATE ON seasons FOR EACH ROW EXECUTE FUNCTION kid_review_season();

INSERT INTO kid_reviews(kind, item_id, status)
  SELECT 'series', s.id, 'legacy' FROM series s
   WHERE s.published AND EXISTS (SELECT 1 FROM series_episodes e WHERE e.series_id = s.id AND kid_ok('talk', e.talk_id));
