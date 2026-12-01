-- Mejliss Kids : un quiz thématique ou un jeu peut convenir à PLUSIEURS tranches d'âge (livraison complémentaire de ChatGPT du 01/12 :
-- les six jeux familiaux s'adressent aux quatre tranches, les quiz du prototype aux 9-12 et 13-15 ans).
-- « band » reste la première tranche (compatibilité) ; « bands » est la liste complète, utilisée pour choisir ce que voit l'enfant.
-- Une seule validation d'Epok par contenu, quelle que soit le nombre de tranches.
ALTER TABLE kid_tquizzes ADD COLUMN bands text[];
UPDATE kid_tquizzes SET bands = ARRAY[band];
ALTER TABLE kid_tquizzes ALTER COLUMN bands SET NOT NULL;
ALTER TABLE kid_tquizzes ADD CONSTRAINT kid_tquizzes_bands_check CHECK (cardinality(bands) BETWEEN 1 AND 4 AND bands <@ ARRAY['3-5', '6-8', '9-12', '13-15']::text[]);

ALTER TABLE kid_games ADD COLUMN bands text[];
UPDATE kid_games SET bands = ARRAY[band];
ALTER TABLE kid_games ALTER COLUMN bands SET NOT NULL;
ALTER TABLE kid_games ADD CONSTRAINT kid_games_bands_check CHECK (cardinality(bands) BETWEEN 1 AND 4 AND bands <@ ARRAY['3-5', '6-8', '9-12', '13-15']::text[]);

-- Le verrou de validation voit aussi un changement de tranches (il remet les trois langues « à valider »).
CREATE OR REPLACE FUNCTION kid_review_tquiz() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE qid uuid; l text;
BEGIN
  IF TG_TABLE_NAME = 'kid_tquizzes' THEN
    qid := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'tquiz' AND item_id = OLD.id; RETURN OLD; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.band, NEW.bands, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.band, OLD.bands, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  ELSE
    qid := COALESCE(NEW.quiz_id, OLD.quiz_id);
    IF TG_OP = 'UPDATE' AND (NEW.quiz_id, NEW.position, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.quiz_id, OLD.position, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('tquiz', qid, l); END LOOP;
  RETURN COALESCE(NEW, OLD);
END $$;

CREATE OR REPLACE FUNCTION kid_review_game() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gid uuid; l text;
BEGIN
  IF TG_TABLE_NAME = 'kid_games' THEN
    gid := COALESCE(NEW.id, OLD.id);
    IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind = 'game' AND item_id = OLD.id; RETURN OLD; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.band, NEW.bands, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.band, OLD.bands, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  ELSE
    gid := COALESCE(NEW.game_id, OLD.game_id);
    IF TG_OP = 'UPDATE' AND (NEW.game_id, NEW.position, NEW.group_key, NEW.texts, NEW.nature, NEW.source) IS NOT DISTINCT FROM (OLD.game_id, OLD.position, OLD.group_key, OLD.texts, OLD.nature, OLD.source) THEN RETURN NEW; END IF;
  END IF;
  FOREACH l IN ARRAY ARRAY['fr', 'en', 'ar'] LOOP PERFORM kid_changed('game', gid, l); END LOOP;
  RETURN COALESCE(NEW, OLD);
END $$;
