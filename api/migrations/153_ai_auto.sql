-- Quiz et « Passer à l'action » automatiques : réglage par chaîne suivie, et file de demandes (veille et rattrapage).
-- La génération reste faite par le service translator (quiz_jobs / practice_jobs) ; cette file décide quand la demander,
-- puis, si l'administrateur l'a choisi, valide les propositions.
ALTER TABLE watch_sources
  ADD COLUMN gen_quiz        boolean NOT NULL DEFAULT false,
  ADD COLUMN gen_practice    boolean NOT NULL DEFAULT false,
  ADD COLUMN gen_publication text    NOT NULL DEFAULT 'draft' CHECK (gen_publication IN ('draft', 'published'));

CREATE TABLE ai_auto (
  talk_id     uuid NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('quiz', 'practice')),
  publish     boolean NOT NULL DEFAULT false,      -- true : propositions validées sans relecture
  status      text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'queued', 'done', 'failed')),
  produced    int  NOT NULL DEFAULT 0,
  approved    int  NOT NULL DEFAULT 0,
  error       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (talk_id, kind)
);
CREATE INDEX idx_ai_auto_open ON ai_auto(created_at) WHERE status IN ('waiting', 'queued');
