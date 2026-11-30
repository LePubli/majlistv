-- Verrou Kids, complément (suite de la migration 141) :
--   * les textes et images des UNIVERS (catégories Kids) et de leurs thèmes, et des COLLECTIONS Kids (déclencheur et reprise
--     dans la migration 005 du module Séries, qui ajoute la colonne collections.series_id), se valident aussi ;
--   * une vidéo « copiée chez nous » est signalée comme telle, pour que la revalidation se comprenne d'un coup d'œil.

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_kind_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_kind_check
  CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series', 'collection', 'universe'));
ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_reason_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_reason_check CHECK (reason IN ('new', 'changed', 'withdrawn', 'copied'));

-- Les catégories ont un numéro entier : il est rangé dans kid_reviews.item_id sous cette forme d'identifiant.
CREATE FUNCTION kid_cat_uuid(n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
  SELECT ('00000000-0000-0000-0000-' || lpad(to_hex(n), 12, '0'))::uuid
$$;

-- Univers et thèmes : noms (FR / EN / AR), pictogramme et image. L'ordre, la couleur et les textes non montrés aux enfants ne comptent pas.
CREATE FUNCTION kid_review_category() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'universe' AND item_id = kid_cat_uuid(OLD.id); RETURN OLD; END IF;
  IF (NEW.name, NEW.translations -> 'en' ->> 'name', NEW.translations -> 'ar' ->> 'name', NEW.icon, NEW.image)
       IS DISTINCT FROM (OLD.name, OLD.translations -> 'en' ->> 'name', OLD.translations -> 'ar' ->> 'name', OLD.icon, OLD.image)
     OR (OLD.catalogue_type <> 'kids' AND NEW.catalogue_type = 'kids')
  THEN PERFORM kid_changed('universe', kid_cat_uuid(NEW.id)); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER categories_kid_review AFTER UPDATE OR DELETE ON categories FOR EACH ROW EXECUTE FUNCTION kid_review_category();

-- Copie chez nous : la vidéo reste à revalider (le fichier n'est plus le même), avec un motif clair.
-- Le nom du déclencheur le fait passer après « talks_kid_review » (ordre alphabétique de PostgreSQL).
CREATE FUNCTION kid_review_talk_copied() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE kid_reviews SET reason = 'copied' WHERE kind = 'talk' AND item_id = NEW.id AND status = 'pending' AND reason = 'changed';
  RETURN NULL;
END $$;
CREATE TRIGGER talks_kid_review_copied AFTER UPDATE OF source ON talks FOR EACH ROW
  WHEN (OLD.source <> 'upload' AND NEW.source = 'upload') EXECUTE FUNCTION kid_review_talk_copied();

-- Reprise de l'existant : les univers actifs restent visibles, « à relire ».
INSERT INTO kid_reviews(kind, item_id, status)
  SELECT 'universe', kid_cat_uuid(id), 'legacy' FROM categories WHERE catalogue_type = 'kids' AND is_active;
