-- Mejliss Kids, verrou de validation (voir migration 141) : histoires du soir.
CREATE FUNCTION kid_review_story() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'story' AND item_id = OLD.id; RETURN OLD; END IF;
  IF (NEW.title, NEW.narrator, NEW.author, NEW.description, NEW.language, NEW.cover_key)
       IS DISTINCT FROM (OLD.title, OLD.narrator, OLD.author, OLD.description, OLD.language, OLD.cover_key)
     OR (OLD.audience = 'adults' AND NEW.audience <> 'adults')
  THEN PERFORM kid_changed('story', NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER audyn_items_kid_review AFTER UPDATE OR DELETE ON audyn_items FOR EACH ROW EXECUTE FUNCTION kid_review_story();

CREATE FUNCTION kid_review_chapter() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN PERFORM kid_changed('story', NEW.item_id);
  ELSIF TG_OP = 'DELETE' THEN PERFORM kid_changed('story', OLD.item_id);
  ELSIF (NEW.item_id, NEW.position, NEW.title, NEW.audio_key) IS DISTINCT FROM (OLD.item_id, OLD.position, OLD.title, OLD.audio_key)
  THEN PERFORM kid_changed('story', OLD.item_id); PERFORM kid_changed('story', NEW.item_id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER audyn_chapters_kid_review AFTER INSERT OR UPDATE OR DELETE ON audyn_chapters FOR EACH ROW EXECUTE FUNCTION kid_review_chapter();

INSERT INTO kid_reviews(kind, item_id, status)
  SELECT 'story', i.id, 'legacy' FROM audyn_items i
   WHERE i.status = 'published' AND i.audience IN ('kids', 'both') AND EXISTS (SELECT 1 FROM audyn_chapters c WHERE c.item_id = i.id);
