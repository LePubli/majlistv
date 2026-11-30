-- Mejliss Kids, étape 3 (30/11) : la reprise des histoires du soir est gardée sur le serveur, par enfant.
-- Un enfant reprend son histoire là où il l'a laissée, sur n'importe quel appareil (site, téléphone, télé).
-- Une seule position par enfant et par histoire ; « at » = moment de l'écoute (la plus récente gagne face à celle de l'appareil).
CREATE TABLE kid_story_resume (
  profile_id uuid NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
  item_id    uuid NOT NULL REFERENCES audyn_items(id) ON DELETE CASCADE,
  chapter_id uuid NOT NULL REFERENCES audyn_chapters(id) ON DELETE CASCADE,
  pos        int  NOT NULL CHECK (pos >= 0 AND pos <= 86400),
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, item_id)
);
