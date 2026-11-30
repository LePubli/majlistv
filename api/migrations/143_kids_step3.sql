-- Mejliss Kids, étape 3 (30/11) : quiz des enfants en FR / EN / AR, vidéos externes plus sûres pour les enfants.
--
-- 1. Traductions des questions de quiz, rangées À PART des questions d'origine : le quiz adulte, les révisions et les cartes
--    mémoire ne changent pas. Une traduction est relue dans le Studio (brouillon → validée), puis le quiz de chaque langue est
--    validé pour les enfants (verrou Kids, une ligne « quiz » par langue).
-- 2. Vidéos externes : Dailymotion n'est jamais montré aux enfants (ses sous-titres ne peuvent pas être coupés) ; réglage
--    « Kids : vidéos copiées chez nous uniquement » ; contrôle de la vidéo sur sa plateforme (durée) par le transcripteur.

ALTER TABLE kid_reviews DROP CONSTRAINT kid_reviews_reason_check;
ALTER TABLE kid_reviews ADD CONSTRAINT kid_reviews_reason_check CHECK (reason IN ('new', 'changed', 'withdrawn', 'copied', 'platform'));

-- ------------------------------------------------------------------ Vidéos externes
-- Réglage Admin → Paramètres → Espace enfants (lu directement en base : aucune variable d'environnement pour ce réglage).
CREATE FUNCTION kid_hosted_only() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT lower(trim(value)) IN ('true', 'on', '1', 'yes') FROM app_settings WHERE key = 'kids_hosted_only'), false)
$$;

-- Le verrou garde sa règle et ajoute, pour une vidéo : jamais Dailymotion ; seulement les vidéos copiées chez nous si le réglage
-- est activé. Tout ce qui passe par kid_ok() en profite (catalogue, fiche, jeton de lecture, sous-titres, séries).
CREATE OR REPLACE FUNCTION kid_ok(k text, i uuid, l text DEFAULT '') RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM kid_reviews r WHERE r.kind = k AND r.item_id = i AND r.lang = l AND r.status <> 'pending')
     AND (k <> 'talk' OR NOT EXISTS (SELECT 1 FROM talks t WHERE t.id = i AND (t.source = 'dailymotion' OR (t.source <> 'upload' AND kid_hosted_only()))))
$$;

-- Contrôle quotidien de la vidéo sur sa plateforme (transcripteur, kid_watch.py) : durée de référence et date du dernier contrôle.
ALTER TABLE talks ADD COLUMN ext_duration_s int, ADD COLUMN ext_checked_at timestamptz;

-- ------------------------------------------------------------------ Quiz : une validation par langue
CREATE FUNCTION quiz_lang(x text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT lower(split_part(COALESCE(x, ''), '-', 1)) $$;

CREATE TABLE quiz_translations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
  talk_id     uuid NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  lang        text NOT NULL CHECK (lang IN ('fr', 'en', 'ar')),
  question    text NOT NULL,
  options     jsonb NOT NULL,                       -- même ordre que les réponses d'origine (la bonne réponse ne bouge pas)
  explanation text NOT NULL DEFAULT '',
  origin      text NOT NULL DEFAULT 'ai' CHECK (origin IN ('ai', 'manual')),
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rejected')),
  stale       boolean NOT NULL DEFAULT false,       -- la question d'origine a changé depuis : à relire
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, lang),
  CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) BETWEEN 3 AND 4)
);
CREATE INDEX idx_quiz_translations_talk ON quiz_translations(talk_id, lang, status);

-- Demandes de traduction (une par vidéo et par langue) : reprises par le service translator.
CREATE TABLE quiz_translate_jobs (
  talk_id    uuid NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  lang       text NOT NULL CHECK (lang IN ('fr', 'en', 'ar')),
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'failed')),
  produced   int  NOT NULL DEFAULT 0,
  error      text,
  attempts   int  NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (talk_id, lang)
);
CREATE INDEX idx_quiz_translate_jobs_queue ON quiz_translate_jobs(created_at) WHERE status IN ('pending', 'processing');

-- Toutes les langues du quiz d'une vidéo redeviennent « à valider ».
CREATE FUNCTION kid_changed_all(k text, i uuid) RETURNS void LANGUAGE sql AS $$
  UPDATE kid_reviews SET reason = CASE WHEN status = 'pending' THEN reason ELSE 'changed' END, status = 'pending', changed_at = now()
   WHERE kind = k AND item_id = i AND NOT (status = 'pending' AND changed_at = now())
$$;

-- Question d'origine : une modification touche toutes les langues (les traductions reprennent ses réponses et sa bonne réponse).
CREATE OR REPLACE FUNCTION kid_review_quiz() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'approved' THEN PERFORM kid_changed_all('quiz', NEW.talk_id); END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status = 'approved' THEN PERFORM kid_changed_all('quiz', OLD.talk_id); END IF;
  ELSIF (OLD.status = 'approved' OR NEW.status = 'approved')
    AND (NEW.talk_id, NEW.lang, NEW.question, NEW.options, NEW.correct_index, NEW.explanation, NEW.status = 'approved')
        IS DISTINCT FROM (OLD.talk_id, OLD.lang, OLD.question, OLD.options, OLD.correct_index, OLD.explanation, OLD.status = 'approved')
  THEN PERFORM kid_changed_all('quiz', OLD.talk_id); PERFORM kid_changed_all('quiz', NEW.talk_id);
  END IF;
  RETURN NULL;
END $$;

-- Le texte d'origine change : ses traductions repassent en brouillon (à relire dans le Studio).
CREATE FUNCTION quiz_translations_stale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.question, NEW.options, NEW.explanation) IS DISTINCT FROM (OLD.question, OLD.options, OLD.explanation) THEN
    UPDATE quiz_translations SET status = 'draft', stale = true, updated_at = now() WHERE question_id = NEW.id AND status <> 'rejected';
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER quiz_questions_tr_stale AFTER UPDATE ON quiz_questions FOR EACH ROW EXECUTE FUNCTION quiz_translations_stale();

-- Traduction : seule sa langue redevient « à valider ».
CREATE FUNCTION kid_review_quiz_tr() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'approved' THEN PERFORM kid_changed('quiz', NEW.talk_id, NEW.lang); END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status = 'approved' THEN PERFORM kid_changed('quiz', OLD.talk_id, OLD.lang); END IF;
  ELSIF (OLD.status = 'approved' OR NEW.status = 'approved')
    AND (NEW.lang, NEW.question, NEW.options, NEW.explanation, NEW.status = 'approved')
        IS DISTINCT FROM (OLD.lang, OLD.question, OLD.options, OLD.explanation, OLD.status = 'approved')
  THEN PERFORM kid_changed('quiz', OLD.talk_id, OLD.lang); PERFORM kid_changed('quiz', NEW.talk_id, NEW.lang);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER quiz_translations_kid_review AFTER INSERT OR UPDATE OR DELETE ON quiz_translations FOR EACH ROW EXECUTE FUNCTION kid_review_quiz_tr();

-- Reprise : l'ancienne validation du quiz (sans langue) devient celle de chaque langue de ses questions validées.
INSERT INTO kid_reviews(kind, item_id, lang, status, reason, changed_at, reviewed_at, reviewed_by)
  SELECT DISTINCT r.kind, r.item_id, quiz_lang(q.lang), r.status, r.reason, r.changed_at, r.reviewed_at, r.reviewed_by
    FROM kid_reviews r JOIN quiz_questions q ON q.talk_id = r.item_id AND q.status = 'approved'
   WHERE r.kind = 'quiz' AND r.lang = '' AND quiz_lang(q.lang) <> ''
  ON CONFLICT DO NOTHING;
DELETE FROM kid_reviews WHERE kind = 'quiz' AND lang = '';

-- Quiz visible d'un enfant dans au moins une langue.
CREATE FUNCTION kid_quiz_ok(i uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM kid_reviews r WHERE r.kind = 'quiz' AND r.item_id = i AND r.status <> 'pending')
$$;
