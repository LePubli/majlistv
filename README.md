# Mejliss TV

Plateforme de conférences vidéo à la demande (« Des conférences qui éclairent », noir et or), devenue plateforme
d'apprentissage : regarder → comprendre (quiz) → retenir (révision espacée) → mettre en pratique (engagements, bilan).
Espace enfants « Mejliss TV Kids ». Français, anglais, arabe (droite à gauche). Site, PWA et application Android.

Code technique : `majlistv`. Dépôt : GitHub `LePubli/majlistv`, branche `main`.

## Architecture

| Dossier | Rôle | Technique | Déploiement DockPanel |
|---|---|---|---|
| `api/` | API, migrations, 37 modules (`api/src/modules/`) | Node.js 22, Fastify 5, zod 4, PostgreSQL | `majlistv-api` (Dockerfile **racine** : `Dockerfile`) |
| `web/` | Site et PWA | Next.js 15, React 18 | `majlistv-web` (`web/Dockerfile`) |
| `mobile/` | Application Android | Expo 58, React Native | APK fabriqué par GitHub Actions |
| `worker/` | Conversion vidéo, rendus du montage | Node.js, FFmpeg | `majlistv-worker` |
| `transcriber/` | Transcription Whisper, import de vidéos, intervenants, suivi du visage | Python 3.12 | `majlistv-transcriber` |
| `translator/` | Traduction des sous-titres, résumés | Python 3.12 | `majlistv-translator` |
| `dubbing/` | Doublage français (Piper + conversion de voix) | Python 3.11 | `majlistv-dubbing` |
| `search/` | Recherche | Meilisearch | `majlistv-search` |
| `garage/` | Stockage vidéo (S3) | Garage | `majlistv-storage` |
| `ops/` | Scripts du serveur : limites, contrôle après déploiement, sauvegarde, audits | bash, Node | copiés sur le VPS |
| `local/` | Essai sur un poste (Docker Compose) | — | jamais en production |
| `docs/` | Documentation | — | — |

Base de données : PostgreSQL (Docker App DockPanel `postgres-majlisstv`). Les migrations (`api/migrations/` et
`api/src/modules/*/migrations/`) s'appliquent toutes seules au démarrage de l'API.

**Ne jamais mettre de `docker-compose.yml` à la racine du dépôt** : DockPanel passerait en mode Compose et refuserait la construction.

## Prérequis

- Production : un VPS Ubuntu 24.04 avec DockPanel (Git Deploy), nginx, un nom de domaine par service public.
- Poste local (facultatif) : Docker et Docker Compose, Node.js 22, Python 3.12.

## Installation complète (serveur neuf)

Le guide pas à pas est `docs/RECONSTRUIRE-DE-ZERO.md` (ordre des services, variables de chacun, restauration des données, contrôle final).

## Configuration

Variables de l'API (DockPanel → `majlistv-api` → Variables) : `APP_NAME`, `CORS_ORIGIN`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES`,
`SETTINGS_KEY`, `PRACTICE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `MEILI_MASTER_KEY`, `S3_*`. Site : `API_URL`, `CSP_STORAGE_ORIGINS`.
Modèle : `.env.example`.

- `SETTINGS_KEY` est identique sur api, translator, transcriber et dubbing.
- **Ne jamais changer `SETTINGS_KEY` ni `PRACTICE_KEY`** : les réglages secrets et les engagements des membres deviendraient illisibles.
- Les autres réglages (paiement Stripe, e-mails, traduction, fonctions activables, menus, apparence) se font dans le site : Admin → Paramètres, Fonctions, Menus, Apparence.

## Lancement en local (essai)

```bash
cp .env.example .env        # puis remplir POSTGRES_PASSWORD, JWT_SECRET (openssl rand -hex 32), ADMIN_EMAIL, ADMIN_PASSWORD
cd local
docker compose --env-file ../.env up -d --build
docker compose logs -f api
curl http://127.0.0.1:3000/health
```

Site en développement :

```bash
cd web
npm ci
API_URL=http://127.0.0.1:3000 npm run dev
```

## Mise à jour en production

1. Le code est poussé sur `main`.
2. DockPanel → Git Deploy → **Redeploy**, dans l'ordre : `majlistv-api` (migrations au démarrage), puis `majlistv-web`, puis seulement les services modifiés (worker, transcriber, translator, dubbing).
3. Sur le VPS :

```bash
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

Résultat attendu du contrôle : 0 échec. (`apply-limits.sh` et `verify-deploy.sh` sont versionnés dans `ops/`.)

Application mobile : un changement d'écran ou de texte arrive par mise à jour en ligne (fermer et rouvrir l'application deux fois) ; un changement natif demande un nouvel APK (GitHub → Actions → « Application Android (APK) »).

## Tests

```bash
bash ops/ci/run-api-tests.sh                 # API : PostgreSQL de test sur 127.0.0.1:5544 et API de test sur :3055 (voir docs/historique/ETAPES.md, « Étape 30 »)
cd web && npm run build                      # site : construction
cd mobile && npm run check                   # application : typage + tests
```

Ces trois contrôles tournent sur GitHub à chaque envoi (Actions → « Tests automatiques »). Rouge = ne pas déployer.

## Debug

- Journaux d'un service : `docker logs --tail 100 dockpanel-git-majlistv-api` (ou `-web`, `-worker`, `-transcriber`, `-translator`, `-dubbing`).
- 502 Bad Gateway : le conteneur redémarre en boucle, lire ses journaux. `Invalid URL` = `DATABASE_URL` mal formée ; `password authentication failed` = mauvais mot de passe ; `ECONNREFUSED` = mauvaise adresse de la base (elle change si le conteneur PostgreSQL est recréé).
- Après un redéploiement, site inaccessible : `grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*` (le port choisi par DockPanel a pu changer), puis `nginx -t && systemctl reload nginx`.
- Disque plein : `docker builder prune -af` et `docker image prune -f`. **Jamais** `docker system prune --volumes` ni `docker volume prune` (ils effaceraient la base et les vidéos).
- Tâches bloquées (conversion, transcription, doublage) : Studio → Activité.

## Documentation

| Fichier | Contenu |
|---|---|
| `docs/historique/ETAPES.md` | Une section par étape livrée (description, déploiement, debug, exemples) |
| `ROADMAP.md` | Ce qui est fait et ce qui reste |
| `docs/PROBLEMES-A-REGLER.md` | Registre des points ouverts et réglés |
| `docs/RECONSTRUIRE-DE-ZERO.md` | Reconstruction complète sur un serveur neuf |
| `docs/ETAPE-F-VERIFICATIONS.md` | Essais réels à faire sur le serveur et les téléphones |
| `docs/AUDIT-2026-11.md` | Audit de novembre 2026 (nettoyage, optimisations, sécurité, parcours) |
| `docs/IDEES-AMELIORATIONS.md` | Idées d'améliorations |

## Étape A — Shorts autonomes importés depuis YouTube (26/11)

**Description.** Studio → Shorts → « Importer depuis YouTube » : on colle l'adresse de la page « Shorts » d'une chaîne (ex. `https://www.youtube.com/@chaine/shorts`) ou d'une liste de lecture ; on coche les shorts, on choisit le mode (copie chez nous, ou lecture depuis YouTube sans copie), les catégories, le public (adultes / Kids + tranches d'âge) et on coche la case des droits (obligatoire, journalisée). Ces shorts n'ont pas de conférence liée.

**Prérequis.** Aucun nouveau réglage ni variable. La copie utilise yt-dlp, ffmpeg et Garage (déjà en place pour le transcripteur).

**Déploiement (DockPanel).** Git Deploy → Redeploy dans l'ordre : `majlistv-api` (migration `004_standalone.sql` au démarrage), `majlistv-web`, `majlistv-transcriber` (file de copie). Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Une copie échouée affiche son motif dans la liste (bouton « Réessayer la copie »). Journal : `docker logs --tail 100 dockpanel-git-majlistv-transcriber | grep short`. Un blocage « confirmez que vous n'êtes pas un robot » de YouTube met la file en pause (voir `docs/PROBLEMES-A-REGLER.md`, point 374). Disque : Garage doit rester sous le plafond de 30 Go.

**Exemple.** Coller `https://www.youtube.com/@LUMI%C3%88REDELACr%C3%A9ation/shorts` → Analyser → tout cocher → « Lire depuis YouTube » → catégorie → case des droits → Importer.

**Tests.** `python3 api/tests/test_shorts_import.py` (API + PG + S3 de test), `python3 transcriber/tests/test_shorts_copy.py`, `node web/tests/test_shorts_import.mjs`.

## Étape B — Import d'une série complète depuis YouTube (26/11)

**Description.** Studio → Séries → « Importer une série depuis YouTube » : on colle l'adresse d'une liste de lecture ou d'une page « série » (ex. `https://www.youtube.com/show/VLPL…`), on coche et ordonne les épisodes, on place les saisons (détectées dans les titres « Saison 2 », « S02E05 »… sinon « la saison N commence à l'épisode X »), on choisit les épisodes à copier chez nous (les autres restent lus depuis YouTube), puis on coche la case des droits (obligatoire, journalisée) et on crée la série.

**Prérequis.** Aucun nouveau réglage. La liste est lue par le transcripteur (limite : réglage `import_max_videos`, 200 par défaut). La copie chez nous demande la fonction « Import de vidéos externes » (Admin → Fonctions) et de la place dans Garage (plafond 30 Go : une vidéo de 2 h pèse plusieurs Go).

**Déploiement (DockPanel).** Git Deploy → Redeploy dans l'ordre : `majlistv-api` (migration `001_import.sql` du module séries au démarrage), `majlistv-web`, `majlistv-transcriber`. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Liste en échec : message affiché + bouton « Relancer » (cookies YouTube si blocage). Copies : état visible sur la fiche de chaque vidéo (Studio → Contenus). Journal : `docker logs --tail 100 dockpanel-git-majlistv-transcriber`.

**Exemple.** Coller `https://www.youtube.com/show/VLPLDoK5CcjJZA6JIO4oRpfJwz1-4DAOKisZ` → Analyser → vérifier les saisons → ne rien copier → case des droits → « Importer la série ». Les épisodes sont créés en brouillon (choix « Publier tout de suite » possible).

**Tests.** `python3 api/tests/test_series_import.py`, `node api/tests/test_series_seasons.mjs`, `python3 transcriber/tests/test_external.py`, `node web/tests/test_series_import.mjs`.

## Étape C — Import de séries depuis d'autres sites (26/11)

**Description.** Même écran que l'étape B (Studio → Séries → « Importer une série »), ouvert à Vimeo (showcases, albums), Dailymotion (playlists) et archive.org (collections, recherches). Onglet « Liste d'adresses (autre site) » : une adresse par ligne (`adresse | titre facultatif`), liens directs ou pages de sites publics ; ces vidéos sont copiées chez nous d'office. Saisons, droits obligatoires, brouillon par défaut : comme à l'étape B.

**Prérequis.** Fonction « Import de vidéos externes » activée (Admin → Fonctions) et de la place dans Garage pour les copies.

**Déploiement (DockPanel).** Git Deploy → Redeploy : `majlistv-api`, puis `majlistv-web` (le transcripteur n'a pas changé depuis l'étape B). Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Liste en échec : message + « Relancer ». Copie d'un autre site en échec : la vidéo passe en « échec » et se relance depuis sa fiche (Studio → Contenus). Adresses ignorées : numéros de lignes affichés.

**Exemple.** Onglet « Liste d'adresses » → coller `https://exemple.org/cours-1.mp4 | Cours 1` (une par ligne) → Préparer la liste → titre de la série → case des droits → Importer.

**Tests.** `python3 api/tests/test_series_import.py`, `node web/tests/test_series_import.mjs`.

## Profils adultes « Qui regarde ? » — étape 1 : API (28/11)

**Description.** Un compte (e-mail, mot de passe, abonnement, facturation, profils enfants) peut contenir plusieurs profils adultes, comme Netflix, sans limite. Un profil adulte est une ligne de `users` rattachée au compte principal (`owner_id`) : historique, favoris, quiz, révision et bilan sont donc propres au profil, sans changer ces tables. Le profil n'a ni e-mail ni mot de passe utilisables ; il hérite de l'abonnement, de la formule et de l'accès offert du compte principal. Les profils n'apparaissent pas parmi les membres (Admin, tableau de bord, statistiques) et ne reçoivent pas d'e-mails (les messages vont au compte principal).

**Routes.** `GET/POST /me/profiles`, `PATCH/DELETE /me/profiles/:id`, `POST /me/profiles/:id/switch` (jeton du profil). `GET /me/profiles` renvoie aussi les profils enfants (`kids`) et `needsPicker` (vrai s'il y a plus d'un profil). `req.user.sub` = profil courant ; `req.user.account` = compte principal (abonnement, facturation, Kids, 2FA, suppression du compte).

**Prérequis.** Migration `140_profiles.sql` (appliquée au démarrage de l'API).

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api`. Rien à changer côté site, appli ou télé à cette étape (aucun écran). Puis sur le VPS :

```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Un profil qui ne se connecte pas : normal (connexion = compte principal, puis bascule). `401` après suppression d'un profil : son jeton est refusé. Une connexion existante n'est pas modifiée : chaque membre actuel garde un profil unique.

**Exemple.** `curl -X POST $API/me/profiles -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"name":"Aïcha","avatar":"owl"}'` puis `POST /me/profiles/<id>/switch`.

**Tests.** `python3 api/tests/test_profiles.py` (écrit, non exécuté faute de base de test).

## Profils adultes « Qui regarde ? » — étape 2 : site (28/11)

**Description.** Page `/profils` : profils adultes et profils enfants côte à côte, ajout / modification / suppression des profils adultes, bascule de profil. S'ouvre toute seule au début d'une session seulement si le compte a plus d'un profil ; lien « Changer de profil » dans le menu du compte.

**Prérequis.** Étape 1 déployée (API avec la migration 140).

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api` (si pas déjà fait) puis `majlistv-web`. Puis sur le VPS :

```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** « Qui regarde ? » ne s'affiche pas : le compte n'a qu'un profil (normal). Boucle de redirection : vider `sessionStorage` (clé `pf_ok`). Un profil supprimé alors qu'il est en cours : retour au profil principal.

**Exemple.** Menu du compte → « Changer de profil » → « Ajouter un profil » → prénom + avatar → Enregistrer → cliquer sur la tuile pour regarder avec ce profil.

**Tests.** `node web/tests/test_profiles_web.mjs`.

## Profils adultes « Qui regarde ? » — étape 3 : appli mobile (28/11)

**Description.** Écran `/profiles` de l'appli : profils adultes et enfants côte à côte, ajout / modification / suppression, bascule de profil. S'ouvre au lancement si le compte a plus d'un profil ; lien « Changer de profil » dans le menu ☰.

**Prérequis.** Étape 1 (API, migration 140) déployée.

**Déploiement.** Rien à faire : l'appli se met à jour toute seule après le push (publication automatique). Fermer puis rouvrir l'appli pour recevoir la mise à jour.

**Debug.** Écran qui ne s'ouvre pas : le compte n'a qu'un profil (normal), ou l'API n'est pas encore à jour (`GET /me/profiles` en erreur). Boucle : fermer complètement l'appli.

**Exemple.** Menu ☰ → « Mon espace » → « Changer de profil » → « Ajouter un profil » → prénom + avatar → Enregistrer → toucher la tuile.

**Tests.** `cd mobile && npx tsc --noEmit && npm test`.

## Profils adultes « Qui regarde ? » — étape 4 : télé (28/11)

**Description.** Écran `tv/profiles` : profils adultes et enfants en grands ronds, choisis à la télécommande. S'ouvre au lancement si le compte a plus d'un profil ; bouton « Changer de profil » dans Compte. Ajouter, renommer ou supprimer un profil se fait sur le téléphone ou le site.

**Prérequis.** Étape 1 (API, migration 140) déployée ; télé connectée au compte par code.

**Déploiement.** Rien à faire : l'appli TV se met à jour toute seule après le push.

**Debug.** L'écran ne s'ouvre pas : le compte n'a qu'un profil (normal). Focus perdu : revenir au bouton « Retour à la télé ». Enfant sans code parental : écran Kids → créer le code sur le téléphone.

**Exemple.** Télé → Compte → « Changer de profil » → choisir avec les flèches → OK.

**Tests.** `cd mobile && npx tsc --noEmit && npm test`.

## Règles de code à connaître

- Textes du site : `web/lib/i18n.js` (un texte par ligne, trois langues). Un composant « use client » ne l'importe jamais : `web/lib/locales.js` pour la liste des langues, `useApp().t` pour les textes.
- Styles : `web/app/globals.css` pour tout ce qu'une page publique utilise ; `web/app/back.css` pour le Studio et l'administration seulement.
- Fichiers tenus en double entre l'API et le site (`navcfg.js`, `menus.js` / `menusCfg.js`, blocs, thème) : modifier les deux, un test vérifie leur égalité.

## Profils adultes « Qui regarde ? » — étape 5 : finitions (28/11)

**Description.** Retour au profil adulte précédent en quittant l'espace Kids (le jeton enfant mémorise le profil d'origine ; sinon retour au titulaire). Profils Kids rattachés au compte dans Ramadan et histoires du soir. Aucun e-mail n'est jamais mis en file vers l'adresse interne d'un profil (`@profils.invalid`). Les rapports Kids partent au titulaire.

**Prérequis.** Étapes 1 à 4 déployées. Aucune migration.

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api`, puis `majlistv-web`. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Sortie de Kids qui revient au titulaire : le jeton enfant date d'avant la mise à jour (ré-entrer dans Kids). Tests : `python3 api/tests/test_profiles.py` (base de test + API sur 3055).

**Exemple.** Profil « Aïcha » → entrer dans Kids → code parental → retour sur « Aïcha ».

## Profils adultes « Qui regarde ? » — étape 6 : notifications par profil (28/11)

**Description.** Chaque profil règle ses propres notifications (rappels adhkar, Ramadan, Coran, planning, intervenants suivis). Les e-mails (lettre de la semaine, rappels par e-mail, bilan) restent réservés au titulaire. Le téléphone ou le navigateur notifie le profil actif ; au changement de profil, l'appareil passe au nouveau profil.

**Prérequis.** Étapes 1 à 5 déployées ; clé Firebase / Web Push déjà configurées (Admin → Paramètres → Notifications). Aucune migration.

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api`, puis `majlistv-web`. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Un profil ne reçoit rien : vérifier son interrupteur « Notifications » (Compte), l'autorisation du téléphone / navigateur, et que c'est bien lui le profil actif sur l'appareil. Tests : `python3 api/tests/test_profiles.py`.

**Exemple.** Aïcha active les rappels adhkar sur son profil, sur le téléphone familial : quand le profil d'Epok est actif, c'est Epok qui est notifié ; quand Aïcha est active, c'est elle. Les rappels de prière (sur le téléphone) restent communs à l'appareil.

## Mejliss Kids : verrou de validation des contenus (30/11)

**Description.** Un contenu Kids nouveau ou modifié reste **invisible des enfants** tant qu'un **administrateur** ne l'a pas validé dans Admin → Kids & familles → **Validation des contenus** (`/admin?tab=kids&view=validation`). Se valident séparément : la vidéo, son quiz, chaque langue de sous-titres, l'histoire du soir, le short, la série. Les contenus **déjà en ligne** à l'installation restent visibles, classés « Déjà en ligne, à relire ».

- Le verrou est dans la base (table `kid_reviews`, fonction `kid_ok`, déclencheurs) : il s'applique quel que soit le chemin de modification (Studio, import, IA, traduction). Sans ligne de validation, le contenu est caché.
- Ce qui relance la validation : titre, description, intervenant, fichier ou source de la vidéo, image envoyée, ajout d'une tranche d'âge ; question de quiz approuvée ajoutée, modifiée ou retirée ; texte d'un sous-titre ; chapitre, couverture ou texte d'une histoire ; contenu d'un short ; texte, image ou nom de saison d'une série. Retirer une tranche d'âge, changer la formule ou recaler les temps des sous-titres ne relance rien.
- La validation porte sur ce qui est affiché : si le contenu change entre l'affichage et le clic, elle est refusée (409) et l'écran se recharge.
- Validations et masquages sont inscrits au journal d'audit ; la base garde qui a validé et quand.

**Limites connues.** Celles relevées à cette étape ont été traitées : voir « Mejliss Kids : verrou, limites relevées (30/11) », avec ce qui reste ouvert.

**Prérequis.** Aucun réglage ni variable. Migrations appliquées au démarrage de l'API : `141_kid_review.sql`, `audyn/009`, `series/004`, `shorts/005`.

**Installation et déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api` (migrations), puis `majlistv-web`. Les autres services ne changent pas. Déployer les deux à la suite : entre les deux, les nouveaux contenus sont cachés et l'écran de validation n'existe pas encore. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Debug.** Une vidéo n'apparaît pas chez l'enfant : chercher son titre dans « À valider » (puis vérifier publication, tranches d'âge, choix du parent). Pas de quiz ou de sous-titres : ils se valident à part. En base :
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select kind, status, reason, count(*) from kid_reviews group by 1,2,3 order by 1,2"'
```
Tests : `python3 api/tests/test_kids_review.py` (les autres tests Kids utilisent `tests/kids_approve.py` pour valider leurs contenus d'essai).

**Exemple.** Un organisateur corrige le titre d'une vidéo Kids en ligne : elle disparaît de l'espace enfant et apparaît dans « À valider » avec la mention « Modifié ». L'administrateur la regarde, clique « Valider pour les enfants » : elle réapparaît.


## Mejliss Kids : verrou, limites relevées (30/11)

**Description.** Suite du verrou de validation : les six limites notées à l'étape 2.

| Limite | État | Ce qui a été fait |
| --- | --- | --- |
| Sous-titres non validés lisibles par une adresse fabriquée | Réglée pour la session enfant | L'enfant reçoit un jeton de lecture à part (`k…`). Il n'ouvre que la vidéo validée et les langues validées, contrôlées à chaque demande (sous-titres et transcription). Résumé, doublage et corrections le refusent. Plus d'aperçu pour un enfant sur une vidéo verrouillée. |
| Sous-titres des plateformes | En partie | Site, YouTube : barre de YouTube retirée (donc son bouton sous-titres), barre Mejliss (lecture, avancement, plein écran) et module de sous-titres déchargé à répétition. Vimeo : toute piste activée est coupée. Applications (téléphone et télé) : même coupure. |
| Vidéo changée sur sa plateforme | Non réglée | L'écran de validation le signale pour chaque vidéo externe. « Copier cette vidéo chez nous » fige le fichier. |
| Textes non verrouillés | Réglée pour les univers, thèmes et collections | Deux nouveaux types à valider. Tuile ou rangée cachée tant qu'elle n'est pas validée ; les vidéos validées restent visibles. Une collection tenue par une série suit la validation de la série. |
| Actions écrites par les parents | Volontairement inchangées | C'est le message d'un parent à son propre enfant : une validation par l'administrateur le bloquerait. |
| Saisons supprimées ou réordonnées | Réglée | La série repasse « à valider » (aussi quand les saisons sont affichées ou retirées). Une saison sans titre supprimée ne change rien. |
| Vidéo recachée par un automatisme | Réglée pour la description | Une description n'est plus complétée automatiquement sur une vidéo déjà visible des enfants. |
| Vidéo recachée par « Copier chez nous » | Comportement conservé | Le fichier n'est plus le même : la revalidation reste demandée. Avertissement avant la copie, motif « Copié chez nous » ensuite. |
| Organisateur non prévenu ; écran en français seul | Réglée | Message dans le Studio (tableau de bord, contenus, séries, collections, fiche) avec la liste des contenus en attente. Écran de validation et message en français, anglais et arabe. |

**Limites qui restent.** Plusieurs sont traitées à l'étape 3 (Dailymotion, réglage « vidéos copiées chez nous », voile du lecteur, contrôle quotidien, arrêt après « Masquer ») : voir « Mejliss Kids, étape 3 ».
- Les coupures de sous-titres YouTube reposent sur une méthode que YouTube ne documente pas (`unloadModule`). Elles n'ont pas été essayées avec le vrai lecteur : à vérifier sur appareil.
- Dailymotion : ses sous-titres ne sont pas coupés.
- Sur le site, la barre d'origine de Vimeo reste ; seule la piste est coupée.
- Une vidéo gratuite reste publique sur le site adulte, sous-titres compris, pour un visiteur sans compte. Le verrou protège l'espace enfant.
- Après « Masquer », une lecture déjà ouverte d'une vidéo hébergée peut continuer : ses liens de fichiers déjà délivrés restent valables jusqu'à leur expiration.
- iPhone : pas de bouton plein écran dans la barre Mejliss si le navigateur ne le permet pas.
- Le reste de l'écran « Kids & familles » (vue d'ensemble) reste en français.

**Prérequis.** Aucun réglage ni variable. Migrations appliquées au démarrage de l'API : `142_kid_review_complement.sql` et `series/005_kid_review_seasons.sql`. Les univers actifs et les collections Kids publiées restent visibles, « à relire ».

**Installation et déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migrations), `majlistv-web`, `majlistv-transcriber`. Worker, translator, dubbing, search et storage ne changent pas. Si l'étape 2 n'est pas encore déployée, ces mêmes redéploiements l'installent aussi. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Applications.** La coupure des sous-titres sur téléphone et télé demande une nouvelle version de l'application : GitHub → Actions → « Application Android (APK) » (lancée à chaque push qui touche `mobile/`). Le workflow publie ensuite la nouvelle version ; sur le téléphone, l'accepter quand elle est proposée (ou Compte → Rechercher une mise à jour). La mise à jour depuis l'application n'est pas encore validée sur un vrai téléphone (registre #85). Détail : `mobile/README.md`, « Mises à jour de l'application ». Les anciennes versions continuent de fonctionner, sans cette coupure.

**Debug.**
- Tuile ou rangée disparue chez l'enfant : Admin → Kids & familles → Validation, type « Univers ou thème » ou « Collection ».
- Sous-titres absents chez l'enfant : valider la langue (type « Sous-titres »).
- Contrôle en base :
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select kind, status, reason, count(*) from kid_reviews group by 1,2,3 order by 1,2"'
```
- Tests : `python3 api/tests/test_kids_review.py` et `npm run check --prefix mobile`.

**Exemples.**
- L'administrateur renomme un univers : sa tuile disparaît de l'espace enfant, les vidéos restent. Il le valide dans « À valider » : la tuile revient.
- Un organisateur ouvre sa vidéo dans le Studio : « Mejliss Kids : ce contenu attend une validation ».

## Mejliss Kids, étape 3 : histoires, quiz FR / EN / AR, rapport et vidéos externes (30/11)

**Description.**
- **Histoires du soir** : la reprise de l'enfant est gardée sur le serveur (table `kid_story_resume`), en plus de l'appareil. Il reprend son histoire sur le site, le téléphone ou la télé ; la position la plus récente gagne. Envoi au plus toutes les 15 s pendant l'écoute, tout de suite à la pause et à l'arrêt.
- **Quiz des enfants en français, anglais et arabe** : l'enfant reçoit le quiz dans sa langue si elle est validée, sinon dans une autre langue validée (avec la phrase « Ce quiz n'existe pas encore dans ta langue : il est en … »). Les traductions sont rangées à part (`quiz_translations`) : le quiz adulte, les révisions et les cartes mémoire ne changent pas.
  - Studio → vidéo → Quiz → « Quiz des enfants : autres langues » : bouton « Traduire en anglais / arabe / français » (l'IA du service translator traduit les questions **validées**), puis relecture de chaque traduction (Valider, Corriger, Rejeter, Supprimer). Les réponses gardent l'ordre de l'original : la bonne réponse ne bouge pas.
  - Validation Kids : le quiz se valide **par langue** (une ligne « Quiz · anglais », « Quiz · français »…). Une question d'origine modifiée remet toutes les langues « à valider » et ses traductions « à relire » ; une traduction modifiée ne touche que sa langue.
- **Rapport du parent** (site et application) : tuile « Histoires du soir » avec les minutes d'écoute (elles n'étaient que dans l'e-mail).
- **Vidéos externes et enfants** :
  - Dailymotion n'est **jamais** montré aux enfants (ses sous-titres ne peuvent pas être coupés) ; « Copier cette vidéo chez nous » le rend possible.
  - Réglage **Admin → Paramètres → Espace enfants → « Kids : vidéos copiées chez nous uniquement »** (désactivé au départ) : activé, YouTube, Vimeo, archive.org et les shorts YouTube disparaissent de l'espace enfant tant qu'ils ne sont pas copiés chez nous. C'est la seule protection sûre à 100 %.
  - Lecteur enfant du site (YouTube et Vimeo) : avant la lecture, le haut et le bas de la vidéo sont couverts (titre, chaîne, logo, « Regarder sur YouTube ») ; seul le centre lance la vidéo. Ensuite, le voile couvre tout. Vimeo reçoit aussi notre barre de commandes.
  - Application (téléphone et télé) : voile sur tout le lecteur (un toucher = lecture / pause) et navigation limitée aux adresses du lecteur : une page YouTube (`/watch`, chaîne) ou Vimeo ne peut plus s'ouvrir.
  - Contrôle quotidien sur la plateforme (transcripteur, `kid_watch.py`) : la durée de chaque vidéo externe visible des enfants est relue une fois par jour ; si elle change de plus de 2 s, la vidéo redevient « à valider » (motif « Changée sur sa plateforme ») et disparaît de l'espace enfant.
  - Vidéo masquée pendant la lecture : la sauvegarde de progression suivante (toutes les 10 s) répond `kid_locked` ; le site, le téléphone et la télé arrêtent la vidéo et affichent « vidéo indisponible ».

**Limites.**
- Les coupures et le voile n'ont pas été essayés avec les vrais lecteurs YouTube et Vimeo (inaccessibles depuis mon environnement) ni sur un vrai téléphone ou une vraie télé : essais avec un faux lecteur seulement.
- Sur le site, avant la première lecture, le centre de la vidéo reste touchable (geste demandé par les téléphones) : si YouTube y place un lien, il reste accessible.
- Vimeo : `controls=0` n'est respecté que pour les comptes payants du propriétaire de la vidéo ; sinon la barre de Vimeo reste visible mais couverte par le voile après la première lecture.
- Contrôle quotidien : une vidéo remplacée par une autre de même durée (à 2 s près) n'est pas repérée ; une plateforme qui bloque le serveur ou ne donne pas la durée n'est pas contrôlée (rien n'est caché, nouvel essai le lendemain). Après une validation, la durée de référence est notée au contrôle suivant.
- Après « Masquer », la lecture s'arrête au plus 10 s après (à la sauvegarde suivante), et seulement si la vidéo joue depuis au moins 5 s.
- La traduction des questions n'a pas été essayée avec la vraie IA (Claude ou DeepSeek) : essais avec une IA factice. Les traductions sont toujours relues par une personne.
- Le quiz adulte reste dans sa langue d'origine (non demandé).
- L'application ne voit les changements qu'après sa mise à jour (voir ci-dessous).

**Prérequis.** Aucune variable. Migrations au démarrage de l'API : `143_kids_step3.sql` et `audyn/010_kid_story_resume.sql`. Les validations de quiz déjà faites sont reprises pour chaque langue de leurs questions. Une IA réglée pour les résumés (Admin → Paramètres → Résumés et chapitres) est nécessaire pour traduire.

**Déploiement (DockPanel).** Git Deploy → Redeploy, dans cet ordre : `majlistv-api` (migrations), `majlistv-web`, `majlistv-translator` (traduction des questions), `majlistv-transcriber` (contrôle quotidien). Worker, dubbing, search et storage ne changent pas. Puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (fichiers `mobile/`) et publie la mise à jour.

**Debug.**
- Quiz resté en français pour un enfant anglophone : Studio → Quiz → « autres langues » (traductions validées ?), puis Admin → Kids & familles → Validation, type « Quiz », langue anglais.
- Traduction en échec : message affiché dans le Studio ; journal du traducteur :
```
docker logs --tail 100 dockpanel-git-majlistv-translator 2>&1 | grep quiz-tr
```
- Contrôle quotidien des vidéos externes :
```
docker logs --tail 200 dockpanel-git-majlistv-transcriber 2>&1 | grep "\[kids "
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select id, source, ext_duration_s, ext_checked_at from talks where cardinality(kids_bands) > 0 and source <> '"'"'upload'"'"' order by ext_checked_at desc nulls last limit 20"'
```
- Reprise des histoires :
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select profile_id, item_id, pos, at from kid_story_resume order by at desc limit 20"'
```
- Tests : `python3 api/tests/test_kids_step3.py`, `node web/tests/kids_step3.mjs`, `npm run check --prefix mobile`.

**Exemples.**
- Lina (profil en anglais) ouvre le quiz d'une vidéo dont seul le français est validé : elle le reçoit en français avec la phrase « This quiz isn't in your language yet: it's in French. ». Après traduction, relecture et validation de l'anglais, elle le reçoit en anglais.
- Yacine écoute une histoire sur la tablette, s'arrête au chapitre 2 ; le soir, sur la télé, « Reprendre » repart au chapitre 2.
- Une vidéo Vimeo est raccourcie par son auteur : le lendemain, elle disparaît de l'espace enfant et apparaît dans « À valider » avec le motif « Changée sur sa plateforme ».

## Mejliss Kids, étapes 5 et 6 : le Jardin de la foi (site, téléphone, télé) (30/11)

**Description.**
- **La plante de l'enfant** (« le Jardin de la foi », page d'accueil de l'espace Kids) pousse avec ce qu'il fait vraiment. Six étapes : Graine, Jeune plant, Arbuste, Jeune arbre en bourgeons, Arbre, Arbre en fleurs. L'enfant ne voit **jamais de chiffre** : seulement « Étape 3 sur 6 » et un message.
- **Points par nouvelle activité terminée** (les révisions ne comptent pas, le passé non plus) : vidéo regardée jusqu'au bout 2 ; quiz d'une vidéo terminé 2 (quel que soit le score) ; histoire du soir écoutée en entier 2 ; petite action validée par le parent 3 ; case du circuit du Ramadan validée par le parent 1. **Plafond : 10 points par jour** (le surplus est perdu).
- **Étapes (total de points)** : 1 = 0, 2 = 10, 3 = 30, 4 = 60, 5 = 100, 6 = 150. Après la 6, la plante reste en fleurs, les points continuent d'être comptés.
- **La plante peut reculer, doucement** (« comme la foi monte et descend ») : seulement par inactivité. Au bout de 3 jours sans activité, −2 points par jour ; jamais plus d'une étape perdue par semaine ; jamais sous la graine. Elle remonte dès que l'enfant revient. Message « Ta plante a soif ». Toutes les tranches d'âge (3 à 15 ans). Style des images : enfantin pour 3 à 8 ans, réaliste pour 9 à 15 ans.
- **Quatre onglets** : Mon jardin · Activités (ce qui fait pousser la plante ; Grand Voyage, défi du mois, jeux en famille et Grande Aventure marqués « Bientôt ») · Histoires (renvoie aux histoires du soir) · Famille (le jardin de la fratrie : une plante par enfant du compte, 12 par vue puis des pages ; aucun classement).
- **Parent** : dans le rapport de chaque enfant, tuile « Étape de la plante » (pas de chiffre de points).
- **Où** : site (`/kids`, onglet par défaut), application téléphone (`/kids/garden`), télé (`/tv/kids/garden`, à la télécommande ; « Retour » ne quitte pas l'espace). Les langues FR / EN / AR (arabe en RTL, positions des plantes en miroir).
- **Serveur** : migration `144_kid_garden.sql` (tables `kid_garden`, `kid_garden_events`, fonctions de calcul et déclencheurs), routes `GET /kids/garden` (enfant) et `GET /me/kids/garden` (parent), `POST /kids/stories/:id/finished` (histoire écoutée jusqu'au bout). Effacement RGPD du profil : les deux tables sont vidées.

**Limites.**
- Les images « plante assoiffée » n'existent pas encore (demandées à ChatGPT) : en attendant, l'image du stade est utilisée, assombrie.
- Le jardin n'a pas été essayé sur un vrai téléphone ni une vraie télé (captures du site à 390 et 1440 px en FR et AR seulement ; l'écran télé est vérifié par les tests de code, pas à la télécommande).
- Le jardin ne compte pas ce qui a été fait avant son lancement (décision d'Epok). Les activités « Bientôt » (Grand Voyage, défi, jeux, Grande Aventure) ne donnent pas encore de points.
- Une histoire n'est « finie » que si l'enfant est à la fin du dernier chapitre (à 2 minutes près) ; l'écouter en avançant d'un coup est refusé (`not_finished`).
- L'application ne voit les changements qu'après sa mise à jour.

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `144_kid_garden.sql`. Les images sont dans `web/public/kids/jardin/{enfantin,realiste}/` (livrées avec le site).

**Déploiement (DockPanel).** Git Deploy → Redeploy, dans cet ordre : `majlistv-api` (migration), puis `majlistv-web`. Aucun autre service. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (fichiers `mobile/`).
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Debug.**
- Points d'un enfant et dernières activités comptées :
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select profile_id, points, day_points, last_active, week_floor from kid_garden order by last_active desc limit 20"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select profile_id, key, points, at from kid_garden_events order by at desc limit 30"'
```
- La plante ne pousse pas : la vidéo doit être regardée jusqu'au bout, le quiz terminé, l'histoire écoutée en entier ; au-delà de 10 points ce jour-là, le surplus est perdu.
- Image manquante : vérifier `https://majlisstv.le-publicitaire.fr/kids/jardin/enfantin/plante-a-stade-1.webp` (200 attendu).

**Exemples.** Un enfant de 7 ans regarde une vidéo (+2), fait son quiz (+2) et écoute l'histoire du soir (+2) : 6 points. Le parent valide sa petite action : +3 (9). Il passe à l'étape 2 à 10 points. S'il s'arrête 6 jours, il perd 2 points par jour dès le 4ᵉ jour, sans jamais redescendre de plus d'une étape dans la semaine.

**Tests.** `python3 api/tests/test_kids_garden.py` (API) ; `cd mobile && npm run check` (mise en page, messages, routes TV).

## Mejliss Kids, étape 7 : quiz thématiques (site, téléphone, télé) (01/12)

**Description.**
- **Des quiz qui ne dépendent d'aucune vidéo** (« Les gestes gentils », « Les récits du Coran »…), un par thème et par tranche d'âge (3-5, 6-8, 9-12, 13-15). L'enfant ne voit que les quiz de **sa** tranche, dans **sa** langue quand elle est validée (sinon une autre langue validée, avec la phrase « Ce quiz n'existe pas encore dans ta langue »).
- **Contenu importé depuis les fichiers JSON de ChatGPT** (format « lot », ex. `quiz-lot0.json`) : Administration → Kids & familles → Validation → bouton « Importer des quiz (fichier JSON) ». Un fichier peut contenir un quiz ou un lot (`elements`). Un quiz = une seule tranche d'âge. Chaque quiz et chaque question gardent leur identifiant (`mk-quiz-…`, `mk-q-…`) : ré-importer le même fichier ne change rien ; un fichier modifié met à jour le quiz **et le remet « à valider »**. Les textes `en` et `ar` se remplissent plus tard dans le même fichier (même identifiants) : une langue n'est proposée que si le titre et **toutes** les questions y sont complets.
- **Verrou de validation** (étape 2) : aucun quiz n'est visible tant que l'administrateur ne l'a pas validé, **langue par langue** (type « Quiz thématique »). L'écran de validation montre tout : consigne, accompagnement de l'adulte, nature du contenu, source du quiz, chaque question avec sa bonne réponse (✓), son explication et sa source. Toute modification remet les trois langues à valider ; « Masquer » retire une langue.
- **Jeu** : une question à la fois, grands boutons, aucun chronomètre ; les choix sont **mélangés** à chaque partie ; la bonne réponse n'est révélée **par le serveur qu'après la réponse** (avec l'explication) ; la note est recalculée côté serveur ; 1 à 3 étoiles, jamais « raté ». Le temps d'écran du jour s'applique.
- **Jardin** : un quiz thématique terminé = **2 points, une seule fois par quiz** (quelle que soit la note ; refaire ne rapporte rien ; plafond de 10 points par jour). Le parent le voit dans « ce qui a fait grandir la plante cette semaine » (clé `tquiz`).
- **Où** : site `/kids/quiz` (Jardin → Activités → « Les quiz du jardin »), téléphone `/kids/quiz`, télé `/tv/kids/quiz` (bouton « Les quiz du jardin » du Jardin). FR / EN / AR, arabe en RTL.
- **Serveur** : migration `145_kid_theme_quiz.sql` (tables `kid_tquizzes`, `kid_tquestions`, `kid_tq_attempts`, verrou `kid_reviews` kind `tquiz`, déclencheur du Jardin). Routes : `POST /admin/kids/tquizzes/import`, `GET /admin/kids/tquizzes` (administrateur) ; `GET /kids/quizzes`, `GET /kids/quizzes/:id`, `POST /kids/quizzes/:id/answer`, `POST /kids/quizzes/:id/finish` (enfant). Effacement du profil : les essais sont supprimés.

**Limites.**
- **Aucune image de réponse** : les quiz 3-5 ans de ChatGPT prévoient une image par choix (« illustrations_reponses_disponibles : false ») ; elles n'existent pas encore (demandées à ChatGPT, lot 1). En attendant, les réponses sont du texte : un adulte doit lire pour les 3-5 ans (message « Accompagnement » affiché).
- Les images de couverture de chaque quiz ne sont pas encore montrées (aucune n'est validée) ; la liste utilise un simple tableau de cartes.
- **Le fond religieux n'est pas validé par Claude** : c'est le rôle d'Epok (références coraniques « à contrôler », édition du Coran et traduction, droits). Les 4 quiz d'essai du lot 0 sont importables mais invisibles tant qu'ils ne sont pas validés.
- Les 30 questions du prototype (`inventaire-30-quiz-prototype-a-verifier.json`) sont un inventaire à documenter, pas un format importable : ChatGPT doit les livrer au format « quiz » (lot 1).
- Pas de traduction automatique de ces quiz (les traductions sont fournies par ChatGPT, puis relues).
- Essais faits avec le vrai fichier du lot 0 et des captures du site (390 et 1440 px, FR et AR) ; téléphone et télé : tests de code seulement, pas d'appareil réel.

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `145_kid_theme_quiz.sql`.

**Déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migration), puis `majlistv-web`. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (`mobile/`). Ensuite sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Utilisation (administrateur).**
1. Administration → Kids & familles → Validation → « Importer des quiz (fichier JSON) » → choisir le fichier de ChatGPT.
2. Filtre « Quiz thématique » : ouvrir chaque ligne, relire (réponses, explications, sources religieuses), puis « Valider ». Un quiz par langue.
3. Le quiz apparaît chez les enfants de la tranche d'âge (Jardin → Activités → « Les quiz du jardin »).

**Debug.**
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select key, band, kid_tq_langs(id) as langues from kid_tquizzes order by band, position"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select item_id, lang, status, reason from kid_reviews where kind = '"'"'tquiz'"'"' order by changed_at desc"'
```
- Quiz invisible pour un enfant : tranche d'âge différente, langue non validée ou quiz « à valider » (ligne absente ou `pending`) ; langue incomplète (`kid_tq_langs` ne la liste pas).
- Import refusé (`bad_file`) : le message nomme le champ en cause (une seule tranche d'âge, 2 à 4 choix, identifiant en minuscules…).

**Tests.** `python3 api/tests/test_kids_tquiz.py` ; `cd mobile && npm run check`.

## Mejliss Kids, étape 8 : défis du mois (site, téléphone, télé) (01/12)

**Description.**
- **Un défi par tranche d'âge**, à relever en famille (« Le merci sincère », « Observer la plante »…). L'enfant voit la consigne, les étapes et un mot pour l'adulte, puis touche **« J'ai relevé le défi »**.
- **Le parent valide** : le geste crée une petite action « à valider » dans l'espace parent (étape 3). Quand le parent la valide, la plante reçoit **3 points** (règle existante des petites actions, plafond 10 points par jour). L'enfant ne voit jamais de chiffre : « En attente de tes parents », puis « Défi relevé, bravo ! ».
- **Un défi ne se relève qu'une fois par période** : une fois par mois si le défi a un champ `mois`, une seule fois sinon. Un défi sans `mois` (cas du lot 0) est proposé **tous les mois**.
- **Contenu** : fichier JSON de ChatGPT (`defis-lot0.json`), import par Administration → Kids & familles → Validation → « Importer des quiz (fichier JSON) » (le site choisit la route selon la rubrique `defis_du_mois`). Ré-importer un fichier inchangé ne retire pas la validation ; toute modification redemande la validation, langue par langue (type « Défi du mois »).
- **Langue** : une langue n'est proposée que si elle est complète ; sinon l'enfant reçoit le français, puis l'anglais, puis l'arabe, avec une mention.
- **Où** : site `/kids/defis`, téléphone `/kids/challenges`, télé `/tv/kids/challenges` (bouton « Défis du mois » du Jardin). FR / EN / AR (RTL).
- **Serveur** : migration `146_kid_challenges.sql` (table `kid_challenges`, colonnes `challenge_id` et `challenge_period` dans `kid_actions`, index d'unicité, verrou kind `challenge`). Routes : `POST /admin/kids/challenges/import`, `GET /kids/challenges`, `POST /kids/challenges/:id/claim`.

**Limites.**
- Aucun contenu par mois n'existe encore : le lot 0 n'a pas de champ `mois` (à demander à ChatGPT, lot 1).
- **Le fond religieux n'est pas validé par Claude** : c'est le rôle d'Epok. Les 4 défis d'essai restent invisibles tant qu'ils ne sont pas validés.
- Je me suis permis un choix à confirmer : « relever » un défi passe par la validation du parent (3 points), pas par un gain automatique.
- Pas de traduction automatique. Téléphone et télé : tests de code seulement, pas d'appareil réel.
- Essais faits avec le vrai fichier du lot 0 (API + captures du site à 390 et 1440 px, FR et AR).

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `146_kid_challenges.sql`.

**Déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migration), puis `majlistv-web`. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (`mobile/`).
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Utilisation (administrateur).**
1. Administration → Kids & familles → Validation → importer `defis-lot0.json`.
2. Filtre « Défi du mois » : relire chaque défi, puis « Valider » (une langue à la fois).
3. L'enfant le voit dans Jardin → Activités → « Défis du mois » ; le parent valide l'action dans son espace.

**Debug.**
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select key, band, kid_ch_langs(id) as langues from kid_challenges order by band"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select item_id, lang, status, reason from kid_reviews where kind = '"'"'challenge'"'"' order by changed_at desc"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select title, status, challenge_id from kid_actions where challenge_id is not null order by created_at desc limit 20"'
```
- Défi invisible : mauvaise tranche d'âge, `mois` différent du mois courant, langue non validée ou incomplète.
- « Déjà relevé » : l'unicité `(profil, défi, période)` a joué ; la ligne existe dans `kid_actions`.

**Tests.** `python3 api/tests/test_kids_challenges.py` ; `cd mobile && npm run check`.

## Mejliss Kids, étape 9 : jeux en famille (site, téléphone, télé) (01/12)

**Description.**
- **Des jeux à jouer en famille, sans écran de score** : mime, vrai ou faux, mot mystère, histoire en désordre. Chaque jeu a un titre, le nombre de joueurs, la durée, le matériel et les règles, puis un **paquet de cartes**.
- **Cartes** : « Tirer une carte » → le recto s'affiche (action, affirmation, indices…) ; **« Voir la réponse »** montre le verso (réponse, explication). Pour l'histoire en désordre, les scènes d'une même histoire forment **une seule carte** : le recto les montre mélangées (A, B, C…, ordre stable), le verso donne le bon ordre.
- **« On a joué ! »** (dernière carte) : **2 points une seule fois par jeu** (plafond 10 points par jour). Pas de classement, pas de chiffre pour l'enfant.
- **Contenu** : fichier JSON de ChatGPT (`jeux-famille-lot0.json`), import par la même fenêtre de validation (rubrique `jeux_en_famille`). Verrou de validation langue par langue (type « Jeu en famille »), comme les quiz ; une langue n'est proposée que si toutes les cartes sont complètes.
- **Où** : site `/kids/jeux`, téléphone `/kids/games`, télé `/tv/kids/games`. FR / EN / AR (RTL).
- **Serveur** : migration `147_kid_games.sql` (tables `kid_games`, `kid_game_cards`, `kid_game_plays`, verrou kind `game`, déclencheur du Jardin). Routes : `POST /admin/kids/games/import`, `GET /kids/games`, `GET /kids/games/:id`, `POST /kids/games/:id/played`.

**Limites.**
- Le lot 0 contient 4 jeux d'essai (un par tranche d'âge) ; la bonne réponse des cartes est **dans la réponse de l'API** (le jeu se joue à plusieurs, sans correction serveur) : c'est voulu, la réponse n'est cachée qu'à l'écran.
- Le message « contenu dans une autre langue » du jeu reprend le texte des quiz (« ce quiz »). À affiner si besoin.
- **Fond religieux non validé par Claude** (rôle d'Epok). Jeux invisibles tant qu'ils ne sont pas validés.
- Téléphone et télé : tests de code seulement (paquet de cartes, écrans branchés), pas d'appareil réel. Site essayé en captures (390 et 1440 px, FR et AR, sans débordement ni erreur JS).

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `147_kid_games.sql`.

**Déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migration), puis `majlistv-web`. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (`mobile/`).
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Utilisation (administrateur).**
1. Administration → Kids & familles → Validation → importer `jeux-famille-lot0.json`.
2. Filtre « Jeu en famille » : relire règles et cartes, puis « Valider ».
3. L'enfant le trouve dans Jardin → Activités → « Jeux en famille ».

**Debug.**
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select key, band, kid_game_langs(id) as langues from kid_games order by band"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select item_id, lang, status, reason from kid_reviews where kind = '"'"'game'"'"' order by changed_at desc"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select game_id, count(*) from kid_game_cards group by game_id"'
```
- Jeu invisible : tranche d'âge, langue non validée, ou une carte sans texte dans cette langue (`kid_game_langs` ne la liste pas).

**Tests.** `python3 api/tests/test_kids_games.py` ; `cd mobile && npm run check`.

## Mejliss Kids, étape 10 : Le Grand Voyage, lecture (site, téléphone, télé) (01/12)

**Description.**
- **Une histoire du Coran, étape par étape, avec Jeddi** : Youssouf d'abord, puis Adam (les autres ensuite, par ordre alphabétique). Chaque étape = ouverture de Jeddi → récit en mots simples + lecture adaptée à **l'âge de l'enfant** → « à faire ensemble » (observations, activité, questions à discuter) → quelques questions à choix → clôture de Jeddi → **« J'ai fini cette étape »**.
- **Trois natures de texte, toujours séparées à l'écran** : ce que Jeddi raconte est balisé « imaginé » (bordure en pointillés) ; le récit est balisé « en mots simples, ce n'est pas une traduction » ; le **texte coranique** n'apparaît (page « Dans le Coran : sourate 12, verset 4 ») **que s'il a été livré** (texte arabe et traduction) puis validé. Aucun verset n'est inventé : tant que ChatGPT n'a pas livré les citations exactes, aucune page « citations » n'existe.
- **Les bonnes réponses restent sur le serveur** : l'enfant choisit, le serveur répond « juste » ou « presque » avec l'explication, puis recalcule la note à la fin.
- **Jardin** : arriver au bout d'une étape = **3 points, une seule fois par étape** (plafond 10 points par jour). L'enfant ne voit jamais de chiffre : « Bravo, tu es arrivé ! » et la coche « Arrivé » dans la liste.
- **Contenu** : le fichier JSON de ChatGPT (`grand-voyage-youssouf-etape-01.json`), **une étape par fichier** (ou plusieurs dans `elements`). L'histoire et le numéro viennent de l'identifiant (`mk-voyage-yusuf-etape-01`). Import par Administration → Kids & familles → Validation → « Importer des quiz (fichier JSON) » (le site choisit la route avec `rubrique: grand_voyage`). La faute `adaptions_par_age` du lot 0 est acceptée (rangée sous `adaptations_par_age`).
- **Verrou de validation** (type « Étape du Grand Voyage ») langue par langue : l'écran de relecture montre TOUT (ouverture, récit, la lecture de chaque tranche d'âge, observations, questions avec bonne réponse en vert, clôture, contexte géographique, citations, sources). Une langue n'est proposée que si elle est complète (titre, ouverture, récit, clôture, questions et une lecture pour chaque tranche d'âge de l'étape).
- **Où** : site `/kids/voyage`, téléphone `/kids/voyage`, télé `/tv/kids/voyage` (Jardin → Activités → « Le Grand Voyage »). FR / EN / AR (RTL).
- **Serveur** : migration `148_kid_voyage.sql` (tables `kid_voyage_steps`, `kid_voyage_arrivals`, verrou kind `voyage`, déclencheur du Jardin). Routes : `POST /admin/kids/voyage/import`, `GET /kids/voyage`, `GET /kids/voyage/:id`, `POST /kids/voyage/:id/answer`, `POST /kids/voyage/:id/arrive`.

**Limites.**
- **Le fond religieux n'est pas validé par Claude** : c'est le rôle d'Epok (références, édition du Coran, droits de la traduction Hamidullah, frontière texte / pédagogie / fiction). L'étape 1 de Youssouf reste invisible tant qu'elle n'est pas validée.
- **Seule l'étape 1 de Youssouf existe** (français uniquement, quatre tranches d'âge). Adam : aucun parcours (le lot 0 ne contient qu'un synopsis). Les étapes suivantes et les versions EN / AR sont à demander à ChatGPT.
- **Citations coraniques non livrées** (`texte_arabe` et `traduction_fr_exacte` vides, « conditions de reproduction à vérifier ») : l'application n'affiche donc aucun verset.
- Les images liées (`images_liees`) ne sont pas affichées : le fichier ne contient que des chemins, pas d'illustrations livrées.
- Le script audio (`script_audio`) est du texte seulement, aucun enregistrement : il n'est pas lu ni montré à l'enfant.
- Les questions orales par âge (« Parlons-en ») s'affichent pour les enfants ; l'activité (cartes, classement) suppose un adulte : aucun matériel n'est fourni.
- Choix à confirmer (pris par moi) : 3 points par étape terminée, une fois ; pas de verrou d'ordre (l'enfant peut lire une étape avant la précédente).
- Essais : fichier réel du lot 0 + captures du site (390 et 1440 px, FR et AR, sans débordement ni erreur JS). Téléphone et télé : tests de code seulement, pas d'appareil réel. Pas de test avec une vraie validation d'Epok.

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `148_kid_voyage.sql`.

**Déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migration), puis `majlistv-web`. Application : le workflow GitHub « Application Android (APK) » se lance seul au push (`mobile/`).
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Utilisation (administrateur).**
1. Administration → Kids & familles → Validation → « Importer des quiz (fichier JSON) » → `grand-voyage-youssouf-etape-01.json`.
2. Filtre « Étape du Grand Voyage » : relire, **contrôler les références coraniques**, puis « Valider » (une langue à la fois).
3. L'enfant le trouve dans Jardin → Activités → « Le Grand Voyage ».

**Debug.**
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select key, story, position, bands, kid_voyage_langs(id) as langues from kid_voyage_steps order by story, position"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select item_id, lang, status, reason from kid_reviews where kind = '"'"'voyage'"'"' order by changed_at desc"'
```
- Étape invisible : tranche d'âge hors de `bands`, langue non validée ou incomplète (`kid_voyage_langs` ne la liste pas), ou étape modifiée depuis la validation.
- Import refusé (`bad_file`) : le message nomme le champ (bonne réponse hors des choix, identifiant, tranche d'âge inconnue…).

**Tests.** `python3 api/tests/test_kids_voyage.py` ; `cd mobile && npm run check`.

## Mejliss Kids, étape 11 : la grande aventure — intégration (site, téléphone, télé) (01/12)

**Ce qui est livré, et ce qui ne l'est pas.** Le **jeu 3D n'existe pas encore dans le dépôt** : ChatGPT le développe (le projet Unity « Canaan V1 » a été analysé, aucun build Web n'a été livré ni vérifié). Cette étape livre **tout le côté Mejliss** : entrée par le profil enfant, sauvegarde par enfant sur le serveur, étapes accomplies qui font pousser la plante, protocole de messages v1, limite de temps, pause prière, validation par Epok, politique de sécurité du jeu. Elle est **testée avec un jeu d'essai** (`web/public/aventure/test/`) et non avec le vrai jeu.

**Description.**
- **Où** : Jardin → Activités → « La grande aventure » (site `/kids/aventure`, téléphone `/kids/adventure`, télé `/tv/kids/adventure`). Tant qu'Epok n'a pas réglé et validé un jeu : « L'aventure arrive bientôt ! ».
- **Le jeu** est un dossier de fichiers statiques copié dans `web/public/aventure/<nom>/` et affiché dans un cadre du site (site, PWA) ou une WebView (application, Android TV). Il **ne connaît ni compte, ni jeton, ni API** : il échange des messages avec la page Mejliss (contrat complet : `docs/KIDS-AVENTURE-PROTOCOLE.md`).
- **Chaque enfant a SA sauvegarde, sur le serveur** (une par profil, 256 Ko max). Au démarrage : reprise automatique ; bouton « Recommencer » (confirmation à l'enfant) qui efface la sauvegarde **sans jamais faire reculer la plante**.
- **Étape accomplie = 2 points au Jardin, une seule fois par étape** (rejouer ou recommencer ne rapporte rien). L'enfant ne voit aucun chiffre.
- **Code parental et temps** : l'aventure compte dans le temps du jour ; temps écoulé → démarrer est refusé par le serveur, et en cours de partie le jeu est mis en pause puis ne reprend plus ce jour-là (la sauvegarde de fin de partie est toujours acceptée). « Quitter » ne se fait pas sans passer par la page Mejliss (le code parental de l'espace enfant reste celui de l'étape 3). Bouton « Pause prière ».
- **Validation par Epok** : Administration → Kids & familles → Validation → « La grande aventure : réglage » (adresse `/aventure/…html` + version). Le jeu reste invisible tant qu'il n'est pas validé dans la liste (type « La grande aventure (jeu 3D) ») ; changer l'adresse ou la version le remet « à valider ».
- **Sécurité** : le site garde sa politique stricte (pas de WebAssembly). **Seul `/aventure/`** reçoit une politique dédiée : scripts du site + `'wasm-unsafe-eval'`, **aucune adresse externe**, aucun formulaire, cadre du site seulement. Le cadre est `sandbox="allow-scripts allow-same-origin"` : le jeu est donc **du code de confiance** (relu et validé par Epok avant d'être copié dans `web/public/aventure/`).
- **Serveur** : migration `149_kid_adventure.sql` (tables `kid_adventure_config`, `kid_adventure_saves`, `kid_adventure_milestones`, verrou kind `adventure`, déclencheur du Jardin). Routes : `GET/PUT /admin/kids/adventure`, `GET /kids/adventure`, `PUT /kids/adventure/save`, `POST /kids/adventure/milestone`, `POST /kids/adventure/restart`.

**Faisabilité (questions de l'étape).**
- **CSP / WebAssembly** : possible, limité au dossier `/aventure/` (ci-dessus). Un export Unity WebGL compressé exige des en-têtes `Content-Encoding` corrects : **à vérifier au premier build réel** (non essayé).
- **Application smartphone** : WebView, navigation limitée à `/aventure/`, pas de stockage local, pont natif `window.MejlissHost`.
- **Android TV / Google TV** : même WebView avec la télécommande ; **non essayée sur un appareil réel**, performances inconnues.
- **Apple TV** : **impossible** (pas de WebView) → message « pas encore disponible sur Apple TV ».

**Limites.**
- **Aucun vrai jeu essayé** : le protocole est vérifié avec le jeu d'essai (site : sauvegarde, étape, recommencer, pause, sortie, FR / AR, 390 et 1440 px). Les 5 défauts relevés dans le projet Unity (pause parentale, profils PlayerPrefs, shaders du build Web, langues / arabe, entrées) sont à faire corriger par ChatGPT avant tout essai.
- **Téléphone et télé : tests de code seulement** (analyse des messages, pont natif, navigation limitée, écrans branchés) ; la WebView n'a pas été lancée sur un appareil.
- Choix à confirmer (pris par moi) : 2 points par étape accomplie, une seule fois ; l'aventure ne peut pas reprendre après « temps écoulé » ; pas de lien direct depuis l'accueil Kids (seulement par le Jardin).
- Le jeu d'essai est livré dans le site (`/aventure/test/`) mais reste invisible des enfants tant que son adresse n'est pas réglée et validée.
- Contenus et fond religieux de l'aventure : à valider par Epok (rien n'est jugé par Claude).

**Prérequis.** Aucune variable. Migration au démarrage de l'API : `149_kid_adventure.sql`.

**Déploiement (DockPanel).** Git Deploy → Redeploy dans cet ordre : `majlistv-api` (migration), puis `majlistv-web` (nouvelle politique `/aventure/` et dossier public). Application : le workflow GitHub « Application Android (APK) » se lance seul au push (`mobile/`).
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

**Utilisation (essai avec le jeu d'essai, administrateur).**
1. Administration → Kids & familles → Validation → « La grande aventure : réglage » : adresse `/aventure/test/index.html`, version `test-1` → Enregistrer.
2. Liste de validation → type « La grande aventure (jeu 3D) » → Valider.
3. Profil enfant → Jardin → « La grande aventure » : faire quelques pas, « Terminer le niveau », « Recommencer », « Pause prière », « Quitter ». Vérifier que la plante gagne 2 points une seule fois.
4. Avec le vrai jeu : copier son dossier dans `web/public/aventure/<nom>/`, régler `/aventure/<nom>/index.html` et sa version, essayer, puis valider.

**Debug.**
```
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select url, version, kid_ok('"'"'adventure'"'"', id, '"'"''"'"') as validee from kid_adventure_config"'
docker exec -it dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select profile_id, version, pg_column_size(data) as octets, updated_at from kid_adventure_saves"'
curl -sI https://majlisstv.le-publicitaire.fr/aventure/test/index.html | grep -i content-security-policy
```
- « L'aventure arrive bientôt ! » : adresse vide, ou non validée (voir la première commande).
- Le jeu reste vide dans le cadre : console du navigateur → politique de sécurité (script dans la page au lieu d'un fichier `.js`, ressource externe) ; vérifier l'en-tête `content-security-policy` du dossier `/aventure/`.
- Rien ne se sauvegarde : le jeu doit envoyer `{ mejliss: 1, type: 'save', version, data }` (voir `docs/KIDS-AVENTURE-PROTOCOLE.md`).

**Tests.** `python3 api/tests/test_kids_adventure.py` ; `node web/tests/test_adventure_protocol.mjs` ; `cd mobile && npm run check`.

## Mejliss Kids : importer la livraison complémentaire de ChatGPT (01/12)

**Description.** Les fichiers JSON de ChatGPT (`contenus/…`) s'importent tels quels : l'API reconnaît leurs formats (quiz à plat, défis « thème + consigne », jeux pour 4 tranches, questions du voyage traduites une à une). Un quiz ou un jeu peut maintenant viser plusieurs tranches d'âge (migration 150).

**Prérequis.** Compte administrateur. API déployée (la migration 150 s'applique au démarrage).

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-api`, puis `majlistv-web`. Sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Importer.** Admin → « Kids & familles » → Validation → bouton d'import de chaque rubrique, un fichier à la fois :
`quiz-thematiques-lot0-fr-en-ar.json` et `quiz-prototype-30-import-fr.json` (quiz), `defis-du-mois-48-import-fr.json` (défis), `jeux-en-famille-6-import.json` (jeux), puis les 22 fichiers de `grand-voyage/` (voyage). Un réimport identique ne change rien et garde ta validation ; un texte modifié remet la langue « à valider ».

**Debug.** « Fichier refusé » : le message indique le champ fautif. Vérifier avec `bash ops/…` n'est pas nécessaire ; test : `python3 api/tests/test_kids_chatgpt_import.py` (API 3055 + PG 5544).

**Exemple.** Les 30 questions de quiz donnent 5 quiz (par thème), chacun pour 9-12 et 13-15 ans. Rien n'apparaît chez les enfants tant que tu n'as pas validé, langue par langue.

**Limites.** Bandeaux d'entrée affichés (site, téléphone, télé) ; couvertures de quiz et images de réponses 3-5 ans à brancher. Non importés : Unity V4, maquette hijab V10, plantes assoiffées, inventaire des programmes sans vidéo (jugés non prêts par ChatGPT).

### Images des rubriques Kids (suite du 01/12)
Les illustrations d'entrée de ChatGPT (`web/public/kids/img/enfantin|realiste/entree-*.webp`, plus les 4 couvertures de quiz et les 18 images de réponses 3-5 ans copiées dans `quiz-3-5/`) sont servies par le site. Les listes Quiz, Défis, Jeux et Grand Voyage affichent le bandeau d'entrée sur le site, le téléphone et la télé ; le style (enfantin pour 3-8 ans, réaliste pour 9-15 ans) est choisi par le serveur (`art`). Les images sont décoratives (pas de texte à lire dedans). Test : `node web/tests/test_kids_entry_art.mjs`. Couvertures de quiz et images de réponses 3-5 ans (3 par question, dans l'ordre des choix) affichées sur le site, le téléphone et la télé (couverture en liste : site et téléphone). Plantes assoiffées non copiées (franges de couleur signalées par ChatGPT).

### Mejliss Kids : import et validation en lot

**Ce que c'est.** Dans Admin → Kids & familles → Validation : importer plusieurs fichiers JSON d'un coup, cocher des contenus et les valider, masquer ou supprimer en une fois, ou valider tout ce que filtre l'écran.

**Prérequis.** Rôle administrateur. Aucune migration : déploiement de `majlistv-api` puis `majlistv-web` (DockPanel → Git Deploy → Redeploy), puis les commandes VPS habituelles.

**Utilisation.**
1. Bouton d'import : sélectionnez plusieurs fichiers (`content/kids/…`) en une fois. Un message résume les créés / modifiés / inchangés ; un fichier refusé est cité par son nom sans arrêter les autres.
2. Les contenus arrivent dans « À valider ». Choisissez l'état et le type, cochez les lignes (ou « Tout sélectionner (cette page) »).
3. « Valider la sélection », « Masquer la sélection » ou « Supprimer la sélection » : une confirmation s'affiche toujours. « Valider tout ce filtre (n) » valide toutes les lignes de l'état et du type choisis (2 000 au plus par action).
4. La validation reste **langue par langue** : chaque ligne est une langue d'un contenu. Un contenu modifié entre-temps n'est pas validé et reste à relire.

**Limites.** La suppression ne concerne que les quiz, défis, jeux et étapes importés (avec les progressions des enfants qui s'y rattachent). Pas d'éditeur de texte à l'écran : pour corriger, réimportez le fichier corrigé (le contenu est mis à jour et repasse « à valider »).

**Debug.** `POST /admin/kids/review/batch` renvoie `{ approved | hidden | deleted, changed, missing, total, counts }`. Chaque action en lot est écrite dans le journal d'audit.

**Tests.** `api/tests/test_kids_review_batch.py`, `web/tests/test_kids_review_batch.mjs`.

### Mejliss Kids : la grande aventure et le jeu Unity (format de messages)

**Ce que c'est.** Le jeu Unity « Canaan » (dépôt `LePubli/mejliss-kids-unity`) n'écrit pas le même format de messages que celui de `docs/KIDS-AVENTURE-PROTOCOLE.md`. L'hôte (site, application, télé) accepte maintenant les deux : voir le §7 de ce document.

**Prérequis.** Aucun. Pas de migration. Déploiement : `majlistv-web` (DockPanel → Git Deploy → Redeploy), puis les commandes VPS habituelles. L'application mobile est reconstruite par l'intégration continue.

**Utilisation.** Rien à faire tant qu'aucun build du jeu n'est copié dans `web/public/aventure/<dossier>/`. Quand il y en aura un : Admin → Kids & familles → Validation → « La grande aventure : réglage », puis valider.

**Limites.** Aucun essai avec un vrai build Unity (il n'en existe pas encore). Le jeu n'envoie pas d'étapes accomplies : la plante ne grandit pas avec l'aventure tant qu'Epok n'a pas choisi lesquelles comptent.

**Debug.** Les messages invalides sont ignorés sans erreur. Pour voir ce que le jeu envoie, ouvrir la console du navigateur sur la page `/kids/aventure`.

**Tests.** `web/tests/test_adventure_protocol.mjs`, `mobile/tests/garden.test.ts`.



### Mejliss Kids : nouveau design — étape 1 (base, menu, accueil)

**Ce que c'est.** Les maquettes d'Epok du 01/12 (fond crème, cartes blanches arrondies, or pour l'action, menu avec icônes) passent en code page par page.
Cette étape pose la base : feuille de style `web/app/kids2.css`, menu `KidTabs`, accueil `KidHomeHero`. Une page adopte le nouveau design en recevant la classe
`k2-page` (la palette crème s'applique alors à toute la page, en-tête compris). Les pages pas encore refaites gardent le thème « nuit étoilée ».

**Ce qui change pour l'enfant.**
- L'**accueil** (`/kids`) montre le jardin en grand, un mot doux, le bouton « Arroser mon jardin » et trois idées du jour (histoire du soir si la fonction est active, quiz, activités).
- « **Mon jardin** » devient un onglet à part (`/kids?tab=garden`) : le jardin, ses activités, la famille.
- **Menu** : barre fixe en bas sur téléphone (icônes + mots, 60 px de haut), colonne à gauche sur grand écran et TV. Cinq entrées : Accueil, Mon jardin, Regarder, Apprendre (si la formule l'inclut), Agir.
- **En-tête** compact : sur téléphone le logo seul, le prénom et un bouton « Quitter » (le libellé complet reste lu par les lecteurs d'écran) ; plus de chevauchement avec les titres.
- Textes en français, anglais et arabe (RTL : le menu et les cartes se retournent).

**Prérequis.** Aucun : pas de migration, pas de nouvelle variable. Les images viennent de `web/public/kids/` (livraisons ChatGPT déjà en place).

**Déploiement (DockPanel).** Git Deploy → Redeploy `majlistv-web` seulement (l'API ne change pas). Ensuite sur le VPS : `/root/apply-limits.sh`, `grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*`, `nginx -t && systemctl reload nginx`, `bash /root/verify-deploy.sh`.

**Debug.**
- Page restée sombre : la page n'a pas la classe `k2-page` (pas encore refaite) ou le navigateur est trop ancien pour `:has()` (Chrome/Safari/Firefox récents : ok).
- Menu en colonne sur téléphone : vider le cache ; la barre du bas vient de `@media (max-width: 900px)` dans `kids2.css`.
- Après avoir ajouté des classes CSS : `node api/theme-kit/scan.mjs` puis commit de `api/theme-kit`.

**Exemples.** Téléphone : `https://majlisstv.le-publicitaire.fr/kids` (profil enfant entré) ; onglets : `/kids?tab=garden`, `/kids?tab=watch`, `/kids?tab=learn`, `/kids?tab=act`.

**Testé / non testé.** Testé : tests web (`node --test web/tests/test_kids_design_step1.mjs`), compilation du site, captures réelles à 390 px et 1280 px (accueil, jardin, actions). Non testé : appareil réel, arabe en capture, TV, thème Premium (inchangé).
**Reste (étapes suivantes).** Pages Badges, Pause, Sortie, « Qui joue ? », lecteur d'histoire, vidéos ; variantes 3–5 / 9–15 ans ; application téléphone et TV. (Ancienne liste : Pages Histoires, Quiz, Défis, Jeux, Grand Voyage, Aventure, Badges, Pause, Sortie, « Qui joue ? » ; variantes 3–5 / 9–15 ans ; application téléphone et TV.

**Plantes assoiffées (livraison ChatGPT du 01/12).** Les 12 images (`plante-assoiffee-stade-1` à `6`, styles enfantin et réaliste, fond transparent) sont copiées depuis la branche `kids/univers`
dans `web/public/kids/jardin/<style>/`. `THIRSTY_IMAGES` passe à `true` (site : `web/lib/garden.js` ; application : `mobile/src/lib/garden.ts`) : une plante qui a soif montre sa vraie image,
sans filtre terni. Les images viennent du site : **déployer `majlistv-web`** suffit pour le site et l'application (l'application les charge depuis `SITE_URL`). Testé : tests web, 338 tests mobile, `tsc`. Non testé : rendu en capture, TV.

**Étape design 4 (même jour) : variantes d'âge.** Le style suit la tranche d'âge du profil (`kid.band`, classe `k2-b35` / `k2-b68` / `k2-b915` posée par `bandClass`) :
3–5 ans = une seule idée par ligne en énormes cartes, gros bouton, aucun bloc dense ; 6–8 ans = le design de base ; 9–15 ans = plus sobre (bandeau bas, idées du jour en lignes, coins moins ronds, images « réalistes » déjà fournies).
Déploiement : `majlistv-web` seul. Testé : tests web, compilation, captures 390 px des profils 3–5 ans et 9–12 ans. Non testé : 13–15 ans, arabe, appareil réel.

**Étape design 3 (même jour) : sortie par code et temps de jeu terminé.** La fenêtre du code parental devient une boîte crème avec un gros champ et le bouton « Rester dans le jardin » (fr / en / ar) ;
l'écran « temps de jeu terminé » est un écran calme bleu nuit et or (icône de lune en trait, plus d'emoji). Déploiement : `majlistv-web` seul. Testé : tests web, compilation, capture 390 px de la sortie. Non testé : l'écran de temps terminé en capture, arabe, appareil réel.

**Étape design 2 (même jour) : Histoires, Quiz, Défis, Jeux en famille, Grand Voyage, La grande aventure.** Ces six pages utilisent le cadre commun `KidPage`
(fond crème, menu du bas, cartes blanches arrondies, réponses de quiz en gros boutons, illustrations d'entrée arrondies). Pendant le jeu Unity, le menu du bas est masqué
pour libérer l'écran. Les petits emoji des titres sont retirés. Déploiement : `majlistv-web` seul. Testé : tests web, compilation, captures 390 px (quiz, défis, jeux, voyage, aventure).
Non testé : l'écran de question de quiz et les cartes de jeu en capture, arabe, appareil réel.

## Mejliss Kids : nouveau design — étape 5 (écrans restants du site)

Lecteur vidéo (`/kids/watch/[id]`, sans menu), histoire du soir, page série, page univers et « Qui joue ? » passent dans le cadre commun `KidPage` (fond crème, menu du bas sauf lecteur et « Qui joue ? »). Aucun changement d'API : il suffit de redéployer `majlistv-web`, puis les commandes VPS habituelles.
La pause prière a été ajoutée juste après (voir ci-dessous).

### Pause prière (étape 5 bis)

Bouton rond « 🕌 » (avec libellé sur grand écran) disponible sur toutes les pages de l'espace enfant sauf l'aventure (qui a déjà sa propre pause) : il met en pause toute vidéo/audio de la page et affiche un écran « C'est l'heure de la prière — On fait une petite pause. Ton jardin t'attend » avec « Je reviens après » (ou Échap). Composant `web/components/KidPrayerPause.js`, textes `kpz*` (fr/en/ar), tests `web/tests/test_kids_prayer_pause.mjs`. Pas d'heures de prière automatiques : c'est l'enfant ou le parent qui l'ouvre. Textes à valider par Epok. Le bouton « Demander à un parent » de la maquette n'est pas codé (pas de fonction de demande côté parent).

### Correctif : le nouveau design Kids s'applique avec le thème Premium

Avec le thème « Premium » du site, l'accueil et l'en-tête de l'espace enfant gardaient l'ancien écran V20 mélangé au nouveau design (onglets inutilisables, boutons bleus). Désormais l'espace enfant utilise toujours le nouveau design (crème, menu du bas, boutons or), quel que soit le thème. Vérifié avec le thème Premium actif : les 5 onglets et le bouton « Arroser mon jardin » fonctionnent. Les maquettes : https://claude.ai/artifact/AwxBoCEt7qB16CB97Tarvw

### Mejliss Kids : reprise fidèle des maquettes — lot 1 (cadre commun)

Demande d'Epok : reprendre précisément les maquettes, pas un simple habillage. Lot 1 : plus de bandeau bleu en haut ; barre « retour · titre · étoiles » (`KidTop`), menu à 4 onglets (Accueil, Regarder, Apprendre, Agir ; le jardin s'ouvre depuis le bouton « Arroser mon jardin » et garde « Agir » allumé), avatar + étoiles sur l'accueil, écran « Quitter l'espace » avec clavier (`/kids/sortie`, même appel `POST /kids/exit`, code parental toujours obligatoire). Lot 2 (à venir) : chaque page à l'identique (Activités, Histoires, Quiz, Défis, Jeux, Voyage, Famille, Badges, Jardin). Déploiement : `majlistv-web` seul. Non fait : la pastille de temps restant n'est plus visible (le temps écoulé bloque toujours l'espace).

### Mejliss Kids : reprise fidèle des maquettes — lot 2 (pages)

Refaites d'après les maquettes : Défis du mois, Jeux en famille, Histoires du soir (version nuit), Quiz du jardin, Activités (onglet Agir : « Activité du jour » + tuiles de couleur), Jardin (barre sur l'image, carte « niveau » avec barre de progression, 3 raccourcis Regarder / Quiz / Agir) et Notre jardin (famille, `/kids?tab=garden&view=family`). Écarts connus avec les maquettes : le Jardin n'a pas de boutons Arroser / Planter / Décorer (ces fonctions n'existent pas dans l'API ; ils sont remplacés par 3 raccourcis réels) ; les Histoires n'ont pas la pastille « 10 min » du minuteur ; les Défis affichent un point par défi du mois (l'API n'a pas de calendrier par jour). Pas encore refaits : Voyage, Badges, lecteur vidéo/histoire à l'identique. La pastille de temps restant reste affichée en bandeau dans la page. Déploiement : `majlistv-web` seul.

Lot 2 (suite) : Mes badges (compteur + grille de 3) et Le grand voyage (chemin de pastilles : étape faite ✓, étape en cours, étapes suivantes verrouillées — elles ne s'ouvrent plus tant que la précédente n'est pas terminée, comme la maquette). Pas encore refaits : lecteur vidéo et lecteur d'histoire à l'identique.

## Mejliss Kids : refonte web validée le 01/12 (cadre grand écran, trois styles d'âge, « Qui joue ? », espace parents)

**Description.** Epok a jugé la reprise précédente « pas top » (parcours compliqué, bannières pas immersives, retour absent sur certaines pages, menu incomplet, fonds illisibles, pas de différence entre les âges)
puis a validé les nouvelles maquettes (canvas « NOUVELLE VERSION WEB », écrans W1 à W10). Ce lot les code pour le **site** (appli téléphone et TV : lots suivants).
- **Menu à rubriques** (ordinateur / TV, colonne bleu nuit de 300 px) : Accueil · Mon jardin (Ma plante, Le jardin de la famille) · Regarder (Vidéos, Histoires du soir) · Apprendre (Quiz du jardin, Mes badges, À rejouer) · Agir (Activités, Défis du mois, Jeux en famille, Le Grand Voyage, La Grande Aventure), avec « Pause prière » et « Quitter l'espace » en bas. Seule la rubrique ouverte déplie ses entrées. Téléphone : barre du bas bleu nuit (4 entrées).
- **Retour partout** : toutes les pages ont la barre du haut (retour, titre, étoiles, lune = pause prière) ; l'accueil a aussi un retour (vers « Qui joue ? »).
- **Accueil et jardin immersifs** : l'image occupe l'écran, texte blanc, gros bouton or « Arroser mon jardin », carte de niveau et 3 raccourcis posés sur le décor.
- **Trois styles** : 3–5 ans fond jaune, aucun menu, 3 très grandes cartes (Histoire, Jeu, Mon jardin) ; 6–8 ans crème avec menu à gauche ; 9–15 ans bleu nuit sobre, menu en haut, carte « À reprendre », 4 chiffres, rangée « Pour toi ».
- **« Qui joue aujourd'hui ? »** : jardin en fond, grands ronds avec l'initiale, « Ajouter », bouton « Espace parents ». **Espace parents** : en-tête bleu nuit, « Mes enfants » (Entrer / Réglages), réglages par enfant (contrôle parental, petites actions, Ramadan, modifier, supprimer), « À valider », code parental.
- **Lecteurs** (vidéo, histoire du soir) : thème nuit, barre du haut avec retour, pause prière.

**Prérequis / installation.** Aucun changement d'API, de base ni de variable. Fichiers : `web/app/kids3.css` (chargé après `kids2.css`), `web/components/KidTabs.js` (menu), `KidHomeSmall.js` (3–5), `KidHomeTeen.js` (9–15), `KidsParent.js`, `web/lib/kidHome.js` (`kidRail`, `railActive`).
**Déploiement.** DockPanel → Git Deploy → Redeploy `majlistv-web` seul, puis sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
**Debug.** Menu de gauche absent sur grand écran : vérifier que la page est dans `KidPage` (classe `k2-page`) et que la largeur dépasse 900 px. Texte illisible en 9–15 ans : ajouter la classe de la carte à la liste « cartes sombres » de `kids3.css`.
**Exemples.** `/kids` (accueil), `/kids?tab=garden`, `/kids?tab=garden&view=family`, `/kids/quiz`, `/kids/defis`, `/kids/jeux`, `/kids/voyage`, `/kids/aventure`, `/kids/histoires`.
**Testé :** 109+ tests web, compilation, captures 1440 et 390 px (accueil 3–5, 6–8, 9–15, jardin, activités, quiz, badges, lecteur vidéo, « Qui joue ? », espace parents, réglages), accueil et activités en arabe (1440 px).
**Non testé :** appareil réel, site déployé, lecteur d'histoire en capture (pas d'histoire dans la base de test), vidéo réellement lue (YouTube bloqué dans l'environnement de test), arabe sur les pages 3–5 et 9–15 et sur l'espace parents, réglages enfant dans les trois langues.

## Mejliss Kids : nouvelle base, accueil et rubriques en grandes cartes (02/12)

**Description.** Validée par Epok (« c'est nickel je veux tout cela »). L'accueil de l'enfant, pour tous les âges, est le décor du jardin en plein écran avec « Salam … », le bouton « Arroser mon jardin » et des grandes cartes : Regarder, Apprendre (jardin + quiz + badges), Activités (quiz des vidéos, quiz du jardin, jeux en famille, défis, voyage, aventure, petites actions), Histoire du soir, plus « Changer de profil » et « Quitter l'espace Kids » (code parent). Chaque rubrique est une page de cartes au même décor ; les contenus (catalogue, séries, badges, à réviser, petites actions) s'ouvrent dans un panneau crème (`?v=…`). Même organisation sur le site, le téléphone (barre du bas à 5 boutons) et la télé (télécommande).

**Prérequis.** Rien de nouveau : pas de migration, API inchangée.

**Fichiers.** Site : `web/lib/kidZones.js` (logique pure testée), `web/components/KidZ.js`, `web/app/kids4.css`, `KidsHome.js`, `KidTop.js`, `KidTabs.js`, `KidExit.js` (`/kids/sortie?to=profile|site`), clés `kz*` dans `web/lib/i18n.js` (fr, en, ar). Appli : `mobile/src/lib/kidNav.ts` (`zoneCards`, `kidBar`), `app/kids/zone.tsx`, `app/tv/kids/zone.tsx`, `app/kids/home.tsx` (paramètre `v`), écrans `exit` (paramètre `to`). Tests : `web/tests/test_kid_zones.mjs`, `mobile/tests/kidNav.test.ts`.

**Déploiement (DockPanel).** Git Deploy, Redeploy `majlistv-web` (l'API n'a pas changé). Puis sur le VPS : `/root/apply-limits.sh`, `grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*`, `nginx -t && systemctl reload nginx`, `bash /root/verify-deploy.sh`. Application : `cd mobile && node scripts/publish-update.mjs`.

**Debug.** Page blanche sur /kids : regarder la console du navigateur ; carte sans image : vérifier `/kids/img/<style>/entree-*.webp`. « Changer de profil » : le code parent est demandé, puis retour au choix des profils.

**Exemples.** `https://majlisstv.le-publicitaire.fr/kids?tab=act` (Activités), `/kids?tab=learn&v=badges` (badges), `/kids/sortie?to=profile` (changer de profil).

**Essais réels.** Site : captures 390 et 1440 px en français et arabe (RTL) ; téléphone et télé : typage et tests seulement, jamais essayés sur appareil.

## Mejliss Kids : refonte téléphone et télévision (01/12)

**Description.** L'application (Expo) reprend les maquettes validées : sur téléphone, une barre bleu nuit en bas (Accueil, Regarder, Apprendre, Agir, Menu) sur tous les écrans de l'espace enfant (sauf lecteurs, sortie, code parental), un accueil immersif (décor du jardin en grand, bonjour, bouton doré « Arroser mon jardin », cartes « Pour toi aujourd'hui »), un menu plein écran (profil, étoiles, rubriques, Pause prière, Quitter l'espace). Les tranches d'âge changent la taille (3–5 ans plus grand, 9–15 ans plus compact). Sur la télé, le menu de gauche bleu nuit remplace la rangée de boutons (accueil et jardin).

**Fichiers.** `mobile/src/lib/kidNav.ts` (logique testée), `components/kids/KidBar.tsx`, `KidPrayerPause.tsx`, `app/kids/menu.tsx`, `app/kids/garden.tsx`, `components/tv/TvKidRail.tsx`, `app/tv/kids/{garden,home}.tsx`. Nouveau texte : `krMenu` (web/lib/i18n.js, puis `node scripts/import-web-texts.mjs`).

**Prérequis / déploiement.** Aucun changement serveur : pas de redéploiement API. Il faut publier une nouvelle version de l'application (`node scripts/publish-update.mjs` pour la mise à jour à distance, ou nouvelle compilation). Le site, lui, se redéploie via DockPanel (`majlistv-web`) à cause de `krMenu`.

**Vérification.** `cd mobile && npx tsc --noEmit && npm test` (343 réussis).

**Debug.** Barre absente : l'écran doit utiliser `<KScreen bar="…">`. Menu sans « Histoires du soir » : fonction `audyn` coupée dans Admin → Fonctions.

**Honnêteté.** Typage et tests passent ; rien n'a été essayé sur un vrai téléphone ni une vraie télé (pas d'appareil ici). Lint non lancé (pas de configuration ESLint dans le dossier). Le menu de gauche est maintenant sur tous les écrans télé (cadre `TvKidFrame`), et « Apprendre » disparaît (barre, menu, télé) si la formule n'inclut pas l'apprentissage. Le focus à la télécommande dans la fenêtre « Pause prière » n'est pas vérifié. Site en arabe vérifié par captures (3–5, 9–12, « Qui joue ? », espace parents). Pas de style 3–5/9–15 propre à la télé ; lecteurs sans maquette dédiée.

## Quiz des vidéos et propositions en lot (05/12)

**Description.** Studio → *Questions à relire* : on peut proposer les quiz de plusieurs vidéos d'un coup, puis valider, refuser ou supprimer plusieurs questions proposées par l'IA en une seule action. Rien n'est publié sans validation, et les règles sont celles de la validation à l'unité (explication et minute obligatoires, maximum de questions validées par quiz).

**Prérequis.** Transcription prête sur les vidéos ; service `majlistv-translator` actif (c'est lui qui génère les questions, comme avant).

**Déploiement.** DockPanel → Git Deploy → Redeploy `majlistv-api`, puis `majlistv-web`. Aucune migration. Ensuite sur le VPS :

```bash
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Utilisation.**
1. Studio → *Questions à relire*. En haut : « Générer les quiz en lot ». Cochez des vidéos (ou « Cocher celles sans quiz »), cliquez « Proposer des questions pour N vidéo(s) ». Les vidéos déjà complètes ou déjà en cours sont ignorées avec la raison.
2. Quelques minutes plus tard, actualisez : les propositions apparaissent à relire, groupées par vidéo.
3. Cochez les questions (ou « Tout sélectionner »), puis « Valider la sélection », « Refuser la sélection » ou « Supprimer la sélection ». Une question sans explication ou sans minute n'est pas validée : elle reste à relire, avec la raison affichée.

**API.** `GET /studio/quiz/overview` ; `POST /studio/quiz/generate-batch` `{talkIds[≤50], count?}` ; `POST /studio/quiz/questions/batch` `{ids[≤100], action: approve|reject|delete}`. Réponse : un résultat par élément (`done`/`queued` ou `skipped` + raison).

**Tests et debug.** `python3 api/tests/test_quiz_batch.py` (API 3055 + PG 5544) ; `node --no-warnings --test web/tests/test_quiz_batch.mjs`. Si rien n'arrive après la mise en file : `docker logs --tail 100 dockpanel-git-majlistv-translator`.

**Limites connues.** Écran non vu en capture ; génération IA réelle non essayée ici ; fonction réservée au Studio (site), pas dans l'appli téléphone/télé.

## Images manquantes : miniatures YouTube qui expirent (21/12)

**Description.** Les miniatures personnalisées YouTube enregistrées sous la forme `hq720_custom_N.jpg?sqp=…` finissent par répondre 404 : cases vides sur l'accueil, les pages et la veille. Elles sont remplacées par l'adresse stable `hq720.jpg`, pour l'existant (migrations `151_youtube_thumbs.sql` et `shorts/006_youtube_thumbs.sql`) et pour les prochains imports (transcripteur). Les contenus soumis à la validation Kids ne sont pas modifiés (les changer les cacherait aux enfants).

**Prérequis.** Aucun réglage, aucune variable.

**Déploiement.** DockPanel → Git Deploy → Redeploy `majlistv-api` (migrations au démarrage), puis `majlistv-transcriber`. Ensuite sur le VPS :

```bash
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

**Vérification / debug.** Nombre d'adresses périmées restantes (seuls des contenus Kids peuvent rester) :

```bash
docker exec -i dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
select count(*) from talks where external_thumb like '%\_custom\_%';
SQL
```

**Exemple.** `…/vi/ID/hq720_custom_2.jpg?sqp=…` devient `…/vi/ID/hq720.jpg`.

**Tests.** `python3 transcriber/tests/test_external.py` ; `python3 api/tests/test_youtube_thumbs.py` (API 3055 + PG 5544).

## Application et TV à la charte du site ; cases de thèmes retirées (21/12)

**Description**
- Application mobile : thème « Premium » (bleu nuit, texte blanc, logo bleu). Accueil dans le même ordre que le site : à la une,
  reprises, rangées en alternance 16:9 / 2:3, sélection après la 4e rangée, Shorts après la 7e, 2e sélection après la 10e,
  collections, Kids, « Mon espace Apprendre », « La découverte continue ». Titres posés sur les images.
- Application TV : mêmes couleurs et mêmes cartes, rangées en alternance, grandes sélections, rangée des Shorts YouTube.
- Shorts : l'application n'affichait que les fichiers envoyés chez nous ; elle lit maintenant aussi les Shorts YouTube.
- Site mobile, PWA et application : les 5 cases de thèmes sous la bannière sont retirées (les thèmes restent dans « Explorer »).
- Écarts assumés avec le site : la TV n'a pas de rangée « Séries » (pas d'écran Série sur la TV) et ne montre pas les Shorts
  envoyés en fichier. L'application garde ses blocs propres (« À faire aujourd'hui », saison, visite guidée, événements) sous la bannière.

**Prérequis** : aucun nouveau. Pas de migration, pas de variable, pas de nouvelle bibliothèque (mise à jour de contenu, sans réinstaller).

**Déploiement** : DockPanel → `majlistv-web` → Redeploy, puis les commandes VPS habituelles. L'application et la TV sont publiées
par GitHub Actions (« Application Android (APK) ») au push : rouvrir l'application deux fois après la fin du workflow.

**Debug** : si l'application reste noir et or, vérifier que GitHub Actions est vert (étape de publication de la mise à jour) et que
`curl https://api-majlisstv.le-publicitaire.fr/config` renvoie `"skin":{"def":"premium"}`.

**Exemples**
```bash
cd mobile && npm ci && npx tsc --noEmit && npm test
```
L'icône, l'écran de démarrage natif et l'animation du logo à l'ouverture restent dorés (hors de ce lot).

## Veille : ajout automatique, réglé chaîne par chaîne (22/12)

### Description
Admin → Veille → **Réglages** sur chaque source :

| Réglage | Effet |
|---|---|
| Ajout automatique | Les vidéos repérées **à partir de l'activation** sont ajoutées seules (désactivé par défaut) |
| Intervenant | Nom de la source, ou un autre nom, ou aucun |
| Durée minimale | En automatique, une vidéo plus courte est écartée (visible dans les ignorées). Durée inconnue : laissée à examiner |
| Publication | Brouillon (par défaut) ou directe |
| Public | Adultes, Kids (tranches 3-5, 6-8, 9-12, 13-15) ou les deux |
| Catégorie | Une catégorie fixe et/ou la catégorisation par IA (appliquée à partir de 70 % de confiance, 20 minutes après l'ajout) |
| Accès, langue, traductions | Comme à l'ajout à la main |
| Accord de l'auteur | Attestation pour toute la chaîne ; sans elle, ni transcription ni traduction |

- **Tout ajouter** : ajoute les vidéos déjà en attente avec les réglages de la chaîne (200 par clic).
- Onglet des vidéos ajoutées : **Publier**, **Dépublier**, **Publier les brouillons**.
- Une vidéo Kids reste **cachée aux enfants** tant qu'elle n'est pas validée, même en publication directe.
- Quiz et actions « Passer à l'action » automatiques : étape suivante, pas encore faite.

### Prérequis
La fonction « Veille des chaînes » activée. Pour la catégorisation par IA : module « Catégories automatiques » et service `majlistv-translator` configuré.

### Installation et configuration
Aucune variable `.env` nouvelle. La migration `152_watch_auto.sql` passe au démarrage de l'API.

### Déploiement (DockPanel)
Git Deploy → Redeploy `majlistv-api`, puis `majlistv-web`. Puis sur le VPS :

```bash
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

### Debug
```bash
docker logs dockpanel-git-majlistv-api 2>&1 | grep -i "veille" | tail -30
docker logs dockpanel-git-majlistv-transcriber 2>&1 | grep -i "veille" | tail -30
```
La lecture des chaînes reste faite par le transcripteur ; l'ajout automatique est fait par l'API, chaque minute. Un échec d'ajout est affiché sur la carte de la vidéo (« ajout automatique impossible »), qui reste à traiter à la main.

### Exemples
- Chaîne d'un seul prédicateur, de confiance : ajout automatique, publication directe, intervenant = nom de la source, catégorie fixe.
- Chaîne à plusieurs intervenants : brouillon, intervenant vide, catégorisation par IA, durée minimale de 5 minutes.

## Quiz et « Passer à l'action » automatiques, et rattrapage (22/12)

### Description
- **Par chaîne** (Admin → Veille → Réglages, rubrique « Après la transcription ») : générer le quiz, les actions, ou les deux, avec au choix **validation manuelle** ou **publication automatique**. Vaut pour les ajouts automatiques, « Tout ajouter » et l'ajout à la main.
- **Vidéos déjà publiées** (Admin → **Quiz et actions**) : compte ce qui manque, lance la génération (avec confirmation du nombre), permet d'annuler les demandes en attente, liste les échecs et les vidéos sans transcription.

### Règles
- La génération attend la transcription (et le résumé, s'il est en cours). Sans accord de l'auteur : ni transcription, ni quiz, ni actions.
- Une vidéo qui a déjà un brouillon ou des propositions validées n'est pas regénérée.
- Au plus 3 demandes automatiques par type à la fois ; le translator les traite une par une.
- Publication automatique : **aucune relecture humaine**. Restent les contrôles du translator (passage cité mot pour mot dans la transcription ; actions contenant une citation religieuse ou un avis juridique écartées). Ils ne garantissent pas l'exactitude d'une question.
- Kids : un quiz publié automatiquement reste caché aux enfants jusqu'à validation. Pas d'actions pour les vidéos réservées aux enfants.
- Une fonction coupée (Admin → Fonctions) laisse les demandes en attente.

### Prérequis
Service translator démarré, moteur « Résumés et chapitres » configuré (Admin → Paramètres). Génération par IA payante selon le moteur.

### Déploiement
DockPanel → Git Deploy → Redeploy `majlistv-api` (migration `153_ai_auto.sql`), puis `majlistv-web`. Le translator ne change pas. Puis sur le VPS :
```bash
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```

### Debug
```bash
docker logs --tail 200 dockpanel-git-majlistv-api 2>&1 | grep -i "automatiques\|153_ai"
docker logs --tail 200 dockpanel-git-majlistv-translator 2>&1 | grep -i "\[quiz\|\[pratique"
docker exec dockpanel-app-postgres-majlisstv sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT kind, status, count(*) FROM ai_auto GROUP BY 1,2 ORDER BY 1,2"'
```
Les demandes restent « en attente » : transcription absente, résumé en cours ou fonction coupée. Elles restent « en cours » : translator arrêté ou moteur non configuré.
Test : `python3 tests/test_ai_auto.py` (depuis `api/`, API de test sur 3055).

### Exemples
- Chaîne de confiance : publication directe, quiz et actions en publication automatique.
- Rattrapage prudent : Admin → Quiz et actions → « Je valide avant publication » → Lancer, puis « Relire ».
