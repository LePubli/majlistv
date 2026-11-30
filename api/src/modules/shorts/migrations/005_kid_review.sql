-- Mejliss Kids, verrou de validation (voir migration 141) : shorts montrés aux enfants.
-- kids_bands vide = toutes les tranches : le vider est donc un élargissement.
CREATE FUNCTION kid_review_short() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'short' AND item_id = OLD.id; RETURN OLD; END IF;
  IF (NEW.talk_id, NEW.title, NEW.description, NEW.author, NEW.play, NEW.video_key, NEW.video_ref, NEW.poster_key, NEW.thumb_url)
       IS DISTINCT FROM (OLD.talk_id, OLD.title, OLD.description, OLD.author, OLD.play, OLD.video_key, OLD.video_ref, OLD.poster_key, OLD.thumb_url)
     OR (NEW.catalogue = 'kids' AND OLD.catalogue IS DISTINCT FROM 'kids')
     OR (cardinality(OLD.kids_bands) > 0 AND (cardinality(NEW.kids_bands) = 0 OR NOT (NEW.kids_bands <@ OLD.kids_bands)))
  THEN PERFORM kid_changed('short', NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER public_shorts_kid_review AFTER UPDATE OR DELETE ON public_shorts FOR EACH ROW EXECUTE FUNCTION kid_review_short();

INSERT INTO kid_reviews(kind, item_id, status)
  SELECT 'short', s.id, 'legacy' FROM public_shorts s LEFT JOIN talks t ON t.id = s.talk_id
   WHERE s.status = 'published' AND (s.play = 'youtube' OR s.copy_status IS NULL OR s.copy_status = 'done')
     AND ((s.talk_id IS NULL AND s.catalogue = 'kids') OR (s.talk_id IS NOT NULL AND kid_ok('talk', t.id)));
