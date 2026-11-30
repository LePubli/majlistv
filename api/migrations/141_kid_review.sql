-- Mejliss Kids, étape 2 « univers » : verrou de validation des contenus montrés aux enfants.
-- Règle (décision d'Epok, 30/11) : le contenu Kids DÉJÀ EN LIGNE reste visible (« à relire ») ; tout contenu nouveau ou modifié
-- est invisible des enfants tant qu'un administrateur ne l'a pas validé.
-- Principe « fermé par défaut » : pas de ligne ici = invisible. Les déclencheurs remettent « pending » à chaque modification,
-- quel que soit son chemin (studio, import, transcripteur, worker, traduction, éditeur, SQL direct).
-- Une vidéo, son quiz et chacune de ses langues de sous-titres se valident séparément.

CREATE TABLE kid_reviews (
  kind        text NOT NULL CHECK (kind IN ('talk', 'quiz', 'subs', 'story', 'short', 'series')),
  item_id     uuid NOT NULL,
  lang        text NOT NULL DEFAULT '',           -- langue des sous-titres ; vide pour les autres contenus
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('legacy', 'approved', 'pending')),
  reason      text NOT NULL DEFAULT 'new' CHECK (reason IN ('new', 'changed', 'withdrawn')),
  changed_at  timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (kind, item_id, lang)
);

-- Visible par les enfants ? (validé, ou déjà en ligne avant le verrou)
CREATE FUNCTION kid_ok(k text, i uuid, l text DEFAULT '') RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM kid_reviews r WHERE r.kind = k AND r.item_id = i AND r.lang = l AND r.status <> 'pending')
$$;

-- Un contenu a changé : il redevient invisible. La ligne est toujours réécrite (même déjà en attente) pour la verrouiller :
-- une validation en cours sur la même ligne ne peut pas « passer par-dessus » la modification.
CREATE FUNCTION kid_changed(k text, i uuid, l text DEFAULT '') RETURNS void LANGUAGE sql AS $$
  UPDATE kid_reviews SET reason = CASE WHEN status = 'pending' THEN reason ELSE 'changed' END, status = 'pending', changed_at = now()
   WHERE kind = k AND item_id = i AND lang = l AND NOT (status = 'pending' AND changed_at = now())
$$;

-- Vidéo : titre, description, intervenant, fichier ou image, ou tranche d'âge AJOUTÉE (retirer une tranche ne montre rien de nouveau).
-- Le premier remplissage automatique du fichier et de l'image d'une vidéo archive.org (NULL → valeur) n'est pas une modification.
CREATE FUNCTION kid_review_talk() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN DELETE FROM kid_reviews WHERE kind IN ('talk', 'quiz', 'subs') AND item_id = OLD.id; RETURN OLD; END IF;
  IF (NEW.title, NEW.description, NEW.speaker, NEW.source, NEW.video_ref, NEW.media_prefix, NEW.poster_key)
       IS DISTINCT FROM (OLD.title, OLD.description, OLD.speaker, OLD.source, OLD.video_ref, OLD.media_prefix, OLD.poster_key)
     OR (OLD.external_file IS NOT NULL AND NEW.external_file IS DISTINCT FROM OLD.external_file)
     OR (OLD.external_thumb IS NOT NULL AND NEW.external_thumb IS DISTINCT FROM OLD.external_thumb)
     OR NOT (COALESCE(NEW.kids_bands, '{}') <@ COALESCE(OLD.kids_bands, '{}'))
  THEN PERFORM kid_changed('talk', NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER talks_kid_review AFTER UPDATE OR DELETE ON talks FOR EACH ROW EXECUTE FUNCTION kid_review_talk();

-- Quiz : seules les questions approuvées sont montrées aux enfants.
CREATE FUNCTION kid_review_quiz() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'approved' THEN PERFORM kid_changed('quiz', NEW.talk_id); END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status = 'approved' THEN PERFORM kid_changed('quiz', OLD.talk_id); END IF;
  ELSIF (OLD.status = 'approved' OR NEW.status = 'approved')
    AND (NEW.talk_id, NEW.lang, NEW.question, NEW.options, NEW.correct_index, NEW.explanation, NEW.status = 'approved')
        IS DISTINCT FROM (OLD.talk_id, OLD.lang, OLD.question, OLD.options, OLD.correct_index, OLD.explanation, OLD.status = 'approved')
  THEN PERFORM kid_changed('quiz', OLD.talk_id); PERFORM kid_changed('quiz', NEW.talk_id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER quiz_kid_review AFTER INSERT OR UPDATE OR DELETE ON quiz_questions FOR EACH ROW EXECUTE FUNCTION kid_review_quiz();

-- Sous-titres : chaque langue à part (une traduction automatique nouvelle reste cachée). Un simple recalage des temps ne compte pas.
CREATE FUNCTION kid_review_subs() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    IF TG_OP = 'DELETE' OR (NEW.talk_id, NEW.lang, NEW.text) IS DISTINCT FROM (OLD.talk_id, OLD.lang, OLD.text)
    THEN PERFORM kid_changed('subs', OLD.talk_id, OLD.lang); END IF;
  END IF;
  IF TG_OP = 'INSERT' THEN PERFORM kid_changed('subs', NEW.talk_id, NEW.lang);
  ELSIF TG_OP = 'UPDATE' THEN
    IF (NEW.talk_id, NEW.lang, NEW.text) IS DISTINCT FROM (OLD.talk_id, OLD.lang, OLD.text) THEN PERFORM kid_changed('subs', NEW.talk_id, NEW.lang); END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER segments_kid_review AFTER INSERT OR UPDATE OR DELETE ON transcript_segments FOR EACH ROW EXECUTE FUNCTION kid_review_subs();

-- Reprise de l'existant : ce qui est EN LIGNE pour les enfants au moment de l'installation reste visible, « à relire ».
CREATE TEMP TABLE kid_online ON COMMIT DROP AS
  SELECT t.id FROM talks t
   WHERE cardinality(t.kids_bands) > 0 AND t.video_status = 'ready'
     AND (t.publication = 'published' OR (t.publication = 'scheduled' AND t.publish_at <= now())) AND t.review_status IN ('none', 'approved');
INSERT INTO kid_reviews(kind, item_id, status) SELECT 'talk', id, 'legacy' FROM kid_online;
INSERT INTO kid_reviews(kind, item_id, status)
  SELECT DISTINCT 'quiz', q.talk_id, 'legacy' FROM quiz_questions q JOIN kid_online o ON o.id = q.talk_id WHERE q.status = 'approved';
INSERT INTO kid_reviews(kind, item_id, lang, status)
  SELECT DISTINCT 'subs', s.talk_id, s.lang, 'legacy' FROM transcript_segments s JOIN kid_online o ON o.id = s.talk_id;
