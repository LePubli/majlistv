"""Aide de test : valide pour les enfants tous les contenus Kids présents en base (migrations 141 et 143, verrou de validation ; quiz : toutes les langues).
Réservé aux tests qui vérifient autre chose que le verrou (celui-ci a son propre test : test_kids_review.py)."""

SQL = """
WITH kt AS (SELECT id FROM talks WHERE cardinality(kids_bands) > 0)
INSERT INTO kid_reviews(kind, item_id, lang, status, reviewed_at)
SELECT k, i, l, 'approved', now() FROM (
  SELECT 'talk' k, id i, '' l FROM kt
  UNION SELECT 'quiz', kt.id, l FROM kt CROSS JOIN unnest(ARRAY['fr', 'en', 'ar']) l
  UNION SELECT 'subs', s.talk_id, s.lang FROM transcript_segments s JOIN kt ON kt.id = s.talk_id
  UNION SELECT 'story', id, '' FROM audyn_items WHERE audience <> 'adults'
  UNION SELECT 'short', id, '' FROM public_shorts
  UNION SELECT 'series', id, '' FROM series
  UNION SELECT 'collection', id, '' FROM collections WHERE catalogue = 'kids' AND series_id IS NULL
  UNION SELECT 'universe', kid_cat_uuid(id), '' FROM categories WHERE catalogue_type = 'kids'
) x
ON CONFLICT (kind, item_id, lang) DO UPDATE SET status = 'approved', reviewed_at = now()
"""


def approve_all(cur):
    cur.execute(SQL)
