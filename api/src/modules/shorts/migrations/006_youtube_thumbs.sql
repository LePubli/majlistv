-- Images manquantes (voir migration 151) : même réparation pour les Shorts, hors contenus soumis à la validation Kids.
UPDATE public_shorts s SET thumb_url = regexp_replace(s.thumb_url,
    '^(https://i\.ytimg\.com/vi(?:_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+)_custom_[0-9]+(\.(?:jpg|webp)).*$', '\1\2')
 WHERE s.thumb_url ~ '^https://i\.ytimg\.com/vi(_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+_custom_[0-9]+\.(jpg|webp)'
   AND NOT EXISTS (SELECT 1 FROM kid_reviews r WHERE r.kind = 'short' AND r.item_id = s.id);
