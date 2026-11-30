-- Mejliss Kids, étape 5 (décisions d'Epok du 30/11) : moteur de croissance du Jardin de la foi.
-- Chaque profil enfant a une plante. Une activité NOUVELLE et terminée rapporte des points (refaire ne rapporte rien),
-- 10 points par jour au plus (l'excédent est perdu). L'activité passée ne compte pas : rien n'est repris de l'historique.
-- La plante peut redescendre, comme la foi qui monte et descend : après 3 jours sans activité, -2 points par jour,
-- jamais plus d'un stade perdu par semaine, jamais sous la petite pousse. Elle remonte dès que l'enfant revient.
-- Stades (total de points) : 1 = 0, 2 = 10, 3 = 30, 4 = 60, 5 = 100, 6 = 150.
-- Tout est calculé ici, dans la base : les déclencheurs comptent les activités quel que soit leur chemin (site, application, télé).

CREATE TABLE kid_garden (
  profile_id   uuid PRIMARY KEY REFERENCES kid_profiles(id) ON DELETE CASCADE,
  points       int  NOT NULL DEFAULT 0 CHECK (points >= 0),
  day          date NOT NULL,                       -- jour (heure de Paris) du compteur ci-dessous
  day_points   int  NOT NULL DEFAULT 0,             -- points gagnés ce jour-là (plafond)
  last_active  date NOT NULL,                       -- dernier jour avec une activité comptée (ou création de la plante)
  settled_on   date NOT NULL,                       -- dernier jour pour lequel la baisse a été calculée
  week_start   date NOT NULL,                       -- lundi de la semaine en cours (limite d'un stade perdu par semaine)
  week_floor   int  NOT NULL DEFAULT 0,             -- points minimum pendant cette semaine
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Activités déjà comptées (une seule fois chacune) : « video:<id> », « quiz:<id> », « story:<id> », « action:<id> », « ramadan:<…> ».
CREATE TABLE kid_garden_events (
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  key        text NOT NULL CHECK (char_length(key) BETWEEN 3 AND 200),
  points     int  NOT NULL,                         -- points réellement ajoutés (0 si le plafond du jour était atteint)
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, key)
);
CREATE INDEX idx_kid_garden_events_day ON kid_garden_events(profile_id, created_at);

CREATE FUNCTION kid_today() RETURNS date LANGUAGE sql STABLE AS $$ SELECT (now() AT TIME ZONE 'Europe/Paris')::date $$;

-- Stade (1 à 6) d'un total de points, et seuil d'un stade.
CREATE FUNCTION kid_stage(p int) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p >= 150 THEN 6 WHEN p >= 100 THEN 5 WHEN p >= 60 THEN 4 WHEN p >= 30 THEN 3 WHEN p >= 10 THEN 2 ELSE 1 END
$$;
CREATE FUNCTION kid_stage_min(s int) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT (ARRAY[0, 10, 30, 60, 100, 150])[GREATEST(1, LEAST(6, s))]
$$;

-- Plante d'un enfant, créée au premier besoin (ce jour-là compte comme actif : pas de baisse immédiate).
CREATE FUNCTION kid_garden_row(pid uuid) RETURNS kid_garden LANGUAGE plpgsql AS $$
DECLARE g kid_garden; t date := kid_today();
BEGIN
  INSERT INTO kid_garden(profile_id, day, last_active, settled_on, week_start, week_floor)
    VALUES (pid, t, t, t, date_trunc('week', t)::date, 0)
    ON CONFLICT (profile_id) DO NOTHING;
  SELECT * INTO g FROM kid_garden WHERE profile_id = pid FOR UPDATE;
  RETURN g;
END $$;

-- Baisse due à l'inactivité, jour par jour, jusqu'à aujourd'hui (calculée à la lecture ou avant un gain).
CREATE FUNCTION kid_garden_settle(pid uuid) RETURNS kid_garden LANGUAGE plpgsql AS $$
DECLARE g kid_garden; t date := kid_today(); d date; n int := 0;
BEGIN
  g := kid_garden_row(pid);
  d := g.settled_on;
  WHILE d < t AND n < 800 LOOP
    d := d + 1; n := n + 1;
    IF date_trunc('week', d)::date <> g.week_start THEN
      -- Nouvelle semaine : on ne peut pas descendre plus bas que le début du stade précédent.
      g.week_start := date_trunc('week', d)::date;
      g.week_floor := kid_stage_min(kid_stage(g.points) - 1);
    END IF;
    IF d - g.last_active > 3 THEN
      g.points := GREATEST(g.week_floor, g.points - 2, 0);
    END IF;
  END LOOP;
  IF n > 0 THEN
    UPDATE kid_garden SET points = g.points, settled_on = t, week_start = g.week_start, week_floor = g.week_floor, updated_at = now()
     WHERE profile_id = pid;
    g.settled_on := t;
  END IF;
  RETURN g;
END $$;

-- Gain : une activité nouvelle (clé jamais vue) ajoute ses points, dans la limite de 10 par jour. Renvoie les points ajoutés.
CREATE FUNCTION kid_garden_award(pid uuid, k text, pts int) RETURNS int LANGUAGE plpgsql AS $$
DECLARE g kid_garden; t date := kid_today(); got int;
BEGIN
  IF pid IS NULL OR NOT EXISTS (SELECT 1 FROM kid_profiles WHERE id = pid) THEN RETURN 0; END IF;
  IF EXISTS (SELECT 1 FROM kid_garden_events WHERE profile_id = pid AND key = k) THEN RETURN 0; END IF;
  g := kid_garden_settle(pid);
  IF g.day <> t THEN g.day := t; g.day_points := 0; END IF;
  got := GREATEST(0, LEAST(pts, 10 - g.day_points));
  INSERT INTO kid_garden_events(profile_id, key, points) VALUES (pid, k, got) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 0; END IF;
  -- Ce qui a été atteint cette semaine ne peut pas redescendre de plus d'un stade avant la semaine suivante.
  UPDATE kid_garden SET points = g.points + got, day = t, day_points = g.day_points + got, last_active = t, updated_at = now(),
         week_floor = GREATEST(g.week_floor, kid_stage_min(kid_stage(g.points + got) - 1))
   WHERE profile_id = pid;
  RETURN got;
END $$;

-- ------------------------------------------------------------------ Activités comptées (déclencheurs)
-- Vidéo regardée jusqu'au bout (première fois).
CREATE FUNCTION kid_garden_video() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.completed AND (TG_OP = 'INSERT' OR NOT OLD.completed) THEN
    PERFORM kid_garden_award(NEW.profile_id, 'video:' || NEW.talk_id, 2);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER kid_progress_garden AFTER INSERT OR UPDATE OF completed ON kid_progress FOR EACH ROW EXECUTE FUNCTION kid_garden_video();

-- Quiz d'une vidéo terminé, quelle que soit la note (premier essai).
CREATE FUNCTION kid_garden_quiz() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM kid_garden_award(NEW.profile_id, 'quiz:' || NEW.talk_id, 2);
  RETURN NULL;
END $$;
CREATE TRIGGER kid_quiz_attempts_garden AFTER INSERT ON kid_quiz_attempts FOR EACH ROW EXECUTE FUNCTION kid_garden_quiz();

-- Petite action validée par le parent.
CREATE FUNCTION kid_garden_action() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'validated' AND (TG_OP = 'INSERT' OR OLD.status <> 'validated') THEN
    PERFORM kid_garden_award(NEW.profile_id, 'action:' || NEW.id, 3);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER kid_actions_garden AFTER INSERT OR UPDATE OF status ON kid_actions FOR EACH ROW EXECUTE FUNCTION kid_garden_action();

-- Case du circuit de Ramadan validée par le parent.
CREATE FUNCTION kid_garden_ramadan() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'validated' AND (TG_OP = 'INSERT' OR OLD.status <> 'validated') THEN
    PERFORM kid_garden_award(NEW.profile_id, 'ramadan:' || NEW.hyear || ':' || NEW.day || ':' || NEW.item_id, 1);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER ramadan_kid_marks_garden AFTER INSERT OR UPDATE OF status ON ramadan_kid_marks FOR EACH ROW EXECUTE FUNCTION kid_garden_ramadan();
-- Histoire du soir écoutée en entier : comptée par l'API (fin du dernier chapitre, module Audyn).
