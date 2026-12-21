-- Images manquantes : les miniatures personnalisées YouTube (« hq720_custom_2.jpg?sqp=… ») finissent par répondre 404.
-- On les remplace par l'adresse stable de la même image (« hq720.jpg »).
-- Les vidéos soumises à la validation Kids (ligne dans kid_reviews) ne sont PAS touchées : changer leur image les
-- repasserait « en attente » et les cacherait aux enfants.
UPDATE talks t SET external_thumb = regexp_replace(t.external_thumb,
    '^(https://i\.ytimg\.com/vi(?:_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+)_custom_[0-9]+(\.(?:jpg|webp)).*$', '\1\2')
 WHERE t.external_thumb ~ '^https://i\.ytimg\.com/vi(_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+_custom_[0-9]+\.(jpg|webp)'
   AND NOT EXISTS (SELECT 1 FROM kid_reviews r WHERE r.kind = 'talk' AND r.item_id = t.id);

-- Veille des chaînes (Admin) : mêmes adresses.
UPDATE watch_items SET thumb = regexp_replace(thumb,
    '^(https://i\.ytimg\.com/vi(?:_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+)_custom_[0-9]+(\.(?:jpg|webp)).*$', '\1\2')
 WHERE thumb ~ '^https://i\.ytimg\.com/vi(_webp)?/[A-Za-z0-9_-]{11}/[a-z0-9]+_custom_[0-9]+\.(jpg|webp)';
