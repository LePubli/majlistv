-- Verrou Kids (suite de la migration 142). Saisons : supprimer une saison qui avait un titre, ou changer l'ordre des saisons, change ce que l'enfant voit.
-- La série repasse alors « à valider » (la création et le renommage sont déjà suivis par la migration 004).
CREATE FUNCTION kid_review_season_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.title <> '' THEN PERFORM kid_changed('series', OLD.series_id); END IF;
  ELSIF NEW.position IS DISTINCT FROM OLD.position AND (NEW.title <> '' OR OLD.title <> '') THEN
    PERFORM kid_changed('series', NEW.series_id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER seasons_kid_review_order AFTER UPDATE OF position OR DELETE ON seasons FOR EACH ROW EXECUTE FUNCTION kid_review_season_order();

-- Afficher ou retirer les saisons montre ou cache leurs titres.
CREATE FUNCTION kid_review_series_seasons() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM seasons WHERE series_id = NEW.id AND title <> '') THEN PERFORM kid_changed('series', NEW.id); END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER series_kid_review_seasons AFTER UPDATE OF has_seasons ON series FOR EACH ROW
  WHEN (OLD.has_seasons IS DISTINCT FROM NEW.has_seasons) EXECUTE FUNCTION kid_review_series_seasons();

-- Collections Kids : titre et présentation. Une collection tenue par une série suit la validation de la série.
CREATE FUNCTION kid_review_collection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'collection' AND item_id = OLD.id; RETURN OLD; END IF;
  IF (NEW.title, NEW.description) IS DISTINCT FROM (OLD.title, OLD.description)
     OR (OLD.catalogue <> 'kids' AND NEW.catalogue = 'kids')
  THEN PERFORM kid_changed('collection', NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER collections_kid_review AFTER UPDATE OR DELETE ON collections FOR EACH ROW EXECUTE FUNCTION kid_review_collection();

-- Reprise de l'existant : les collections Kids publiées restent visibles, « à relire ».
INSERT INTO kid_reviews(kind, item_id, status)
  SELECT 'collection', id, 'legacy' FROM collections WHERE catalogue = 'kids' AND published AND series_id IS NULL;
