# La grande aventure : contrat d'intégration Mejliss ↔ jeu (protocole v1)

Document pour **ChatGPT** (qui développe le jeu 3D) et pour Epok. Le côté Mejliss est livré et testé avec un jeu d'essai (`web/public/aventure/test/`). Ce fichier est la référence : tout écart du jeu par rapport à ce contrat est un défaut du jeu.

## 1. Ce que Mejliss garantit
- Le jeu est un **dossier de fichiers statiques** servi par le site à l'adresse `/aventure/<dossier>/index.html` (copié dans `web/public/aventure/`). Aucune adresse d'un autre site.
- L'enfant y entre depuis **son profil** (Jardin → Activités → « La grande aventure »), sur site, PWA, application (WebView) et Android TV / Google TV.
- Mejliss garde pour chaque enfant **une sauvegarde sur le serveur** (256 Ko max, remplacée à chaque `save`) et la liste de ses **étapes accomplies**. Le jeu ne voit jamais le compte, le profil, le jeton ni l'API.
- **Recommencer** efface la sauvegarde et jamais les étapes : la plante ne recule jamais et ne regagne rien (une étape = 2 points au Jardin, une seule fois).
- **Limite de temps** du parent : le serveur refuse de démarrer l'aventure quand le temps est écoulé ; si le temps s'écoule pendant la partie, l'hôte envoie `pause` (raison `time`) et le jeu ne reprend plus ce jour-là.
- **Validation par Epok** : l'adresse et la version du jeu restent invisibles des enfants tant qu'Epok ne les a pas validées (Administration → Kids & familles → Validation). Changer la version remet « à valider ».

## 2. Ce que le jeu doit respecter
- Fichiers autonomes : **aucune dépendance chargée depuis un autre site**, aucun suivi, aucune publicité, aucun lien sortant, aucune saisie de données personnelles, aucun appel réseau (la politique de sécurité du jeu l'interdit : `connect-src 'self'`).
- **Pas de script dans la page HTML** : la politique du jeu n'autorise que les scripts **du site** (`script-src 'self' 'wasm-unsafe-eval'`) : le code doit être dans des fichiers `.js` / `.wasm` du dossier (c'est le cas d'un export Unity WebGL ou Godot standard). Pas de `eval`, pas de `unsafe-inline` pour les scripts.
- **localStorage / PlayerPrefs ne sont jamais la sauvegarde de référence.** Ils ne sont même pas disponibles dans l'application (la WebView les coupe). Au démarrage le jeu part **uniquement** de la sauvegarde reçue dans `init` (`save: null` = nouvelle aventure, jamais la progression d'un autre enfant).
- Aucun prénom ni identifiant réel dans la sauvegarde.
- Textes **dans des fichiers par langue** (`fr`, `en`, `ar`) avec identifiants stables ; l'arabe est écrit de droite à gauche avec lettres liées (le jeu doit le gérer ou le dire).
- Commandes : tactile, clavier, **télécommande (flèches, OK, Retour)**. Son coupé au départ (l'application interdit la lecture automatique).
- Poids : annoncer le poids du premier chargement et de chaque niveau.
- Le jeu doit pouvoir tourner **seul, en mode test**, avec une page Mejliss simulée (voir `web/public/aventure/test/` : le jeu d'essai montre comment faire).

## 3. Messages (tous portent `"mejliss": 1`)
Le jeu envoie avec `(window.MejlissHost || window.parent).postMessage(message, '*')`.
Le jeu écoute `window.addEventListener('message', e => …)` ; `e.data` est un **objet** (site) ou une **chaîne JSON** (application) : accepter les deux.

### Jeu → Mejliss
| type | champs | effet |
|---|---|---|
| `ready` | — | le jeu est chargé : Mejliss répond `init` |
| `save` | `version` (entier 1–999 : version du FORMAT), `data` (objet JSON, ≤ 256 Ko) | sauvegarde complète sur le serveur ; réponse `saved` ou `save_error` |
| `milestone` | `id` (`^[a-z0-9][a-z0-9_.-]{1,60}$`, identifiant STABLE de l'étape) | étape accomplie, comptée une seule fois par enfant (2 points) |
| `restart` | — | demande « Recommencer » : Mejliss demande confirmation à l'enfant, puis envoie `restarted` |
| `exit` | — | l'enfant veut quitter : Mejliss envoie `pause` (raison `exit`), attend `pause_ack` (1,5 s max), puis quitte |
| `pause_ack` | — | réponse à `pause` : le jeu est figé et a sauvegardé |

### Mejliss → jeu
| type | champs | à faire |
|---|---|---|
| `init` | `lang` (`fr`/`en`/`ar`), `dir` (`ltr`/`rtl`), `save` (`{version, data, updatedAt}` ou `null`), `milestones` (liste d'identifiants) | configurer la langue et le sens, **reprendre la sauvegarde** (la lire avec les versions précédentes du format), sinon nouvelle aventure |
| `saved` / `save_error` | `reason` | informer discrètement ; en cas d'erreur, réessayer plus tard |
| `pause` | `reason` : `time` (temps écoulé), `prayer`, `parent`, `exit` | **tout figer** (mouvement, sons, minuteurs), masquer les commandes, **envoyer `save` puis `pause_ack`** |
| `resume` | — | reprendre (jamais envoyé après `pause` raison `time`) |
| `restarted` | — | repartir d'une aventure neuve (la sauvegarde a été effacée côté serveur) |

Messages invalides : ignorés sans erreur. `save` plus gros que 256 Ko : refusé (le jeu doit rester bien en dessous).
Sauvegarder **à chaque étape et à la mise en pause**.

## 4. Faisabilité (réponses de Claude, côté Mejliss)
- **WebAssembly** : le site garde sa politique stricte (pas de WebAssembly). **Seul le dossier `/aventure/`** reçoit une politique dédiée avec `'wasm-unsafe-eval'` (plus stricte que celle du site sur le réseau). Un export Unity WebGL en WebAssembly est donc **possible** ; Unity 6 exige en plus des fichiers compressés servis avec le bon en-tête (Brotli / Gzip) : à vérifier au premier build réel (voir §6).
- **Cadre (iframe)** : même origine seulement (`frame-ancestors 'self'`) ; le jeu est dans le site, il est donc autorisé. Le cadre est `sandbox="allow-scripts allow-same-origin"` : `allow-same-origin` est nécessaire (sinon le jeu ne peut pas charger ses `.wasm` / données), ce qui veut dire que **le jeu est du code de confiance du site** : seul du code relu et validé par Epok est mis dans `web/public/aventure/`.
- **Application smartphone** : WebView (react-native-webview) chargeant la même adresse du site ; navigation limitée à `/aventure/` ; pas de stockage local, pas d'accès fichiers ; le pont `window.MejlissHost` remplace `window.parent`.
- **Android TV / Google TV** : même WebView, télécommande (flèches, OK, Retour) ; **non essayée sur un vrai appareil**. Performances d'une WebView TV d'entrée de gamme : inconnues, à mesurer.
- **Apple TV** : **impossible** (pas de WebView). L'application affiche « pas encore disponible sur Apple TV ». Une version native tvOS serait un autre développement (non prévu).
- **PWA** : même page que le site.

## 5. Défauts de l'analyse Unity « Canaan V1 » à corriger avant intégration (rappel)
1. Pause parentale : retirer la sélection du bouton sous l'écran de pause (Entrée / OK / télécommande ne doit rien activer derrière la pause).
2. Profils : ne plus restaurer de sauvegarde PlayerPrefs ; ne démarrer que depuis `init.save`.
3. Build Web : matériaux et shaders inclus dans le build (pas seulement `Shader.Find`).
4. Pause parentale pendant une pause locale : l'écran garde « PAUSE / Reprendre » et `resume` ne doit pas fermer la pause.
5. Langues : fr / en / ar (RTL, lettres liées), textes hors du C#.
6. Réglage « Active Input Handling » à vérifier.

## 6. Essai côté Mejliss
1. Copier le dossier du jeu dans `web/public/aventure/<nom>/` ; Administration → Kids & familles → Validation → « La grande aventure : réglage » : adresse `/aventure/<nom>/index.html`, version.
2. Entrer dans un profil enfant → Jardin → « La grande aventure » : essayer (sauvegarde, étape, recommencer, pause prière, sortie, FR / EN / AR).
3. Valider dans la liste (type « La grande aventure »).

## 7. Jeu Unity « Canaan » : format de messages accepté en plus (01/12/2026)
Le jeu du dépôt `mejliss-kids-unity` écrit `{ "source": "mejliss-grand-aventure", "protocol": 1, "type", "payload" }` au lieu de `{ "mejliss": 1, "type", … }`. Le site et l'application acceptent **les deux** (`fromUnityEnvelope`, tests dans `web/tests/test_adventure_protocol.mjs` et `mobile/tests/garden.test.ts`) :

| Jeu → hôte (format Unity) | Compris comme |
|---|---|
| `ready` (payload : engine, zone, schema_version) | `ready` → l'hôte répond `init` |
| `save` (payload : schema_version, zone, found, canaanNotes, fieldObservations) | sauvegarde complète : `version` = `schema_version` (1 si absent), `data` = **tout le payload** |
| tout autre type | ignoré |

Tous les messages de l'hôte portent les champs à plat (contrat §3) **et** `source: 'mejliss-tv'`, `protocol: 1`, `payload`. Pour `init`, `payload` = `{ lang, dir, milestones, save }` où **`payload.save` est la sauvegarde telle que le jeu l'a envoyée** (ou `null`). Pour `pause`, `payload.reason` ; `resume`, `saved`, `restarted` : payload vide ; `save_error` : `payload.reason`.

**Étapes accomplies : décision d'Epok attendue.** Le jeu n'envoie aucun `milestone` ; l'hôte n'en déduit donc aucun et **la plante ne grandit pas** avec l'aventure pour l'instant. Pour la faire grandir, il faut choisir quels événements comptent (par exemple chaque note de `canaanNotes`) : une étape = 2 points au Jardin, une seule fois par enfant.

**Non testé** : aucun essai avec un vrai build Unity (aucun build n'existe encore dans le dépôt) ; l'ajout des champs `source`, `protocol` et `payload` aux messages de l'hôte suppose que le jeu ignore les champs qu'il ne connaît pas.
