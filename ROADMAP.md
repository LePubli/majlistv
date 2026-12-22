# Feuille de route Mejliss TV

Chaque étape est livrée complète (code, tests, README, commandes de déploiement à copier-coller), puis validée sur le VPS avant la suivante. L'étape 9 passe avant tout le reste : elle est nécessaire avant d'encaisser de vrais clients. L'étape 8 (socle technique) est reportée à la fin, à la demande d'Epok.

**Nouveau cap décidé le 13/10 :** Mejliss TV ne doit pas rester une plateforme de visionnage, mais devenir une **plateforme d'apprentissage à 360°** — on regarde, on vérifie ce qu'on a compris par un quiz, on révise, on progresse, on obtient des badges, et on peut lire l'ouvrage étudié. Avec le même principe pour les enfants (**Mejliss TV Kids**). C'est l'objet des étapes 24 à 26, qui passent devant les étapes 16.2 à 23.

## Déjà fait

| # | Étape | État |
|---|---|---|
| 1–2 | Base, comptes, catalogue, liens YouTube/Vimeo, stockage Garage, envoi de vidéos | ✅ en ligne |
| 3A–3D | Conversion HLS, transcription Whisper, sous-titres traduits (Claude / Azure / DeepSeek), résumé et chapitres | ✅ en ligne |
| 4 | Abonnements Stripe (essai 7 jours, mensuel/annuel, aperçu 2 min) | ✅ livré, à tester en mode test Stripe |
| 5 | Back-office (utilisateurs, rôles, clés et moteurs IA, Stripe) | ✅ en ligne |
| 6 | Favoris, reprise de lecture, Ma bibliothèque | ✅ livré |
| 7 | Recherche Meilisearch (fautes tolérées, extraits, passages horodatés) | ✅ en ligne |
| — | Maquettes : parcours visiteur → abonné, studio et back-office | ✅ validées |
| 9 | Paiement conforme (renonciation, TVA Stripe Tax, codes promo), e-mails, pages légales, mot de passe oublié | ✅ en ligne |
| 9 bis | Vidéos YouTube/Vimeo transcrites, traduites, indexées ; import de playlists et de chaînes | ✅ en ligne |
| 9 ter | Vidéos archive.org (lecteur Mejliss TV, import de collections) ; résumé toujours en français | ✅ en ligne |
| A | Fonctions activables et désactivables (Administration → Fonctions, mode maintenance) | ✅ livré, à déployer |
| C | Chaînes (intervenant fusionné, propriétaire organisateur, attribution modération, Chaînes suivies) | ✅ livré, à déployer |
| D | Rémunération des chaînes (part des abonnements, temps de visionnage, clôture mensuelle, CSV, suivi des paiements) | ✅ livré, à déployer |
| F | Mobile (plus aucune page plus large que l'écran, tableaux en fiches, zones tactiles) et accessibilité (lien d'évitement, repères, étiquettes, contrastes) | ✅ livré, à déployer |
| G | Fidélité à la maquette : menu latéral repliable (membre + Studio/Admin), texte blanc, citation colorée, espace Apprentissage refait, bannière de vitrine | ✅ livré, à déployer |
| E2 | Avatar et bannière des chaînes (page publique, liste, Studio), journal des actions des modérateurs sur les chaînes | ✅ livré, à déployer |
| E1 | Vitrine visiteur (exemple réel + quiz jouable), citation du jour encadrée | ✅ livré, à déployer |
| B | Menu latéral membre, barre du bas mobile, onglets (compte, apprentissage, bibliothèque), fil d'Ariane | ✅ livré, à déployer |

## À venir

**Socle no-code (décidé avec Epok le 15/10/2026, passe avant le reste)** — tout se modifie depuis l'administration, sans repasser par le code :
- ✅ **I1 Apparence** : couleurs, polices (dont polices importées), arrondis et espacements, par familles d'éléments ; brouillon, aperçu sur une vraie page (390 → 1440 px, FR/EN/AR), publication, historique, plusieurs thèmes, alertes de lisibilité. Migration 047.
- ✅ **I2 Textes modifiables** : les 1 571 intitulés × 3 langues dans Admin → Textes (recherche sans accents, filtre par page et par langue, variables {n} protégées, enregistrement groupé, rétablir l'original, export/import JSON, journal des actions). Migration 048. Limite connue : seuls les textes du dictionnaire (web/lib/i18n.js) sont modifiables ; les écrans Studio/Admin et quelques libellés écrits directement dans le code restent à reprendre dans le dictionnaire au fil des étapes suivantes.
- ✅ **I3 Pages en blocs** : Admin → Pages. Pages créées dans l'administration (adresse /p/<nom>, ajoutées au plan du site) et blocs ajoutés AVANT / APRÈS n'importe quelle page existante (hors administration, Studio, Kids). 12 types de blocs : bannière, titre, texte, image, bouton, cartes, rangée de conférences, citation, questions fréquentes, vidéo YouTube/Vimeo, espace, séparateur. Chaque bloc : textes fr/en/ar, visibilité par appareil (téléphone, tablette, ordinateur) et par public (tous, visiteurs, membres, abonnés, membres sans abonnement), style propre (couleur du texte et du fond, alignement, largeur, espaces, arrondi). Brouillon enregistré tout seul, aperçu à la taille de l'appareil, publication, historique (20 versions), mise hors ligne, bibliothèque d'images. Migration 049. Limites connues : pas de glisser-déposer (boutons ↑ ↓), pas de colonnes libres, pas de modèles de pages prêts à l'emploi.
- ✅ **H Accueil des membres en blocs** : Admin → Pages → « Accueil des membres » (modèle d'après la maquette « Main »). 8 nouveaux blocs qui lisent les données du site : À la une + carte Reprendre, Ma progression (à réviser / quiz à rattraper / en cours), Chaînes à suivre (avec bouton Suivre, non suivies d'abord), Collections, Citation du jour, Séries, Rangées par catégorie (« Pour vous » d'abord), bande Espace Kids ; le bloc Conférences gagne un lien « Tout voir ». Tant que la page n'est pas publiée (ou si elle est supprimée / hors ligne), l'accueil d'origine reste en place. « Tout voir » d'une catégorie passe par l'adresse /?cat=ID (le bouton retour du navigateur fonctionne). Migration 050, route GET /home/featured. Limites connues : pas de bloc Tarifs ; les boutons « Une autre citation », « Copier » et « Voir la conférence associée » de la maquette ne sont pas faits (pas de donnée correspondante côté API) ; aucun bloc ne propose encore le glisser-déposer.
- **H Accueil membre** refait en blocs selon la maquette « Accueil » (À la une + Reprendre, Nouveautés, Chaînes à suivre, Collections).
- ✅ **I4 En-tête, menus et pied de page** : Admin → Pages → « En-tête, menus et pied de page ». Menu principal, menu latéral (4 groupes), barre du bas du téléphone (5 liens max) et liens du pied de page : réordonner, masquer, renommer (FR/EN/AR), ajouter ses liens, visibilité par appareil et par public. En-tête en 3 zones (gauche, centre, droite), pied de page en 2 zones, barre d'annonce tout en haut et blocs au-dessus du pied de page. Logo, connexion et liens légaux toujours présents. Aperçu en direct (connecté / visiteur). Sans réglage : le site d'origine, à l'identique.
- ✅ **I5 Mode édition sur la page** (administrateur) : bouton « Modifier cette page » ; clic sur un bloc → panneau Contenu / Affichage / Style, vu tout de suite sur la page, brouillon enregistré tout seul puis « Publier » ; clic sur un texte du site → réécriture en FR/EN/AR (enregistrée comme dans Admin → Textes), « Rétablir l'original ». Pas de menu ni de bouton actif pendant l'édition (aucun lien ne navigue).
- ✅ **M1 Socle des modules** : un module = un dossier `api/src/modules/<nom>/` (fiche `module.json`, `index.js`, migrations SQL, réglages), livré par zip puis redéployé. Admin → Modules : version, activer / désactiver, dépendances entre modules, réglages (clés secrètes chiffrées). Un nouveau module arrive désactivé ; un module cassé est signalé sans bloquer les autres. Module pilote : **Cartes cadeaux** (déménagé dans `api/src/modules/gifts`, lié à l'interrupteur de Admin → Fonctions).
- ✅ **M2 lot 1** : Collections, Listes de lecture, Notes et Rémunération des chaînes deviennent des modules (`api/src/modules/<nom>/`), liés à leur fonction ; lien « Ouvrir l'administration » dans Admin → Modules (champ `admin` de la fiche).
- ✅ **M2 complet** : toutes les fonctions activables du site sont des modules (19) : Cartes cadeaux, Collections, Listes, Notes, Rémunération, Séries, Ouvrages, Quiz, Mise en pratique, Révision espacée, Bilan personnel, Parcours et attestations, Chaînes, Citation du jour, Mejliss Kids, Vitrine visiteur, Statistiques, Suivre et notifications, Favoris. Le socle lance leurs tâches de fond (`start`). Restent dans le socle : comptes, catalogue et lecture vidéo, envoi/transcription/traduction, paiement, recherche, SEO, pages légales, imports, outils no-code, administration, modération.
- ✅ **M3a Socle API indépendant des modules** : points d'extension et événements (`api/src/ext.js`) ; plus aucun import du socle vers un module ni d'un module vers un autre ; fonctions et réglages d'un module absent masqués ; test automatique qui retire chaque module (et tous à la fois) et vérifie que l'API démarre et que le site répond.
- ✅ **M3b Web modulaire** : partie web de chaque module dans `web/modules/<id>/` (fiche `module.js` trouvée automatiquement, écrans d'administration) et pages rangées dans des groupes de routes `(module-<id>)` (adresses inchangées) ; menus, Studio, Administration et pages masqués automatiquement si le module est coupé ou absent ; test de construction du site sans chaque module et sans aucun module.
- ✅ **Étape A (réorganisation en 5 espaces, lot 1)** : correctif d'affichage sur grand écran (marges calculées sur la zone disponible à côté du menu latéral, texte de la bannière jamais écrasé) et barres de défilement fines et discrètes sur tout le site ; test automatique de 390 à 2560 px, en français et en arabe. Suite : B (champ Format, page Catalogue, menus), C (Apprendre, fiche/lecteur, Séries), D (séparation Studio / Admin), puis étape 0 du doublage. Détail : `docs/TABLEAU-ECARTS.md`.
- ✅ **Étape B (réorganisation en 5 espaces, lot 2)** : champ Format (migration 053, liste administrée, badge sur les vignettes, saisie dans le Studio et en lot), page Catalogue façon Netflix (bannière + une rangée par format, « Tout voir »), menu du haut Accueil · Catalogue · Séries · Apprendre · Kids, menu latéral à 6 groupes avec Catégories automatiques, barre du bas téléphone (aussi pour les visiteurs), catégories dans le tiroir ☰. Accueil visiteur inchangé. Suite : C (Apprendre, fiche/lecteur, Séries), D (séparation Studio / Admin), puis étape 0 du doublage.
- ✅ **Étape C (réorganisation en 5 espaces, lot 3)** : Apprendre (quatre temps, engagements sur le tableau de bord, onglets Quiz et révision / Mes engagements, écran verrouillé façon maquette, « Pour continuer à apprendre »), tuiles « Explorer par format » sur l'accueil connecté, Séries « Continuer », mise en pratique ouverte sur la vidéo. À décider : onglets Séries/Cycles/Parcours (pas de champ). Suite : D (séparation Studio / Admin), puis étape 0 du doublage.
- ✅ **Étape D (réorganisation en 5 espaces, lot 4)** : Studio et Administration séparés (habillages `StudioShell` / `AdminShell`). Studio à 8 entrées (Tableau de bord, Contenus, Données analytiques, Sous-titres, Audio et doublage, Éditeur, Activité, Paramètres) + Modération pour les administrateurs ; anciens écrans rangés dans des onglets (Contenus, Analytiques) et dans Paramètres → Outils, mêmes adresses ; liste des conférences déplacée en `/studio/contents` ; nouvelles pages Tableau de bord, Sous-titres, Activité ; Doublage et Éditeur annoncés « Bientôt ». Admin à 4 groupes (Pilotage, Catalogue, Réglages, Sécurité), invisible aux organisateurs et modérateurs. Web seulement : aucune migration, aucun changement d'API. Reste : étape 0 du doublage (puis écrans Audio et doublage), éditeur de montage, stockage dans le tableau de bord.
- ✅ **Kids : menu latéral et « Mes petites actions »** : accueil de l'enfant avec menu (Accueil · Regarder · Apprendre · Agir) et cartes de progression ; actions proposées et validées par les parents (migration 054), affichées à l'enfant après le quiz, sur son accueil et dans l'onglet Agir ; l'enfant déclare « je l'ai fait », seul le parent valide. Suite possible : mention des actions validées dans le rapport hebdomadaire.

**Refonte validée (plan « Mejliss TV – Plan des points restants »)** : ~~B menu latéral et onglets~~ (fait) · ~~C chaînes~~ (fait) · ~~D rémunération~~ (fait) · ~~E pages refondues + vitrine visiteur~~ (fait) · ~~F mobile et accessibilité~~ (fait). Chaque étape sur « go ».

### Phase A — Avant d'ouvrir au public

**9. Paiement conforme et e-mails transactionnels** — ✅ livré (voir README, étape 9)
- Prix : 6,99 € par mois et 69,99 € par an (« 2 mois offerts »), créés dans Stripe.
- TVA : Stripe Tax (TVA du pays du client pour les particuliers de l'UE, guichet unique OSS), factures conformes. **À valider avec le comptable.**
- Droit de rétractation : case de renoncement expresse au moment du paiement (contenu numérique), avec la date et le texte accepté conservés.
- Pages légales : mentions légales, CGV/CGU, politique de confidentialité (modèles à faire relire), liens dans le pied de page et au paiement.
- E-mails (réglages SMTP dans le back-office) : bienvenue, rappel 2 jours avant la fin de l'essai, confirmation de paiement, échec de paiement, résiliation.
- Codes promo Stripe (offres de lancement, partenariats), utilisables dans le tunnel d'abonnement.

### Phase B — Nouveau design (d'après les maquettes validées)

**10. Studio de publication** — ✅ livré (10.1 apparence, 10.2 Mes conférences, 10.3 ajout en 2 étapes, 10.4 modifier / brouillons / programmation / miniature, 10.5 correction du contenu, 10.6 fiche de suivi ; + gestion des catégories). 10.1 à 10.4 en ligne, 10.5 et 10.6 à déployer.
- Renommage complet en **Mejliss TV** (logo, couleurs, polices Montserrat et DM Sans).
- Espace de gestion avec menu latéral (Studio et Administration selon le rôle).
- Mes conférences : filtres (En ligne, En traitement, À corriger, Brouillons), recherche, avancement des 4 étapes.
- Ajout en 2 étapes : glisser-déposer ou lien, puis informations pendant l'envoi ; aperçu de la carte, catégorie en un clic, langues de sous-titres en un clic.
- Nouvelles fonctions serveur :
  - modifier une conférence publiée ;
  - brouillons et **programmation de publication** ;
  - miniature au choix (3 images extraites) ou image importée ;
  - **correction de la transcription**, avec les sous-titres et la recherche mis à jour ;
  - modification du résumé et des chapitres ;
  - **import de plusieurs vidéos**, y compris depuis une playlist YouTube.
- Fiche de suivi : chronologie du traitement, langues à ajouter, retirer ou relancer.

**11. Back-office — ✅ terminé (11.1 tableau de bord, 11.2 utilisateurs, 11.3 paramètres)**
- ✅ (11.1 livré) Tableau de bord : abonnés, essais, revenu estimé, conférences, « À traiter », état des services, dernières inscriptions.
- ✅ (11.2 livré) Utilisateurs : tableau avec fiche latérale (rôle expliqué, abonnement, accès offert, mot de passe, suspension, suppression).
- ✅ (11.3 livré) Paramètres par section, avec un tableau « quel moteur pour quelle langue » pour la traduction et des boutons Tester.
- Catégories : ajouter, renommer, ordonner, choisir l'icône.

**12. Parcours visiteur → abonné** (découpé en 5 pièces)
- ✅ 12.1 Accueil vitrine : bannière (conférences mises en avant / bannière personnalisée / texte), rangées Nouveautés et par catégorie, « Continuer à regarder ».
- ✅ 12.2 Vignettes interactives (style Prime Video) : la carte grossit au survol, aperçu vidéo après un court délai, informations affichées réglables depuis le back-office.
- ✅ 12.3 Fiche conférence : aperçu gratuit de 2 min, invitation à l'essai, conférences similaires.
- ✅ 12.4 Inscription courte, choix de la formule, page de bienvenue (langue des sous-titres, thèmes préférés).
- ✅ 12.5 Passage en revue mobile et arabe (de droite à gauche) sur tous les écrans visiteur.

### Phase B2 — Page conférence, séries et paiements (décidé le 13/10)

**13. Nouvelle page conférence** — ✅ livré (structure A : lecteur + colonne latérale)
- Lecteur large, titre, intervenant, actions (favoris, partage à la minute, sous-titres, mode audio), onglets **À propos · Chapitres · Transcription · Résumé · Mes notes**.
- Colonne « épisodes de la série / à suivre » (structure A) ou onglet Épisodes (structure B), « épisode suivant » automatique en fin de lecture.
- Version mobile en une colonne, droite-à-gauche inclus.

**14. Séries et saisons** (les deux structures au choix par série) — découpé en 5 pièces
- ✅ 14.1 Données et API : séries, saisons, épisodes, règle d'accès (série + épisode), contexte pour la fiche conférence.
- ✅ 14.2 Studio : créer et modifier une série, saisons, ajouter / ordonner les épisodes (glisser-déposer), accès par épisode, image de la série.
- ✅ 14.3 Page série publique et accueil : bannière, sélecteur de saison, liste d'épisodes, « Regarder / Reprendre », rangée « Séries ».
- ✅ 14.4 Page conférence : colonne latérale = épisodes de la série, « épisode suivant » à la fin de la lecture, badge « Saison 1 · Épisode 3 ».
- ✅ 14.5 Recherche, bibliothèque et « Continuer » : séries trouvables, reprise à l'épisode en cours.
- Modèle : **Série > Saisons > Épisodes** ou **Série > Épisodes** (sans saisons) ; une conférence peut rester isolée ou devenir un épisode (dans une seule série).
- **Accès au choix, sur les deux niveaux** : réglage par série **et** par épisode ; le réglage de l'épisode l'emporte (ex. épisode 1 gratuit, la suite premium).

**15. Paiements : carte bancaire et PayPal** — ✅ livré côté site (reste : activer PayPal dans Stripe et tester, voir README étape 15)
- Carte bancaire : déjà incluse dans le paiement Stripe actuel (Visa, Mastercard, CB, Apple Pay / Google Pay selon l'appareil).
- **PayPal** : via Stripe (compte français pris en charge, abonnements possibles, **peut nécessiter une validation de Stripe/PayPal** pour les paiements récurrents). À activer dans Stripe → Paramètres → Moyens de paiement, puis tester l'essai gratuit et le renouvellement avec PayPal.
- Côté site : mention des moyens de paiement sur la page des formules, vérification du webhook et de l'essai gratuit avec PayPal. Peu de code : l'essentiel est l'activation et les tests.

### Phase C — Plateforme d'apprentissage 360° (décidé le 13/10)

**Deux règles qui ne changent pas, quelles que soient les étapes :**
1. **Aucune citation ni aucune question n'est publiée sans relecture humaine.** L'IA ne produit jamais un hadith ni une parole de savant. Elle propose des questions **ancrées sur un passage précis de la conférence** (chapitre + minute), la bonne réponse étant justifiée par les mots de l'intervenant ; l'organisateur valide, corrige ou rejette dans le Studio.
2. **Le quiz de fin de vidéo est gratuit pour tout le monde**, visiteur non connecté compris. C'est la meilleure porte d'entrée vers l'inscription. Tout ce qui suit (révision, badges, courbe, attestation) demande un abonnement.

**Les deux formules**

| | Mejliss — 6,99 €/mois · 69,99 €/an | Mejliss Apprentissage — 9,99 €/mois · 99,99 €/an |
|---|---|---|
| Conférences premium, séries, sous-titres, transcription | ✔ | ✔ |
| Quiz de compréhension en fin de vidéo | ✔ (gratuit, même sans compte) | ✔ |
| Révision espacée (J+1, J+3, J+7, J+21), rappels quotidiens | — | ✔ |
| Score, badges, courbe d'apprentissage, attestation de suivi | — | ✔ |
| Ouvrages en PDF | — | ✔ (lien boutique visible par tous) |
| Espace Kids | ✔ visionnage + quiz de fin de vidéo, **1 profil enfant** | ✔ **jusqu'à 5 profils**, avec révision, badges, score et courbe |

Les deux tarifs annuels correspondent bien à « 2 mois offerts ». Techniquement, l'abonnement porte un palier et les fonctions d'apprentissage vérifient ce palier.

**24. Apprentissage (adultes)** — découpé en 5 pièces

- ✅ **24.1 Niveaux et prérequis**
  - Niveau de difficulté sur chaque conférence et chaque série : **débutant, intermédiaire, avancé**, choisi par l'organisateur (vide = tous niveaux).
  - **Prérequis** : une série peut déclarer une ou plusieurs séries à suivre avant elle (« Conseillé après : … »).
  - Badge de niveau sur les vignettes et les pages, filtre par niveau dans le catalogue et la recherche, rangée « Pour commencer » sur l'accueil.

- ✅ **24.2 Quiz : données et Studio** (la grosse étape)
  - Un quiz par conférence : questions à choix multiples, chacune rattachée à un **chapitre et à une minute**, avec l'explication et le passage source.
  - Génération automatique depuis la transcription (moteurs déjà configurés : Claude, Azure, DeepSeek), **jamais publiée telle quelle**.
  - Studio : **file de relecture** pour traiter le fonds existant par lots, écoute du passage source en un clic, valider / corriger / rejeter, et rédaction manuelle de questions.
  - Réglages : nombre de questions (3 à 10), seuil de réussite (70 % par défaut), quiz activé ou non **par conférence**, avec une valeur par défaut dans le back-office.

- ✅ **24.3 Passage du quiz (visiteur)**
  - Proposé à la fin de la vidéo (si activé) et accessible depuis un onglet « Quiz ».
  - Une question à la fois, correction immédiate avec l'explication et le lien « revoir le passage à 12:40 ».
  - Visiteur sans compte : résultat gardé 7 jours dans son navigateur, avec invitation à créer un compte pour le conserver.
  - **Navigation jamais bloquée** : un quiz non validé donne une pastille « À revoir » sur l'épisode, un bandeau discret au lancement de l'épisode suivant, et une carte « Quiz à rattraper » dans « Continuer à regarder ». C'est l'attestation de fin de cours qui exige tous les quiz validés.
  - Bouton « signaler cette question » → file de traitement dans le Studio.

- ✅ **24.4 Score, badges, courbe, attestation — et nouveau palier** (attestation = page publique vérifiable, imprimable en PDF)
  - Score par conférence, par thème et global, qui **s'érode doucement avec le temps** : la courbe redescend si l'on n'entretient pas, ce qui donne son sens à la révision.
  - Niveaux affichés : Découverte, Compréhension, Approfondissement, Maîtrise.
  - Badges : premiers pas, série terminée, thème maîtrisé, régularité…
  - Page « Ma progression » : courbe (instantané quotidien du score), points forts et points faibles par thème, recommandations de conférences.
  - **Attestation de suivi** en PDF à la fin d'un cours, tous quiz validés. Formulation volontairement neutre : une attestation de suivi, ni diplôme ni ijâza.
  - Création du palier **Apprentissage** dans Stripe, règles d'accès, page Abonnement à deux colonnes.

- ✅ **24.5 Révision espacée et rappels quotidiens** (révision = refaire le quiz entier ; désinscription par case dans Mon apprentissage — lien « un clic » dans l'e-mail et séance courte ciblée sur les questions ratées : à reprendre plus tard)
  - Planification **J+1, J+3, J+7, J+21** après un quiz réussi, resserrée sur les questions ratées.
  - File de révision : « 5 questions à réviser aujourd'hui », deux minutes.
  - **Bibliothèque de rappels** dans le Studio : soit un passage extrait mot pour mot d'une de vos conférences (avec le lien vers la minute), soit une citation saisie à la main (auteur, source, recueil, numéro, degré d'authenticité, langue) et marquée « validée ». **Rien de généré par l'IA.**
  - Carte « Rappel du jour » sur l'accueil, e-mail quotidien avec désinscription en un clic, fréquence réglable.

- ✅ **24.6 Rappels indépendants des quiz + citations automatiques** (versets du Coran et hadiths importés d'un corpus public ; l'IA choisit des références dans une liste fermée, le texte affiché est toujours celui de la source ; citation du jour sur l'accueil ; Studio → Rappels)

**25. Ouvrages et boutique** ✅ (filigrane : e-mail + date en pied de page, diagonale et métadonnées)
- Fiche ouvrage : titre, auteur, présentation, couverture, langues disponibles.
- Pour chaque langue : un fichier **PDF** à télécharger **ou** un ou plusieurs **liens boutique** (selon le pays ou le revendeur, liens d'affiliation à mettre en place par Epok).
- Case **« droits confirmés »** obligatoire avant de diffuser un PDF (même principe que pour les vidéos YouTube).
- Téléchargement réservé au palier Apprentissage, **filigrane portant l'adresse e-mail de l'abonné et la date**, lien de téléchargement à durée limitée.
- Rattachement à une conférence et/ou à une série ; bloc « L'ouvrage étudié » sur la page conférence ; page « Ouvrages » publique (bonne pour Google).

**26. Mejliss TV Kids** — découpé en trois parties
- ✅ **26.1 Profils enfants et espace verrouillé** : profils sous le compte du parent (prénom, avatar, tranche d'âge **3-6, 7-10, 11-14**) sans adresse e-mail propre ; sélecteur « Qui regarde ? » ; code parental (haché, blocage après 5 erreurs) pour sortir ; jeton « enfant » refusé partout ailleurs par l'API ; catalogue Kids par tranche d'âge marqué dans le Studio ; reprise de lecture propre à chaque enfant.
- ✅ **26.2 Quiz, étoiles et badges enfants** : quiz de 5 questions (réponses jamais envoyées avant la correction), 1 à 3 étoiles, messages toujours encourageants, correction douce ; avec Apprentissage : 7 badges et révision enfant J+1 / J+3 / J+7 (« À rejouer aujourd'hui ») ; aucun classement entre enfants.
- ✅ **26.3 Contrôle parental** : durée quotidienne par enfant (le serveur mesure le temps lui-même), catalogue « tout sauf ce que je bloque » ou « seulement ma sélection », rapport de progression par enfant (7 ou 30 jours) et e-mail hebdomadaire au parent ; aucun classement ni comparaison entre enfants.
- ✅ **26.4 Identité visuelle Kids et bande d'accueil** : thème « nuit étoilée » coloré (lettres Kids multicolores, quatre étapes numérotées Je regarde / Je fais le quiz / Je progresse / Je retiens durablement, cadres de couleur), bandeau sur la page des parents et sur l'accueil de l'enfant, et bande « Espace Kids » avec les dernières vidéos sur la page d'accueil du site.
- ✅ **26.5 Classement** : sous-catégories (Coran › Lecture…), catégorie principale + 2 autres, plusieurs tranches d'âge Kids par conférence, option « visible dans le catalogue des adultes ».
- ✅ **26.6 Refonte de l'interface** : en-tête allégé et menu du compte (Gestion séparée), menu latéral mobile, recherche en panneau central (loupe), bande Kids fine sous les nouveautés, citation compacte, en-tête et bannière Kids colorés, « Salam 'Aleykoum ».


### Phase C2 — Faire venir et garder les abonnés

**16. Référencement Google** — découpé en deux parties
- ✅ **16.1 Bases techniques** : titre / description / aperçu de partage / adresse canonique pour chaque conférence et série, données structurées `VideoObject` (conférences) et `TVSeries` (séries), titre et description présents dans le HTML dès le premier octet, `sitemap.xml`, `robots.txt`, vignettes à adresse stable, espaces privés en `noindex`. Le partage « à la minute » existe déjà (étape 13).
- ✅ **27 Confort d'édition et d'usage** : modification des conférences en lot dans le Studio, quiz affiché sur le lecteur (et non plus en dessous), page vidéo Kids complète (infos, carte « Teste-toi », « De quoi ça parle ? », « Et ensuite ? »).
- ✅ **17a Vitesse de lecture + mode audio** (livré). ✅ **17b marque-pages et notes personnelles** retrouvés dans Ma bibliothèque (livré).
- ✅ **16.2a/c URL lisibles + chapitres et extrait dans le HTML** (livré). ✅ **16.2b pages intervenants** (livré). 16.2d versions linguistiques (hreflang) reste à décider. Détail d'origine :
- 🧪 **Doublage — étape 0 (test de voix et mesures)** : banc d'essai jetable `dubbing/etape0/` (Chatterbox, CPU) : voix française, voix clonée d'Epok avec consentement daté obligatoire, calage ×1,35 max, original à 15 %, phrases `#` jamais synthétisées, rapport chiffré. Mesure réelle (16/10) : voix clonée ressemblante, mais RTF 34 sur le VPS (trop lent). **Étape 0 bis** : Chatterbox réglé, Piper, Kokoro, conversion vers la voix d'Epok. Rien n'est branché au site. Chaîne testée avec un faux moteur ; **modèle réel non testé** (à mesurer sur le VPS). Ensuite : décision sur le moteur, puis S1.
- ✅ **Étape S1 — module « Doublage français »** : module `dubbing` activable (Admin → Modules), Studio → Audio et doublage (conférences, réglages par défaut, bibliothèque de voix avec consentement daté, langue d'écoute), fiche d'une conférence selon la maquette (voix, curseurs, piste estimée, segments, phrases `#` gardées en voix d'origine), estimation du temps de calcul, suivi de la langue d'écoute. Aucune voix générée : boutons désactivés jusqu'au moteur. Suite : D1a (service de doublage : Piper chargé en mémoire, conversion par blocs, écoute de 60 s, file d'attente de nuit).
- ✅ **Étape D1a — service de doublage** : service `dubbing/` (Piper en mémoire, calage, conversion par blocs vers la voix cible, mélange, fichiers AAC), file d'attente (écoute de 60 s tout de suite, doublage complet la nuit), signe de vie, annulation, reprise après arrêt ; Studio : boutons actifs, progression, lecteurs, état de chaque phrase, vitesse mesurée reprise par l'estimation. Suite : D1b (relecture, marquage voix d'origine, glossaire, contrôle qualité), puis D2 (lecteur version française).
- ✅ **Étape D2 — version française dans le lecteur** : carte « Langue de l'audio » (version française / voix d'origine, mode audio seul), mention sur la vidéo, piste française jouée en phase avec la vidéo envoyée (vidéo coupée) ou par-dessus YouTube / Vimeo / archive.org (son baissé), « Demander la version française » pour les abonnés avec e-mail quand elle est prête, colonne « Demandes » au Studio, langue écoutée comptée. Suite : D1b (relecture, marquage voix d'origine, glossaire, contrôle qualité).
- ✅ **Étape D1b — relecture avant doublage** : tableau des phrases modifiable (correction qui vaut aussi pour les sous-titres, case « Voix d'origine » à la place du « # », « Accepter tel quel » pour les phrases à revoir, colonne Prononciation), validation de la relecture (qui, quand, « à refaire » si le texte change, doublage complet bloqué tant qu'elle n'est pas faite — réglable), glossaire de prononciation commun à tout le site (onglet Glossaire, essai « la voix lira »), service 0.3.0. Suite : S2 (stockage et archivage), S3 (finitions du Studio), E0 (prototype de l'éditeur).
- ✅ **Étape S2 — stockage et archivage** : module « Stockage et archivage » (Studio → Paramètres) : espace Garage, fournisseur au choix (PlanetHoster SFTP par défaut, S3, WebDAV, aucun) avec rclone, identifiants chiffrés, « Tester la connexion », fichier d'essai archivé puis restauré, chiffrement facultatif, règles automatiques (pistes audio de travail du doublage après 30 jours, seuil d'alerte, capacité), restauration en un clic (aussi depuis la fiche doublage). Suite : S3 (tableau de bord, contenus, activité), E0 (prototype de l'éditeur).
- ✅ **Étape S3 — tableau de bord, contenus, activité** : tableau de bord selon la maquette (dernière conférence, données de la chaîne, production en cours, à faire, espace de stockage), encart « Stockage » et pastille « Activité » dans le menu, Contenus avec le parcours de production en 7 étapes, langue AR → FR, visibilité, vues et filtres À doubler / À relire / Publiées, Activité avec pause, reprise, priorité, pause générale des tâches lourdes et plage horaire respectées par le worker, le transcripteur, le traducteur et le service de doublage. Suite : E0 (prototype de l'éditeur, porte de décision).
- ✅ **Étape E0 — prototype du moteur de rendu (porte de décision)** : prototype jetable `studio-proto/e0/` (montage JSON → une commande FFmpeg : coupes, fondus, logo, bandeaux, sous-titres recalés, voix française et musique avec ducking, volume normalisé, aperçu 360p), rapport de choix, constat Garage : l'original envoyé est conservé. Mesure VPS (4 fils) : aperçu RTF 0,29, 1080p RTF 0,85 (≈ 51 min par heure). **Décision d'Epok du 17/10/2026 : FFmpeg piloté par notre code**, temps de rendu correct, pas de Remotion (MLT en plan B).
- ✅ **Étape E1 — éditeur de montage, timeline multipiste** : module `editor` (0.1.0, inactif par défaut) ; Studio → Éditeur (montages, conférences à monter) ; éditeur plein écran selon la maquette (6 pistes : vidéo, voix d'origine, voix française, musique, titres et logo, sous-titres ; pistes liées qui suivent les coupes) ; couper, supprimer un passage, déplacer, raccourcir, aimant, zoom, annuler / rétablir (200 gestes), raccourcis clavier ; aperçu 360p dans le navigateur ; sauvegarde automatique ; versions (automatiques, nommées, retour en arrière) ; verrou (un seul éditeur, les autres en lecture seule, reprise par l'administrateur au journal d'audit) ; étape « Montée » de Studio → Contenus. Ordinateur seulement (≥ 1024 px). Déploiement : API puis web, puis activer le module. Suite : E2 (audio pro), E3 (habillage), E4 (rendu et remplacement), E5 (montage par la transcription, extraits 9:16).
- ✅ **Étape E2 — éditeur de montage, audio pro** : volumes, voix d'origine coupée, fondus aux raccords, réduction du bruit (écoute de 10 s avant / après), voix française liée (utilisée ou non, volume, voix d'origine sous la voix française en %, fondu), musiques de fond (bibliothèque importée par l'administrateur, déplacer, raccourcir, boucle, fondus, baisse automatique sous la voix), niveau sonore homogène (LUFS visés) ; formes d'onde et niveau mesuré par FFmpeg dans l'API (file visible dans Studio → Activité), courbe du volume sur la timeline ; aperçu qui joue le mixage. Module `editor` 0.2.0 (migration editor/002_audio.sql), doublage 0.7.0, FFmpeg dans l'image de l'API. Registre : points 1, 2 et 4 réglés. Déploiement : API puis web.
- ✅ **Étape E3 — éditeur de montage, habillage** : titres et bandeaux (variables `{titre}`, `{intervenant}`), logo (bibliothèque ou image de la chaîne), écrans d'ouverture et de fin, transitions (coupe, fondu au noir / blanc), sous-titres incrustés (arabe compris), modèles par chaîne ou pour toutes les chaînes, « Voir l'image finale » calculée par FFmpeg. Module `editor` 0.3.0 (migration editor/003_dress.sql). Registre : versions automatiques qui ignoraient son et habillage, réglé. Déploiement : API puis web. Suite : E4 (rendu et remplacement de la vidéo), E5 (montage par la transcription, extraits 9:16).
- ✅ **Étape E4a — éditeur de montage, rendu de la vidéo** : bouton « Rendre la vidéo » (aperçu rapide 640×360 ou rendu final à la qualité de la source, H.264/AAC, niveau sonore en deux passes) ; plan de rendu préparé par l'API (plan.js) et calculé par le worker (render.js) : coupes, voix d'origine (fondus aux raccords, réduction du bruit, baisse sous la voix française), voix française, musiques, titres, logo, écrans, fondus au noir / blanc, sous-titres incrustés ; progression, regarder, télécharger, annuler, effacer, 3 rendus gardés ; Studio → Activité (tâche lourde). Module `editor` 0.4.0 (migration editor/004_render.sql), `dubbing` 0.7.1, worker à redéployer. Registre : pause des analyses du son (file « editor ») réglée.
- ✅ **Étape E4b — remplacement de la vidéo publiée** : écran avant / après (maquette écran 5), préparation de la nouvelle version par le worker (hls/<id>/r/<n>/), bascule dès qu'elle est prête (choix d'Epok) avec carte du temps : sous-titres de toutes les langues, chapitres, quiz / actions / rappels (passage coupé : à revoir), notes et reprises recalés ; nouvelle transcription puis traductions et résumés (sauf « Conserver mes corrections ») ; anciens spectateurs servis 6 h (v=) ; doublage retiré, montage remis à zéro ; original gardé N jours puis archivé ; « Restaurer l'original » (même depuis les archives). Registre : point 3 réglé. Modules editor 0.5.0, dubbing 0.8.0, storage 0.3.0, migration 056 du socle. Déploiement : API, web, worker, dubbing.
- ✅ **Étape E5a — montage par le texte** : onglet « Texte » de l'éditeur (colonne élargie) : transcription mot à mot dans l'ordre de la vidéo, clic = la vidéo y va, sélection à la souris ou Maj + clic, « Couper la sélection » / Suppr retire le passage, mots barrés, « Rétablir », Ctrl+Z, recherche (arabe sans voyelles), traduction coupée phrase par phrase. Whisper horodate désormais chaque mot (réglage « Horodater chaque mot », table `transcript_words`, migration 057) ; place estimée pour les conférences plus anciennes. Module editor 0.6.0. Registre : point 23 réglé, points 24 (décision) et 25 (essai réel, étape F). Déploiement : API, web, transcriber.
- ✅ **Étape E5b — extraits courts 9:16** : page « Extraits 9:16 » (bouton dans l'éditeur) : passage (secondes ou clic dans le texte), cadre vertical glissable avec aperçu téléphone, titre, sous-titres courts de 5 mots (mots horodatés E5a), voix française en option, enregistrement automatique, rendu 360×640 ou 1080×1920 (−14 LUFS) par le worker, téléchargement MP4 ; jamais utilisable pour remplacer la vidéo publiée. Module editor 0.7.0, migration `006_shorts`. Registre : points 26 et 27 (essais réels, étape F). Déploiement : API, web, worker.
- ✅ **Étape E5c — « Préciser la place des mots »** : bouton dans l'onglet Texte ; le service de transcription réécoute l'audio et note le moment exact de chaque mot du texte existant (texte et traductions inchangés, phrases non retrouvées laissées telles quelles). Migration `058_word_align`, module editor 0.7.1. Registre : point 24 réglé, point 28 (non visible dans Activité). Déploiement : API, web, transcriber.
- ✅ **Étape D3a — banc d'essai des nouvelles voix** : recherche Voicebox / Qwen3-TTS / Chatterbox (licences MIT et Apache 2.0, français, vitesse sans carte graphique) ; banc `dubbing/d3bench` qui compare, pour chaque échantillon fait dans Voicebox (femme, fille, garçon, autres hommes), la méthode actuelle (Tom + conversion) et Qwen3-TTS (clonage direct). À lancer sur le VPS par Epok, puis écoute. Registre : point 29.
- ✅ **Complément (20/10) — téléchargement des sous-titres** : bouton « Télécharger les sous-titres (.vtt) » dans Studio → Contenu → Transcription (langue affichée, version enregistrée) ; route API `GET /talks/:id/studio/subs/<langue>.vtt` réservée à l'organisateur de la conférence (ou à l'admin). Sert aussi d'entrée au banc d'essai du doublage. Déploiement : API puis web.
- ✅ **Préparation de l'étape F (20/10)** : liste de vérification à cocher sur le VPS, `docs/ETAPE-F-VERIFICATIONS.md` (E4a à E5c, avec les commandes).
- ✅ **Étape E5d — le cadre vertical suit le visage** (20/10) : case « Le cadre suit le visage » sur chaque extrait 9:16 ; le service de transcription repère le visage le plus grand et le plus présent (YuNet, sur processeur) et calcule une trajectoire douce ; corrections à la main (on glisse le cadre en pause : correction de 3 s) ; rendu et aperçu suivent la trajectoire. Migration `059_face_track`, module editor 0.8.0. Registre : point 27 réglé, points 30 à 33. Déploiement : API, web, transcriber.
- ⏳ **Étape D3b** (après l'écoute) : intégrer la méthode choisie au service de doublage (nouvelles voix) ; puis **D3c** : détection automatique des intervenants ; puis **étape F** (finitions + essais réels sur le VPS de E4 à E5c).
- ⏳ **Étape D3 — voix variées et intervenants** (à venir) : ajouter des voix de femmes, d'enfants et de nouvelles voix d'homme pour varier selon les contenus, puis détection automatique des intervenants. À étudier à ce moment-là : **Voicebox** (voicebox.sh, studio local open source ; moteurs Qwen3-TTS, Chatterbox Multilingual…) pour générer des échantillons de voix (déjà utilisables aujourd'hui comme « voix cible » dans Studio → Audio et doublage → Voix) ou comme voix de base ; vérifier le français, la licence de chaque moteur et la vitesse sans carte graphique sur le VPS.
- 16.2 **Contenu et URL** : URL lisibles (`/conferences/la-patience-dans-l-epreuve`, anciennes adresses redirigées), chapitres et extrait de transcription affichés dans le HTML des conférences gratuites, **page par intervenant** (présentation, toutes ses conférences et séries), versions linguistiques (`hreflang`, demande une URL par langue : à décider avec vous).

**17. Confort de lecture**
- **Mode audio** : écoute écran éteint, comme un podcast.
- Vitesse de lecture (1×, 1,25×, 1,5×, 2×).
- Marque-pages et notes personnelles sur un passage de la transcription, retrouvés dans Ma bibliothèque.

**18. Mesure d'audience et statistiques** — *fait (README, étape 18) ; restent Umami (optionnel) et la conversion aperçu → essai*
- Umami hébergé sur le VPS (sans cookie publicitaire).
- Statistiques internes : vues, temps de visionnage, taux de fin, conférences et intervenants les plus regardés, conversion de l'aperçu vers l'essai.
- Tableau de bord admin et statistiques par organisateur dans le Studio.

**19. Collections et listes** (les séries sont dans l'étape 14) — *fait*
- Collections éditoriales (par l'équipe) : cycles, séries d'un même intervenant, thèmes du moment.
- Listes personnelles des abonnés, partageables.

**20. Modération** — *fait (rôle « modérateur » au lieu de « relecteur »)*
- Rôle **relecteur** : les conférences des organisateurs externes sont validées avant d'être en ligne.
- Signalement d'un contenu par les spectateurs, avec une file de traitement dans le back-office.
- Journal des actions des admins (qui a modifié quoi).

**21. Notifications et cadeaux** — *fait*
- E-mails : nouvelles conférences des intervenants suivis, sélection de la semaine, avec désinscription en un clic.
- **Abonnement à offrir** : carte cadeau (1, 3 ou 12 mois) payée par Stripe, code à activer.

### Phase C bis — Du savoir à l'action (décidée avec Epok le 14/10/2026, passe avant 20 à 23)

**Principe** : « l'Islam se vit au quotidien ». Une conférence ne s'arrête pas au quiz : elle débouche sur un acte, suivi dans l'espace Apprentissage, puis sur un bilan personnel régulier. Boucle : **comprendre** (vidéo + quiz) → **choisir une action** → **s'engager** (intention, échéance) → **faire le point** chaque semaine → **revenir** (rappel du vendredi).

Décisions prises : (1) les propositions d'action sont **générées par l'IA puis validées** par l'organisateur de la conférence, un modérateur ou un administrateur (rien n'est publié sans validation) ; (2) l'écran « Et maintenant, que faire ? » est **visible par tous**, le suivi des engagements, le bilan personnel et les rappels sont **réservés à Apprentissage** ; (3) rappel hebdomadaire **le vendredi** ; (4) base de thèmes inspirée de l'*Ihyâ' 'ulûm ad-dîn* d'al-Ghazâlî (qualités et défauts), proposée dans `docs/themes-tazkiya-base.md`, à faire relire.

Règles transversales :
- **Données très sensibles** (pratique religieuse, défauts personnels) : consentement explicite au premier usage (RGPD, convictions religieuses), contenu **chiffré en base** (clé dédiée `PRACTICE_KEY`, distincte de `SETTINGS_KEY`), **jamais** visible par un administrateur, jamais dans les statistiques ni les exports de l'étape 18, **export et suppression en un clic**, mention dans la page Confidentialité.
- **Pas de score, de série de jours, de classement ni de badge** dans le bilan personnel (risque de culpabilité et d'ostentation). États : *à faire / en cours / fait / pas encore*, et pour le bilan *réussi / en progrès / pas encore*. Les étoiles et badges restent réservés à Kids.
- **L'IA ne rédige jamais de texte religieux** : elle propose des idées de mise en pratique ; les références (verset, hadith) viennent du corpus déjà importé (étape 25), comme pour les citations. Chaque proposition affiche : « Idée de mise en pratique, pas un avis religieux. »
- Le rôle **modérateur** arrive avec l'étape 20 ; d'ici là, la validation est faite par l'organisateur (ses conférences) et l'administrateur.

**29. Mise en pratique (après la vidéo et le quiz)** — ✅ fait (README, étape 29)
- *29.1 Propositions d'action* : génération par l'IA à partir de la transcription, du résumé et des points clés (même chaîne que le quiz : brouillon → relecture → approuvé) ; 3 à 5 propositions par conférence en trois tailles (● petit pas, ●● moyen, ●●● ambitieux), avec référence facultative du corpus ; file de validation dans le Studio (organisateur) et dans l'administration ; modification, rejet, ajout manuel.
- *29.2 Écran « Et maintenant, que faire ? »* : affiché à la fin du quiz (ou à la fin de la vidéo s'il n'y a pas de quiz) et en bas de la page de la conférence ; **visible par tous**. Le lecteur choisit une proposition ou écrit la sienne.
- *29.3 Mes engagements* (Apprentissage) : intention (niyya) facultative, échéance (aujourd'hui, cette semaine, ce mois-ci), état *à faire / en cours / fait / pas encore*, note privée ; liste dans l'espace Apprentissage, regroupée par conférence et par thème. Sans abonnement Apprentissage : la proposition s'affiche et peut être copiée, l'enregistrement est proposé en abonnement.
- Tables : `practice_suggestions` (talk_id, texte par langue, taille, origine ia/manuelle, statut brouillon/approuvé/rejeté, validé par, référence), `practice_commitments` (user_id, suggestion_id ou texte libre chiffré, talk_id, intention chiffrée, échéance, état, note chiffrée, dates).
- Tests : droits (qui valide, qui voit quoi), jamais de proposition non validée côté public, chiffrement des champs, isolation entre utilisateurs, suppression en cascade avec le compte.

**30. Bilan personnel — *Tazkiyat an-nafs* (Apprentissage)** — ✅ fait (README, étape 30). Écarts par rapport à la spec : l'e-mail hebdomadaire ne liste pas le texte des engagements ni des objectifs (chiffres et lien seulement, un e-mail n'étant pas chiffré) ; le choix de thèmes dans la base est désactivé par défaut tant qu'elle n'est pas relue (réglage « Proposer la base de thèmes »).
- *30.1 Mes objectifs* : deux listes tenues par la personne, **qualités à cultiver** et **défauts à corriger** ; on les choisit dans la base de thèmes ou on les écrit soi-même ; une personne peut en archiver ; aucun maximum arbitraire mais une limite raisonnable (20 actifs).
- *30.2 Bilan de la semaine* : pour chaque objectif, *réussi / en progrès / pas encore* + note facultative ; historique des 4 à 8 dernières semaines sous forme de petite frise (couleurs douces, aucun total ni pourcentage « de réussite ») ; possibilité de relier un objectif à un engagement de l'étape 29.
- *30.3 Rappel du vendredi* : un **seul** e-mail hebdomadaire (jour par défaut : vendredi, réglable ; heure réglable dans Administration → Paramètres, 17 h par défaut) listant les engagements en cours et le bilan à faire, avec un lien direct ; désactivable par chacun ; réutilise l'envoi d'e-mails de l'étape 9 et la boucle de l'e-mail de révision. Sur l'application Android (étape 22) : notification à la place de l'e-mail.
- *30.4 Confidentialité* : consentement au premier usage, export (JSON et CSV) et suppression complète en un clic, mention légale mise à jour.
- Tables : `self_goals` (user_id, nature qualité/défaut, thème facultatif, intitulé chiffré, dates, archivé), `self_checkins` (goal_id, semaine, état, note chiffrée ; unique par objectif et semaine) ; colonnes `users.practice_consent_at`, `users.practice_email`, `users.practice_weekday`.
- Tests : isolation totale entre comptes, un administrateur ne lit jamais le contenu, e-mail du vendredi (jour, heure, désinscription, une seule fois par semaine), export et suppression, absence de toute donnée dans `/admin/stats`.

**31. Thèmes, parcours et évolution** — *fait (31.1 à 31.3 ; 31.4 reste à faire)*
- *31.1 Bibliothèque de thèmes* : import de la base `docs/themes-tazkiya-base.md` (qualités, défauts, thèmes d'action) une fois relue ; page par thème avec description, petits pas et **conférences du catalogue associées** (par étiquette posée par l'organisateur ou par catégorie) ; on peut « ajouter à mes objectifs » ou « m'engager » depuis une conférence.
- *31.2 Mon évolution* (Apprentissage) : tableau personnel qui rapproche, **par thème**, ce qui a été appris (conférences vues, quiz réussis) et ce qui est mis en pratique (engagements faits, objectifs en progrès) ; vue mensuelle ; aucun partage public, aucune comparaison avec d'autres personnes.
- *31.3 Retour aux organisateurs* : chiffres **anonymes et agrégés** (par exemple « 38 personnes se sont engagées après cette conférence »), affichés seulement au-delà de 5 personnes ; aucun contenu individuel. Ajouté à l'onglet Statistiques de l'étape 18.
- *31.4 Plus tard* : version **Kids** (actions du jour validées par le parent, étoiles), notifications push (Android), partage volontaire d'un engagement avec un proche de confiance.

### Phase D — Au-delà du site

**22. Applications** (décision d'Epok du 20/10 : après l'étape F, dans cet ordre)
- *22a — Site installable (PWA)* : icône sur l'écran d'accueil (téléphone, tablette, ordinateur), ouverture en plein écran, page « hors connexion ». Petite étape. Limites sur iPhone : pas de téléchargement hors ligne fiable des vidéos, notifications limitées.
- *22b — Application Android + iPhone/iPad* en **React Native (Expo)**, un seul code pour les deux (choix fait plutôt que Kotlin + Swift pour ne maintenir qu'une application ; l'application iPhone est fabriquée et envoyée sur l'App Store par les serveurs d'Expo, sans Mac). Lecteur vidéo du téléphone (HLS), plein écran, image dans l'image, son écran éteint (mode audio), reprise synchronisée avec le site, **téléchargement hors ligne**, notifications, espace Kids, **diffusion vers la télé (Chromecast et AirPlay)**. Branchée sur l'API actuelle.
  **Décisions d'Epok (20/10)** : (1) le paiement se fait **uniquement sur le site** (l'application sert à se connecter et regarder, aucun achat dedans) ; (2) l'application s'installe **depuis le site** (page « Télécharger l'application »), pas depuis les magasins.
  Conséquences (vérifiées le 20/10, à revérifier au moment de l'étape) :
  - Android : fichier APK téléchargé depuis le site ; l'application vérifie elle-même ses mises à jour et propose la nouvelle version. Google exige l'enregistrement des développeurs, même hors Play Store : Brésil, Indonésie, Singapour et Thaïlande depuis le 30/09/2026, partout en 2027 ; une application non enregistrée reste installable par un parcours « avancé » (attente de 24 h). → Epok devra enregistrer son identité de développeur chez Google (sans publier sur le Play Store).
  - iPhone / iPad : une installation depuis un site n'est possible qu'en Europe (« Web Distribution » d'Apple, iOS 17.5 ou plus), avec des conditions d'accès (par exemple 2 ans d'adhésion au programme développeur et plus d'un million d'installations, ou une des autres garanties financières demandées par Apple), la notarisation par Apple et une commission de 5 % sur les transactions. Hors de portée au départ. → Décision à prendre par Epok : version installable du site (PWA, ajoutée à l'écran d'accueil depuis Safari) ou App Store (paiement toujours sur le site).
  - Android TV : installation depuis un site possible mais peu pratique sur une télé (application « Downloader » et un code). → À décider avec Epok au moment de 22c.
  **Décision d'Epok (20/10, 20 h 57)** : rien n'est décidé pour les magasins (App Store, Play Store) pour le moment. **Premiers essais hors magasins** : Android avec le fichier APK téléchargé depuis le site ; iPhone avec la version installable du site (PWA), seule voie hors App Store sans compte développeur Apple.
- *22c — Android TV / Google TV* : même base de code, navigation à la télécommande, lecture, reprise.
- *22d — Apple TV* : seulement si la demande est là (même base de code) ; Apple TV ne s'installe que par l'App Store.
- Plus tard, si besoin : applications Samsung (Tizen) et LG (webOS), chacune à part.

**23. Diffusion à grande échelle** (déclencheur : bande passante du VPS proche de la limite)
- CDN pour les vidéos (par exemple Bunny), avec les jetons d'accès premium conservés.
- Si besoin, conversion et transcription sur une machine séparée.

### Phase E — Reportée à la fin

**8. Socle technique et sécurité** (à faire avant un trafic important)
- Sauvegardes automatiques chaque nuit : base PostgreSQL (`pg_dump`) et vidéos Garage, avec rotation (7 jours, 4 semaines, 6 mois), copie hors du VPS et **test de restauration** documenté.
- Surveillance avec Uptime Kuma : alerte (e-mail ou téléphone) si un service tombe, si un conteneur redémarre en boucle ou si le disque dépasse 80 %.
- Réseau Docker dédié `mejliss` entre l'API, Meilisearch et les services : plus de dépendance à une adresse IP qui change.
- Rotation des secrets : mot de passe de la base (apparu dans une capture) et `GARAGE_RPC_SECRET`.

## Idées mises de côté (à étudier plus tard, pas planifiées)
- **Vignettes interactives style plateforme de streaming** (inspiration : captures de Prime Video fournies par Epok) : au survol, la carte grossit ; si la souris reste dessus, un **aperçu vidéo** démarre dans la carte, avec les infos (titre, intervenant, durée, catégorie, langue, accès, note…). **Toutes les informations affichées sur la carte sont paramétrables** (Administration → Paramètres : choisir lesquelles apparaissent, délai avant l'aperçu, aperçu activé ou non). À prévoir : sur mobile (pas de survol), un appui long ou un bouton ; respect de « réduire les animations » ; pas d'aperçu pour les conférences premium non accessibles au visiteur sans l'accord prévu. À rapprocher de l'étape 12 (accueil vitrine).
- **Haut du site avec bannière photo / vidéo** : grande bannière en tête d'accueil (conférence vedette en image ou en vidéo muette, titre, boutons « Regarder » et « Plus d'infos », points de navigation entre plusieurs vedettes), choisie et programmable depuis le Studio. À rapprocher de l'étape 12 (accueil vitrine).

## Suggestions ajoutées (à valider, non planifiées)
- **Page intervenant** (déjà dans « Référencement ») avec ses séries, à rapprocher de l'étape 14.
- *(Le quiz sur la vidéo, les cours par niveau et le certificat de progression sont devenus les étapes 24 à 26.)*
- **Reprise automatique** : « Continuer » mène à la bonne minute et au bon épisode.
- **Cercle de sous-titres** : traduction à la demande d'une langue manquante par un abonné (file d'attente côté Studio).
- **Liste de lecture « À regarder plus tard »** distincte des favoris.
- **Essai sans carte** (option Stripe) pour réduire la friction à l'inscription.
- **Paiement local** : Apple Pay / Google Pay (inclus avec la carte), virement SEPA, ou autres moyens selon ta clientèle.
- **Pays et langues** : page d'accueil et e-mails traduits (déjà fr/en/ar) ; ajout du turc, de l'indonésien ou de l'ourdou si la clientèle le justifie.

## Ordre de travail retenu

Socle no-code en cours : I1 (apparence), I2 (textes) et I3 (pages en blocs) et H (accueil des membres en blocs) I4 (en-tête, menus, pied de page) I5 (mode édition sur la page) M1, M2 (toutes les fonctions en modules), M3a (socle API indépendant) et M3b (site web modulaire) faits ; suite : vérification finale globale, module Studio (autre session) à intégrer. Fait : 24 à 28, 28b (CSP), 18 (statistiques), 29 (mise en pratique), 30 (bilan personnel) 31 (thèmes, évolution), 20 (modération), 19 (collections, listes) 21 (notifications, cartes cadeaux) A (fonctions activables/désactivables) B (menu latéral et onglets) E1 (vitrine visiteur) et C (chaînes). **Suite : 22** (applications Android), 23 (CDN), 16.2d (hreflang). L'étape 8 (sauvegardes, surveillance) reste en dernier, avant un trafic important. Refonte complète de TriMaint : projet séparé, à planifier après Mejliss.

## Rappels
- **Problèmes à régler** : registre `docs/PROBLEMES-A-REGLER.md`, relu et mis à jour à chaque « go » (règle d'Epok du 17/10/2026).
- TriMaint (port 7001) n'est jamais touché.
- Après chaque redéploiement : `/root/apply-limits.sh`, puis vérifier le port nginx de l'API (7000).
- Les clés ne passent jamais par un chat : DockPanel ou Admin → Paramètres uniquement.


## Correctif 20/10 — aperçu de l'éditeur
- L'aperçu 360p (éditeur et page Shorts) utilise maintenant hls.js d'abord ; la lecture native du navigateur n'est qu'un secours (les Chrome récents l'annoncent mais échouent sur nos segments fMP4). Fichiers : `web/modules/editor/Preview.js`, `ShortsPage.js`. À confirmer sur le VPS avec arab1.


## Étape D3b (20/10) — voix de synthèse et catégories
- Méthode actuelle gardée (Piper + ChatterboxVC) ; Qwen abandonné. Module `dubbing` 0.9.0, migration `005_synthetic_voices.sql`. Case « Voix de synthèse » (sans consentement), filtre par catégorie, choix de la voix de conversion par catégorie avec écoute. Reste D3c (détection automatique des intervenants), puis E6, puis le plan du 20/10 (fiche vidéo, chaînes, Kids catalogue, Shorts, Créateur), puis F.


## Étape E6a (20/10) — timeline lisible et zoom
- Bandeau `.banner` corrigé, pistes colorées, titres sur lignes séparées, logo sur sa ligne, zoom frise (boutons, Ctrl + molette, jusqu'à 5 s) et aperçu (150/200 %). Reste E6b (placer sur la vidéo), E6c (format et qualité), puis fiche vidéo, chaînes, Kids catalogue, Shorts, Créateur, D3c (+ hauteur de voix), F.


## Étape E6b (20/10) — placer les éléments sur la vidéo
- Titres, bandeaux, logo, sous-titres glissés à la souris (aimant, zone de sécurité, flèches, Ctrl+Z), positions en % de l'image respectées par le rendu et l'image finale. Module editor 0.9.0. Reste E6c (format et qualité du rendu).


## Étape E6c (20/10) — format et qualité du rendu
- 16:9 / 9:16 / 1:1 (fond flouté ou recadrage), qualité 360 / 720 / 1080 plafonnée à la source. E6 terminée. Suite proposée : fiche vidéo allégée (2 maquettes), chaînes riches + multi-chaînes, Kids catalogue, Shorts publics, Créateur, D3c (+ hauteur de voix), F.


## Fiche vidéo B (20/10)
- Proposition B choisie et codée (bandeau, 5 actions, menu Plus, carte Apprendre, À suivre en vignettes). Suite : chaînes riches + multi-chaînes, Kids catalogue, Shorts publics, Créateur, D3c, F.
- Ajustements (20/10) : réglages de lecture (vitesse, écoute sans l'image) sur le lecteur ; onglet Résumé ouvert par défaut ; « Chapitres et extrait » au-dessus de « À suivre » ; fiche sans débordement à 390 px.

## Chaînes riches + multi-chaînes (20/10)
- Migration 060 : champs riches, équipe d'éditeurs, création de chaînes vides, sélecteur de chaîne facultatif (conférence, import, série). Suite : Kids catalogue, Shorts publics, Créateur, D3c, F.

## Kids catalogue (20/10)
- Rubriques Kids (Admin), classement (fiche + lot), rangées de suggestions, recherche enfant, filtre d'âge. Suite : Shorts publics, Créateur, D3c (+ hauteur de voix), F.

## Shorts publics (20/10)
Module `shorts` : publier un extrait vertical de l'éditeur (copie du rendu), brouillon / publié, vues à part (une par personne et par jour), fil vertical `/shorts`, rangée d'accueil (bloc « Shorts »), onglet « Shorts » de la chaîne, Studio → Shorts. Espace Kids : `/kids/shorts` (conférences Kids de son âge). Défilement au doigt et boutons sur téléphone et tablette. Registre n°38 réglé ; n°48 et 49 ouverts.

## Points du registre réglés (20/10, soir)
n°13 fondu enchaîné · n°28 et 31 place des mots et suivi du visage dans Studio → Activité (pause, priorité, annulation) · n°33 mot dit en or dans les shorts · n°47 recherche Kids sans accents ni petites fautes · n°48 fichiers effacés avec la conférence · n°49 lien Shorts dans les menus et affiche tirée de la vidéo. Restent : essais réels sur le VPS (étape F) et décisions d'Epok (15, 32 ; 14 et 20 à surveiller).

### Décision d'Epok (20/10, 20 h 58) : Créateur en dernier
- Le Créateur sera disponible en version web uniquement (pas dans les applications) : il passe en toute fin de plan, après D3c (+ hauteur de voix), l'étape F et les applications (étape 22).
- Ordre actuel : D3c (+ hauteur de voix) → F (vérifications sur le VPS) → 22 (applications) → Créateur.

## Étape D3c (21/10) — intervenants et hauteur de voix
- Détection des intervenants par la voix (transcripteur, modèle libre sherpa-onnx), voix + hauteur (±4 demi-tons) par intervenant, corrections de phrases, propositions de voix, aperçu rapide d'une hauteur, file dans Studio → Activité. Module doublage 0.10.0 (migration 006), service de doublage 0.5.0. Voir README « Étape D3c ». Reste : essais réels (étape F). Ordre : F → 22 (applications) → Créateur.

## Étape Import (21/10) — copier une vidéo externe chez nous
- Une vidéo YouTube / Vimeo / archive.org (ou de n'importe quel site, ou un lien direct) peut être copiée dans Garage et devient une vidéo hébergée (HLS, mode audio, éditeur, doublage mixte, shorts 9:16). Facultatif pour chaque vidéo ; case d'attestation des droits + journal (Studio → Activité). Organisateurs et administrateurs. Migration 061 (table `media_imports`), fonction `media_import` (Admin → Fonctions), réglages `import_max_gb` et `import_max_height`. Voir README « Étape Import ». Reste : essais réels sur le VPS (étape F). Aide en images / module d'aide avec moteur de recherche : plus tard (registre n°52). Ordre : F → 22 (applications) → Créateur.

## Étape F (21/10) — contrôle du VPS et reconstruction
- Script de contrôle après déploiement `ops/verify/verify-deploy.sh` (conteneurs, ports, nginx, limites, migrations, FFmpeg, yt-dlp, Garage, disque, sauvegarde, charge, journaux), guide `docs/RECONSTRUIRE-DE-ZERO.md`, liste `docs/ETAPE-F-VERIFICATIONS.md` mise à jour. Les essais réels (conférence d'une heure, doublage, import, rendu, téléphone) se déroulent sur le VPS avec Epok : la liste se coche au fur et à mesure. Ordre : F → 22 (applications) → Créateur.

## Correctif stockage (21/10) — débit des qualités plafonné par la source
- Le worker ne convertit plus une vidéo à un débit supérieur à celui de sa source (registre n°57) : une conférence de 48 min passe de ≈ 3,4 Go à ≈ 1,1 Go (original compris). Worker seul à redéployer. Voir README « Correctif stockage ».

## Étape F — bilan (21/10, 17 h)
- Liste de vérification déroulée sur le VPS : contrôle automatique (0 échec), import (archive.org, Vimeo, YouTube sans cookies, annulation, relance, adresse interne refusée), conférence de test de 48 min importée, éditeur, son, image finale, rendu, remplacement, montage par le texte, extraits 9:16, intervenants : validés par Epok. Restent au registre : n°57 (gain de stockage à mesurer après reconversion), n°58 (fichier archive.org), n°50 (arabe, voix de femme / d'enfant, licence). Suite : étape 22 (applications) sur le « go » d'Epok.

## Étape 22a (21/10) — site installable (PWA)
- Manifeste, icônes (dont « maskable »), service worker (fichiers du site gardés, page hors connexion FR/EN/AR, jamais de page, d'API ni de vidéo), page « Télécharger l'application » (/application : bouton d'installation, explications iPhone / Android / ordinateur), lien du pied de page, fonction `app_install` (Admin → Fonctions). Voir README « Étape 22a ». Reste : essai sur vrais appareils (Epok). Suite : 22b (application React Native / Expo) sur « go ».

## Étape 22b-1 (21/10) — application Android + iPhone/iPad : socle et lecture
- Dossier `mobile/` (Expo SDK 58, React Native, TypeScript) : connexion, accueil, conférences, lecteur (HLS, plein écran, incrustation, audio seul et son écran éteint, reprise synchronisée, résumé, chapitres, favori), compte (langue FR/EN/AR en RTL, lien vers l'abonnement sur le site). APK fabriqué par GitHub Actions. API et site inchangés. Voir README « Étape 22b-1 » et `mobile/README.md`. Reste (tranche 2, sur « go ») : téléchargement hors connexion, Apprendre, Bibliothèque, Kids, notifications, Chromecast / AirPlay, séries ; puis page « Télécharger l'application » avec l'APK, 22c Android TV, 22d Apple TV.

## Étape 22b-2a (21/10) — application : Bibliothèque, Apprendre, quiz, mise en pratique
- 5 onglets (Accueil, Conférences, Apprendre, Bibliothèque, Compte) ; favoris et listes ; quiz ; mise en pratique (engagements chiffrés) ; Apprendre (révision du jour, quiz à passer, score, 8 badges, engagements, encadré « offre Apprentissage » avec lien vers le site). API et site inchangés, rien à redéployer. 32 tests + essai contre une vraie API. Voir README « Étape 22b-2a ». Reste de la tranche 2 (sur « go ») : 2b téléchargement hors connexion, 2c Mejliss TV Kids, 2d notifications + Chromecast / AirPlay (+ séries) ; puis page « Télécharger l'application » avec l'APK, 22c Android TV, 22d Apple TV.

## Étape 22b-3 (22/10) — application : refonte fidèle à la PWA
- Design, polices et textes de la PWA en natif ; en-tête + menu ; accueil complet ; fiche conférence complète avec YouTube / Vimeo lus dans l'application ; catalogue, recherche, séries, collections, thèmes, intervenants ; correction de l'inscription (message du serveur). Rien à redéployer côté serveur. 38 tests + essai contre une vraie API + compilation. Voir README « Étape 22b-3 ». Prochaines étapes (sur « go ») : 23 Prière (pause à l'heure de la prière, calcul interne, site + PWA puis appli + TV), 22b-4 notifications, hors connexion, Kids natif, Chromecast / AirPlay, page « Télécharger l'application », 22c Android TV, 22d Apple TV.

## Étape 23a (22/10) — prière sur le site et la PWA
- Horaires calculés en interne (6 méthodes, 97 villes, géolocalisation arrondie), pastille « prochaine prière » à côté de la loupe, pause souple de la lecture (« J'ai prié » / « Continuer »), Kids inclus, réglages Compte → Prière et `/priere`, fonction activable (Admin → Fonctions « Prière ») et réglages `mod_prayer_*`. Déploiement : API puis web. Voir README « Étape 23a ». Suite (sur « go ») : 23b mosquée via l'API Mawaqit (avec repli sur le calcul interne), 22b-4 notifications (dont heure de prière application fermée), prière dans l'application et la TV, hors connexion, Kids natif, Chromecast / AirPlay, page « Télécharger l'application », 22c Android TV, 22d Apple TV.

## Étape 22b-4 (22/10) — notifications et prière dans l'application (0.4.0)
- Rappel à l'heure de la prière sur le téléphone (calcul embarqué, 7 jours programmés, application fermée) ; pastille, pause souple et réglages de la prière dans l'application ; notifications du serveur par Firebase (nouvelles conférences des intervenants suivis, sélection de la semaine, révision) en plus des e-mails ; toucher une notification ouvre la bonne page. Serveur : table `device_tokens`, réglage `fcm_service_account` (Admin → Paramètres), test depuis l'admin. Déploiement : API seule ; APK à refabriquer. Voir README « Étape 22b-4 ». **23b (mosquée / Mawaqit) abandonnée** : on garde le calcul interne. Suite (sur « go ») : hors connexion, Kids natif, Chromecast / AirPlay, page « Télécharger l'application », 22c Android TV, 22d Apple TV, iPhone (APNs) avec les magasins.

## Étape 22b-5 (22/10) — mises à jour de l'application depuis notre serveur (0.5.0)
- Module API `appupdates` : dernière version, téléchargement de l'APK (liens signés Garage), publication par jeton avec contrôle d'empreinte, version minimale obligatoire, fonction activable. Application : bandeau « Nouvelle version disponible », téléchargement avec progression, vérification SHA-256, installation (Android demande confirmation). Le workflow GitHub publie chaque APK sur le serveur (secret `APP_PUBLISH_TOKEN`). Déploiement : API, jeton (Admin + secret GitHub), relancer le workflow, installer l'APK 0.5.0 à la main une dernière fois. Voir README « Étape 22b-5 ». Partie 2 : le contenu de l'application (écrans, textes, JavaScript) se met aussi à jour sans réinstaller (`expo-updates` hébergé sur notre serveur, version d'exécution liée au code natif, retour arrière possible) ; ce qui touche au code natif passe par la nouvelle version de l'APK. Reste (sur « go ») : hors connexion, Kids natif, Chromecast / AirPlay, page « Télécharger l'application » (peut utiliser `/app/download/latest`), 22c Android TV, 22d Apple TV.

## Étape 22b-6 (22/10) — hors connexion : télécharger une conférence dans l'application (0.6.0)
- Bouton « Télécharger » (audio seul, vidéo 360p ou 720p, taille estimée) ; le serveur prépare un MP4 / M4A sans reconversion (module API `offline`, fonction activable) ; l'application contrôle l'empreinte, relit sans réseau (« Mes téléchargements », lecteur hors connexion), reprise de lecture envoyée à la reconnexion ; abonnés, valable 30 jours (réglable), renouvelé automatiquement, supprimé si l'abonnement est terminé ; pas de limite de nombre. Déploiement : API, puis nouvel APK 0.6.0 (nouvelle bibliothèque native : pas de mise à jour du contenu seule). Voir README « Étape 22b-6 ». Reste (sur « go ») : transcription / chapitres / quiz hors connexion, Kids natif, Chromecast / AirPlay, page « Télécharger l'application », 22c Android TV, 22d Apple TV.

## Étape 22b-6 bis (22/10) — hors connexion complet et protégé (0.7.0)
- Téléchargement réservé aux abonnés (même conférences libres) ; fichiers préparés temporaires sur le serveur (ménage 3 h, effacés 10 min après réception) et conservés sur le téléphone ; pack hors connexion (résumé, chapitres, transcription multilingue, quiz avec explications) avec onglets dans le lecteur et quiz corrigé localement puis envoyé à la reconnexion ; licence signée Ed25519 (compte + fichier + fin de validité), horloge de confiance (plus haute heure vue, coffre sécurisé), capture d'écran bloquée, sauvegarde Android désactivée. Limite assumée : pas de DRM (un téléphone « rooté » peut copier le fichier). Déploiement : API, puis nouvel APK 0.7.0 (module natif ajouté : pas de mise à jour du contenu seule). Voir README « Étape 22b-6 bis ». Reste (sur « go ») : Kids natif, Chromecast / AirPlay, page « Télécharger l'application », 22c Android TV, 22d Apple TV.

## Étape 22b-7 (22/10) — page « Télécharger l'application » avec l'APK
- La page `/application` du site affiche la dernière version de l'APK publiée (version, taille, nouveautés, bouton de téléchargement, étapes d'installation, empreinte), mise à jour automatiquement à chaque publication GitHub. Déploiement : `majlistv-web` seulement. Voir README « Étape 22b-7 ». Reste (sur « go ») : réglage des horaires de prière (écart avec la mosquée, laissé de côté), Kids natif, Chromecast / AirPlay, 22c Android TV, 22d Apple TV.


## Étape 22b-8 (22/10) — encart « Télécharger l'application » dans le menu
- Encart avec logos (application, Android, iPhone) dans le menu latéral et le menu ☰, vers `/application`. Déploiement : `majlistv-web` seulement. Voir README « Étape 22b-8 ».

## Étape 22b-10 (22/10) — diffusion Chromecast / AirPlay
- Case « Diffuser » sur la fiche : Chromecast (Android, bibliothèque Google Cast, récepteur par défaut), AirPlay (iPhone, bouton système) ; le téléphone devient télécommande, la reprise est conservée. API : CORS ouvert sur les playlists HLS et en lecture sur le bucket (le téléviseur lit depuis un autre domaine). Déploiement : `majlistv-api`, puis nouvel APK 0.8.0 (module natif ajouté). Voir README « Étape 22b-10 ». Reste (sur « go ») : Kids natif, réglage des horaires de prière, 22c Android TV, 22d Apple TV.
- 22b-10 (complément, 22/10) : APK 0.8.0 corrigé (SDK Google Cast Android figé à 22.3.1, la 23.0.0 exigeait un Kotlin plus récent) ; Chromecast aussi sur le site et la PWA (Chrome, Edge…), AirPlay sous Safari via les commandes natives. Déploiement : `majlistv-api` puis `majlistv-web`. Voir README « Complément 22b-10 ».
- Réglage des horaires de prière (écart avec la mosquée) : abandonné (décision d'Epok, 22/10). Le calcul astronomique actuel est conservé. Reste (sur « go ») : Kids natif, 22c Android TV, 22d Apple TV.

## Étape 22b-9a (22/10) — Kids natif : entrée, profils, code parental, accueil, lecture
- Espace enfant dans l'application 0.9.0 : profils, code parental, accueil, recherche, lecture avec reprise, temps restant, sortie par code. API et site inchangés. Voir README « Étape 22b-9a ». Reste (sur « go ») : 9b (quiz/étoiles, courts, petites actions, prière), 9c (espace parent), 22c Android TV, 22d Apple TV.

## Étape 22b-9b (22/10) — Kids natif : quiz/étoiles, courts, petites actions, prière
- Application 0.10.0 : quiz + étoiles + badges, courts verticaux, petites actions, pause de prière aux couleurs Kids. API et site inchangés. Voir README « Étape 22b-9b ». Reste (sur « go ») : 9c (espace parent), 22c Android TV, 22d Apple TV.

## Étape 22b-9c (22/10) — Kids natif : espace parents
- Application 0.11.0 : rapport, temps, catalogue, petites actions, profils, code parental depuis l'application. API et site inchangés. Voir README « Étape 22b-9c ». Kids natif complet. Reste (sur « go ») : 22c Android TV, 22d Apple TV.


## Étape 23a (26/10) — Dailymotion comme source vidéo
- Nouvelle source `dailymotion` (API, site, transcripteur, application 0.12.0, migration 063) + réglage « Player ID Dailymotion ». Voir README « Étape 23a ». Reste (sur « go ») : 23b (veille des chaînes YouTube / Dailymotion / Vimeo, alertes dans l'admin), 22c Android TV, 22d Apple TV.

## Étape 23b (26/10) — Veille des chaînes
- Admin → Veille : sources YouTube / Dailymotion / Vimeo relues toutes les 6 h, nouvelles vidéos listées pour l'administrateur seul (Ajouter avec attestation des droits / Ignorer), migration 064, fonction activable. Voir README « Étape 23b ». Reste (sur « go ») : 22c Android TV, 22d Apple TV.

## Correctif 23c (26/10) — Admin / Studio : menu en tiroir latéral sur téléphone
- Barre fine + bouton ☰ + tiroir (fond assombri, Échap). Site seulement. Voir README « Correctif 23c ».

## Étape 24a (26/10) — Nouvelle page de lecture (application 0.13.0)
- Lecteur épinglé, barre de commandes unique, chapitres par défaut, actions dans « ⋯ », barre Quiz / Note. Voir README « Étape 24a ». Reste (sur « go ») : 24b Shorts dans l'appli, 24c pub au lancement, 22c Android TV, 22d Apple TV.

## Étape 24b (26/10) — Shorts dans l'application (application 0.14.0)
- Fil vertical plein écran, favori / liste / partage, « Voir la conférence complète » dans l'appli. Voir README « Étape 24b ». Reste (sur « go ») : 24c pub au lancement, 22c Android TV, 22d Apple TV.

## Étape 24c (26/10) — Publicité au lancement (API + site + application 0.15.0)
- Publicités plein écran (photo ou vidéo), rotation, dates, abonnés payants réglables, rien à l'heure de prière ni dans Kids, statistiques. Voir README « Étape 24c ». Reste (sur « go ») : 22c Android TV, 22d Apple TV.

## Étape 25 (26/10) — Widgets Android : Prière, Réviser, Citation (application 0.16.0)
- Trois widgets, petit et grand. Nouvel APK à installer (code natif). Voir README « Étape 25 ». Reste (sur « go ») : widgets iPhone, 22c Android TV, 22d Apple TV.

## Correctif 25b (26/10) — Widgets vides (fragments) et envoi du visuel d'une publicité
- Voir README « Correctif 25b ».

## Étape 26 (26/10) — Animation du logo au lancement (application 0.16.0, mise à jour OTA)
- Piste C « Cinéma » : contour néon tracé, remplissage, nom + slogan, zoom ; avant la publicité ; passable ; jamais en Kids. Voir README « Étape 26 ». Reste (sur « go ») : widgets iPhone, 22c Android TV, 22d Apple TV.

## Étape 27a (26/10) — Affichage complet (application 0.17.0, nouvel APK)
- Plus de bande grise sous la barre d'onglets. Voir README « Étape 27a ». Suite : 27b — nouveau design des widgets (sur « go » après choix A ou B).

## Étape 27b (26/10) — Widgets : nouveau design « B » avec logo et Shuruk (application 0.17.0, OTA)
- Voir README « Étape 27b ». Reste (sur « go ») : widgets iPhone, 22c Android TV, 22d Apple TV.

## Étape 28 (27/10) — Admin → Paramètres : accueil par thèmes, recherche, sections en blocs (site seulement)
- Voir README « Étape 28 ». Reste (sur « go ») : widgets iPhone, 22c Android TV, 22d Apple TV.

## Idées d'améliorations (27/10) — liste proposée, rien de planifié
- Voir `docs/IDEES-AMELIORATIONS.md` (8 thèmes, apport et effort de chaque idée, ordre conseillé). Chaque idée démarre sur un « go » d'Epok.

## Étape 29 (27/10) — Santé du serveur : disque, mémoire, charge, tendance, alertes e-mail
- Voir README « Étape 29 ». Reste (sur « go ») : voir docs/IDEES-AMELIORATIONS.md (2FA, tests automatiques, SEO/partage…).

## Étape 30 (27/10) — Tests automatiques GitHub (API, site, application)
- Voir README « Étape 30 ». Reste (sur « go ») : étendre aux tests avec stockage/IA simulés ; puis voir docs/IDEES-AMELIORATIONS.md (2FA, SEO/partage…).

## Étape 31 (27/10) — Double authentification (TOTP + codes de secours), site et application
- Voir README « Étape 31 ». Reste (sur « go ») : 2FA obligatoire pour l'admin (option), puis voir docs/IDEES-AMELIORATIONS.md (SEO/partage, e-mails de cycle de vie…).

## Étape 32 (27/10) — Partager en image (cartes citation et extraits de transcription)
- Voir README « Étape 32 ». Reste (sur « go ») : aperçu de lien propre à chaque extrait (image côté serveur), pages conférence référencées (idée 1.1) ; puis voir docs/IDEES-AMELIORATIONS.md (e-mails de cycle de vie…).

## Étape 33 (27/10) — E-mails automatiques de cycle de vie (reprise, par où commencer, retour)
- Voir README « Étape 33 ». Désactivé d'office, aperçu avant activation. Reste (sur « go ») : relance avant la fin de l'essai améliorée, lettre hebdomadaire (idée 2.2), notifications téléphone pour ces messages ; voir docs/IDEES-AMELIORATIONS.md.

## Étape 34 (27/10) — Lettre hebdomadaire personnalisée (à reprendre, intervenants suivis, révision, sélection)
- Voir README « Étape 34 ». Reste (sur « go ») : notifications téléphone du cycle de vie, 2FA obligatoire pour l'admin ; voir docs/IDEES-AMELIORATIONS.md.

## Étape 35 (27/10) — Conférences 100 % référençables (transcription complète, fil d'Ariane, images du sitemap)
- Voir README « Étape 35 ». Reste (sur « go ») : voir docs/IDEES-AMELIORATIONS.md (podcast RSS, cartes mémoire, notifications web…).

## Étape 36 (27/10) — Mes données : exporter et supprimer son compte (RGPD)
- Voir README « Étape 36 ». Reste (sur « go ») : 6.3 sauvegardes (test de restauration), podcast RSS, cartes mémoire… voir docs/IDEES-AMELIORATIONS.md.

## Étape 37 (27/10) — Sauvegardes : test de restauration automatique et suivi
- Voir README « Étape 37 ». Reste (sur « go ») : podcast RSS, cartes mémoire, suivi des erreurs… voir docs/IDEES-AMELIORATIONS.md. Pages légales à la fin.

## Étape 38 (27/10) — Cartes mémoire intégrées à la révision espacée
- Voir README « Étape 38 ». Reste (sur « go ») : podcast RSS, notifications web, suivi des erreurs… voir docs/IDEES-AMELIORATIONS.md. Pages légales à la fin. Les manipulations VPS de l'étape 37 attendent Epok (rappel demain 9 h).

## Étape 39 (28/10) — Suivi des erreurs du site et de l'API
- Voir README « Étape 39 ». Reste (sur « go ») : podcast RSS, notifications web, audit de vitesse… voir docs/IDEES-AMELIORATIONS.md. Pages légales à la fin. Les manipulations VPS de l'étape 37 attendent Epok.

## Étape 40 (28/10) — Notifications dans le navigateur (Web Push)
- Voir README « Étape 40 ». Reste (sur « go ») : podcast RSS, audit de vitesse, assistant IA… voir docs/IDEES-AMELIORATIONS.md. Pages légales à la fin. Les manipulations VPS de l'étape 37 attendent Epok.

## Étape 41A (28/10) — Assistant « Poser une question sur cette conférence »
- Voir README « Étape 41A ». Étape 41B à venir sur « go » : historique, signalement et modération, coût dans l'admin, application mobile. Pages légales à la fin (y inclure la mention Anthropic / durée de conservation des questions). Les manipulations VPS de l'étape 37 attendent Epok.

## Étape 41B (28/10) — Assistant de conférence : historique, signalement, modération, coût
- Voir README « Étape 41B ». Reste (sur « go ») : version mobile de l'assistant, audit de vitesse, podcast RSS (à repenser). Pages légales à la fin (y inclure Anthropic / DeepSeek et la durée de conservation des questions). L'étape 37 (VPS) attend la fin des tests.

## Étape 42 (28/10) — Essai gratuit sans carte bancaire
- Voir README « Étape 42 ». Bloc « Revenus » en cours, un « go » par étape : 43 parrainage (1.5), 44 Apple Pay / Google Pay et tarifs par pays (1.8), 45 pages saisonnières (1.9), 46 abonnement groupe / école (1.6, gros chantier).

## Étape 43 (28/10) — Parrainage
- Voir README « Étape 43 ». Suite du bloc « Revenus » (un « go » par étape) : 44 Apple Pay / Google Pay et tarifs par pays (1.8), 45 pages saisonnières (1.9), 46 abonnement groupe / école (1.6).

## Étape 44 (31/10) — Apple Pay / Google Pay, moyens locaux et tarifs par pays
- Voir README « Étape 44 ». Reste du bloc « Revenus » (un « go » par étape) : 45 pages saisonnières (1.9), 46 abonnement groupe / école (1.6, gros chantier à découper).

## Étape 45 (31/10) — Pages de saison (Ramadan, Hajj, Mawlid, Achoura)
- Voir README « Étape 45 ». Reste du bloc « Revenus » (un « go » par étape) : 46 abonnement groupe / association / école (1.6, gros chantier à découper).

## Étape 45H (02/11) — Saisons enrichies et thème de saison
- Voir README « Étape 45H ». Plan 45 terminé côté site et PWA ; reste l'application Android (sous-étape « mobile », en attente du go d'Epok).

## Étape 45G (01/11) — Bilan de Ramadan
- Voir README « Étape 45G ».

## Étape 45F2 (01/11) — Circuit de Ramadan des enfants
- Voir README « Étape 45F2 ».

## Étape 45F (01/11) — Circuit de Ramadan (adultes) et tarawih
- Voir README « Étape 45F ». Suite : 45F2 version enfants (sous contrôle du parent), 45G bilan de Ramadan, 45H saisons enrichies.

## Étape 45E (01/11) — Lire le Coran en 30 jours
- Voir README « Étape 45E ». Reste : 45F circuit Ramadan, 45G bilan, 45H saisons enrichies.

## Étape 45D (01/11) — Compteur d'athkar (Apprentissage)
- Voir README « Étape 45D ». Dhikr à fournir et valider par Epok dans Admin → Athkar.

## Étape 45C (01/11) — Vendredi
- Voir README « Étape 45C ». Reste du plan : 45D athkar (Apprentissage), 45E lecture 30 jours, 45F circuit Ramadan, 45G bilan, 45H saisons enrichies et thème.

## Étape 45B2 (01/11) — Récitation, mot à mot, tajwid (mécanique, sans données)
- Voir README « Étape 45B2 ». Les données (récitateurs, mot à mot, tajwid) restent à autoriser et à importer.

## Étape 45B (31/10) — Socle Coran (1/7 du plan saisons / Coran / Ramadan)
- Voir README « Étape 45B ». Suite du plan (un « go » par sous-étape) : 45C vendredi (Al-Kahf, ghusl, prière sur le Prophète, notification), 45D compteur d'athkar (Apprentissage), 45E lecture en 30 jours, 45F circuit Ramadan, 45G bilan de Ramadan, 45H saisons enrichies et thème. Étape 46 (abonnement groupe) toujours en attente.

## Suite décidée par Epok le 02/11 — ordre de travail (chaque bloc démarre sur un « go »)
Décision d'Epok : après le plan 45 (fonctions livrées sans contenu), on enchaîne dans cet ordre.
1. **Contenus des fonctions 45 (A)** : saisir, relire et faire valider par Epok (ou un savant) ce qui n'a pas été fait faute de contenu : import du Coran complet ; récitateurs (liens audio, licences gérées par Epok) ; mot à mot français ; tajwid ; liste des dhikr avec références ; actions du circuit de Ramadan (adultes et enfants) ; relecture des textes par défaut du vendredi et des saisons. Claude n'invente aucun contenu religieux.
2. **Parcours UX (B)** : écran de démarrage pour un nouveau membre ; bloc « Aujourd'hui » dans Mon parcours (lecture du jour, athkar, action de Ramadan, révision) ; vrais états vides avec action ; messages de fin de parcours (plan 30 jours, Ramadan) ; invitation à créer un compte pour les visiteurs ; signalement au parent des validations en attente ; textes FR / EN / AR à relire.
3. **Refonte du design (C)** : l'interface fait « trop IA » (rendu générique). Retravailler l'identité visuelle noir et or sur le site : typographie, rythme, cartes, illustrations, animations sobres ; maquette à valider par Epok avant application ; responsive 390 → 1440 px et RTL conservés.
4. **Autres améliorations pas encore faites (D)**, depuis `docs`/Project `IDEES-AMELIORATIONS.md` : 1.6 / étape 46 abonnement groupe (à découper) ; 2.3 séries de jours et badges ; 2.4 mode podcast (RSS privé) ; 2.5 « À regarder plus tard » ; 2.6 recommandations plus fines ; 3.3 fiche PDF ; 3.4 glossaire arabe ; 3.5 références repérées ; 3.6 attestation vérifiable ; 3.7 espace Classe ; 4.1 correction collaborative des sous-titres ; 4.2 direct et événements ; 4.3 prière (à vérifier avec `PLAN-22B3-ET-PRIERE`) ; 4.4 avis ; 4.5 questions à l'intervenant ; 5.1 à 5.3 argent ; 6.7 CDN ; 6.8 vitesse et accessibilité ; 6.9 recherche admin ; 7.1 entonnoir ; 7.2 tests A/B ; 8.1 à 8.3 Kids. L'ordre exact sera proposé par Claude puis choisi par Epok.
5. **Application mobile « go mobile » (E)** : déployer sur l'application Android tout ce qui a été fait sur le site depuis l'étape 38 (cartes mémoire, assistant, essai, parrainage, saisons, Coran, vendredi, athkar, plan 30 jours, Ramadan et bilan, enfants) + le parcours UX et le nouveau design.
6. **À la toute fin** : pages légales ; sauvegardes (étape 37) à finaliser en fin de phase de test ; applications iPhone / Android TV / Apple TV restent en pause.

## Contenus 1 (02/11) — Dhikr du matin et du soir
- Voir README « Contenus 1 ». 43 entrées importables (arabe, phonétique, français, références), non validées. Suite du bloc « Contenus » : après-prière, sommeil, réveil, circuit de Ramadan, récitateurs, mot à mot, tajwid.

## Contenus 2 (02/11) — Dhikr après la prière, du sommeil et du réveil
- Voir README « Contenus 2 ». 31 entrées importables, non validées. Reste du bloc « Contenus » : circuit de Ramadan (adultes et enfants), récitateurs, mot à mot, tajwid, autres chapitres de Hisn al-Muslim (à choisir).

## Contenus — import automatique (02/11)
- Voir README « Contenus — import automatique en base ». Migration 088 : 74 dhikr insérés non validés au démarrage de l'API (plus de collage JSON).

## Admin en lot et restauration des dhikr (02/11)
- Voir README « Admin en lot et restauration des dhikr » : valider/modifier/supprimer en lot (Athkar, Ramadan) + bouton « Restaurer les dhikr fournis » (74 dhikr, après suppression accidentelle).

## Contenus 3 — Circuit de Ramadan (02/11)
- Voir README « Contenus 3 ». 27 actions (21 adultes, 6 enfants), migration 089, non validées. Reste : récitateurs, mot à mot, tajwid, autres chapitres de Hisn al-Muslim ; relecture d'Epok (lignes 149–153).

## Parcours UX (bloc B) — décisions d'Epok du 02/11
- Écran de démarrage : 3 cartes « Par quoi commencer ? » ET visite guidée ; « Aujourd'hui » sur l'accueil ET Apprendre ; Apprendre regroupé en 4 onglets ; parent : pastille + push + e-mail.
- B1 Bloc « Aujourd'hui » : livré (voir README « Étape B1 »).
- B2 « Par quoi commencer ? » + visite guidée : livré (voir README « Étape B2 », migration 090).
- B3 États vides utiles + messages de fin : livré (voir README « Étape B3 »).
- B4 Invitation des visiteurs : livré (voir README « Étape B4 »).
- B5 Signal au parent (pastille, bandeau, push + e-mail quotidien) : livré (voir README « Étape B5 », migration 091).
- B6 Apprendre en 4 onglets : livré (voir README « Étape B6 »). Bloc B (parcours UX) terminé côté site + PWA. Suivant : bloc C (refonte du design, maquette à valider), puis D, puis « go mobile ».


## Bloc C — design (02/11)
- Maquette « Nuit et or » (artefact Design) : Epok garde le fond bleu nuit et les polices ; 2e version (harmonie bleu nuit + or, ornements en double filet).
- C1 Thème « Nuit et or » en plus du thème classique, choisi par l'administrateur seul (voir README « Étape C1 »). Suite : retours d'Epok sur le rendu réel, puis ajustements (pages Coran, Ramadan, Kids…).


## Bloc D — autres améliorations (ordre choisi par Epok le 03/11)
1. ✅ « À regarder plus tard » (README « Amélioration D1 »). 2. Séries de jours et badges. 3. Glossaire arabe. 4. Fiche PDF. 5. Mode podcast. 6. Abonnement groupe (étape 46).
- **03/11 : décision d'Epok — les autres améliorations du bloc D sont mises de côté pour le moment** (2 à 6 ci-dessus et le reste de IDEES-AMELIORATIONS). Elles ne reprennent que sur sa demande.


## « Go mobile » (03/11) — publication à chaque sous-étape, ordre M1 → M6
- M1 thème « Nuit et or » + « Aujourd'hui » + « À regarder plus tard » : livré (README « Étape M1 »), à essayer sur téléphone.
- M2 Coran (lecture complète, récitation, mot à mot, tajwid, programme 30 jours) : livré (README « Étape M2 »), à essayer sur téléphone.
- M3 athkar, bandeaux vendredi et saison : livré (README « Étape M3 »), à essayer sur téléphone.
- M4 Ramadan (circuit, tarawih, bilan, enfants, pastille du parent) : livré (README « Étape M4 »), à essayer sur téléphone.
- M5 Apprendre en 4 onglets, cartes mémoire, bilan et évolution, attestations, assistant : livré (README « Étape M5 »), à essayer sur téléphone.
- M6 premiers pas, visite guidée, parrainage, cartes cadeaux, états vides : livré (README « Étape M6 »). **« Go mobile » terminé (M1 → M6)**, à valider sur téléphone par Epok.


## Bloc A — fin des contenus (04/11)
- A1 récitateurs verset par verset (catalogues EveryAyah / Islamic Network, `{ayahg}`, CSP automatique) et mot à mot selon la langue (arabe : option) : livré (README « Étape A1 »). À faire par Epok : licences, choix des récitateurs, import des fichiers QUL fr / en.
- Suite : tajwid (source à trouver), autres chapitres de Hisn al-Muslim, relecture vendredi / saisons.
- 45D2 / 45B3 refonte des pages Adhkar et Coran (admin et membre) d'après les maquettes validées : livré (README « Étape 45D2 + 45B3 »), à valider par Epok (classement par thèmes, essai téléphone et arabe).
- Cases à cocher et interrupteurs (style C choisi par Epok) : livré et validé par Epok le 04/11 (README « Amélioration — Cases à cocher »).
- Amélioration 4.3 « Prière complète » (page /priere : horaires du jour, date hégirienne, calendrier du mois imprimable, Qibla avec boussole du téléphone) : livré (README « Amélioration 4.3 »), validé par Epok (04/11). Version application Android livrée (README « la même page dans l'application »), validée par Epok (04/11) ; mise à jour OTA, sans nouvel APK.
- Amélioration 3.3 « Fiche imprimable » (page /fiche/<id> : résumé, points clés, chapitres, notes du membre ; impression / PDF) : livré (README « Amélioration 3.3 »), à valider par Epok. Reste : version application Android (non demandée).
- Amélioration 8.4 « Badges enfants illustrés » (7 badges dessinés, site + application ; version B choisie par Epok) : livré (README « Amélioration 8.4 »), à valider par Epok.
- Décisions d'Epok 04/11 : badges supprimés pour les adultes (jamais) ; à venir côté adultes : série de jours + objectif de la semaine, sans badges.
- Amélioration 2.3 « Série de jours et objectif de la semaine » + **suppression des badges adultes** (décision d'Epok 04/11) : livré (README « Amélioration 2.3 »), à valider par Epok. Déploiement : `majlistv-api` (migration 103) puis `majlistv-web`.
- Amélioration 3.8 « Mon planning » (tout le cycle : vidéo, quiz, cartes, Coran, adhkar, actions, bilan) — **étape 1 sur 4** (vues jour / semaine / mois, repères automatiques + séances choisies, jours de repos ; onglet à part, palier Apprentissage) : livré (README « Amélioration 3.8 »), à valider par Epok. Suite : étape 2 échéances avec étalement, étape 3 rappels, étape 4 application.
- Amélioration 3.8 « Mon planning » — **étape 2 sur 4** (échéances avec étalement automatique des séances, bandeau J-n, aperçu avant validation) : livré (README « Amélioration 3.8 … étape 2 »), à valider par Epok. Suite : étape 3 rappels (notification + e-mail) et lien avec l'objectif, étape 4 application.
- Amélioration 3.8 « Mon planning » — **étape 3 sur 4** (rappels par notification et e-mail au choix du membre : matin, veille d'échéance, série à sauver ; ligne « objectif de la semaine atteint si vous suivez le plan ») : livré (README « … étape 3 »), à valider par Epok. Reste : étape 4 application Android.
- Amélioration 3.8 « Mon planning » — **étape 4 sur 4** (le planning dans l'application Android, mise à jour OTA, aucune dépendance native) : livré (README « Amélioration 3.8 — Mon planning, étape 4 sur 4 »), à valider sur téléphone.
- Amélioration 3.5 « Références citées » (versets et hadiths repérés par l'IA, vérifiés dans la source, relus ; module `references`, site + application) : livré (README « Amélioration 3.5 »), à valider sur de vraies conférences.
- Amélioration 7.1 « Entonnoir et cohortes » (Admin → Statistiques → Croissance : visiteurs → inscrits → essais → payants, fidélité des abonnés, activité des membres ; table `user_activity_month`) : livré (README « Amélioration 7.1 »), à valider sur les vraies données.
- Amélioration 4.1 « Corrections des sous-titres » (suggestions des membres, relecture humaine dans Studio, corrections conservées après retraduction ; module `corrections`, site + application) : livré (README « Amélioration 4.1 »), à valider avec de vrais membres.
- Amélioration 8.1 « Résumé hebdomadaire pour les parents » : déjà livré à l'étape 26.3 ; ajout « ce qui a été appris » dans l'e-mail (README « Amélioration 8.1 »).
- Correctif Coran « lecture continue » (lecteur global site + app, notification écran verrouillé, mini-barre, nouvelles tentatives) : livré (README « Correctif Coran »), à valider sur téléphone.
- Amélioration prière « Mode d'alerte » (silencieux / vibreur / adhan, app Android + iPhone) : livré sans fichier d'adhan (README « Amélioration prière — mode d'alerte »), fichier + nouveau build à venir.
- Amélioration prière « Choix de l'adhan » (catalogue d'adhans, choix + écoute dans les réglages) : livré, catalogue vide en attendant les fichiers (README « Amélioration prière — choix de l'adhan »).
- Amélioration prière « Adhan sur le site » (silencieux / adhan quand le site est ouvert, 5 adhans au choix avec écoute) : livré (README « Amélioration prière — adhan sur le site »), à valider sur navigateurs réels.
- Correctif lecteur vidéo (app) : paysage = plein écran, commandes au toucher, compteur stabilisé pour YouTube/Vimeo : livré (README « Correctif lecteur »), à valider sur téléphone.
- Amélioration 8.2 « Audyn / Histoires du soir » — **étape 1 sur 4** (socle : module `audyn`, envoi des chapitres audio, attestation de droits + journal, aperçu gratuit imposé par le serveur, gestion dans Studio) : livré (README « Audyn — étape 1 »). Étapes 2 (lecteur de l'application), 3 (site), 4 (contrôle parental par enfant + e-mail hebdomadaire) : à venir.
- Amélioration 8.2 « Audyn » — **étape 2 sur 4** (lecteur de l'application : écran éteint, reprise, minuteur de sommeil avec fondu, mode veille, vitesse) : livré (README « Audyn — étape 2 »), mise à jour OTA, à valider sur téléphone.
- Amélioration 8.2 « Audyn » — **étape 3 sur 4** (écoute sur le site : lecteur global, mini-barre, reprise, minuteur avec fondu, mode veille, aperçu) : livré (README « Audyn — étape 3 »), à valider sur téléphone.
- Amélioration 8.2 « Audyn / Histoires du soir » — **étape 4 sur 4** (histoires du soir dans l'espace Kids, hors limite quotidienne, temps compté à part, minuteur par enfant autorisé ou arrêt automatique par le parent, ligne dans l'e-mail hebdomadaire) : livré (README « Audyn — étape 4 »). **Idée 8.2 terminée** ; à valider sur téléphone.
- Amélioration 2.6 « Pour vous » : rangée d'accueil calculée depuis les favoris et « à regarder plus tard » (site + application) : livré (README « Amélioration 2.6 »), à valider avec de vrais comptes.
- Amélioration 4.2 « Événements en direct » — **étape 1 sur 4** (module `events` : gestion, liste/fiche publiques, agenda .ics, « Me rappeler », rediffusion rattachée) : livré (README « Événements en direct — étape 1 »). Suite : site, rappels, application.
- Amélioration 4.2 « Événements en direct » — **étape 2 sur 4** (site : /events, fiche avec direct intégré et décompte, Studio, bande d'accueil, menu) : livré (README « Événements en direct — étape 2 »). Suite : rappels (notification + e-mail), application.
- Amélioration 4.2 « Événements en direct » — **étape 3 sur 4** (rappels aux inscrits : « jour », « ça commence », annulation ; notification + e-mail) : livré (README « Événements en direct — étape 3 »). Suite : application mobile.
- Amélioration 4.2 « Événements en direct » — **étape 4 sur 4** (application mobile : liste, fiche, direct intégré, Me rappeler, agenda, bande d'accueil, menu) : livré (README « Événements en direct — étape 4 »). **Idée 4.2 terminée** ; à valider sur vrais appareils.
\n- Amélioration 5.3 « Publicités : rapport annonceur » — **étape 1 sur 2** (ciblage par langue de l'application, chiffres par langue dans l'admin) : livré (README « Publicités — étape 1 »). Suite : lien de suivi et PDF pour l'annonceur.\n
- Amélioration 5.3 « Publicités : rapport annonceur » — **étape 2 sur 2** (lien de suivi secret, page de rapport sans compte, PDF) : livré (README « Publicités — étape 2 »). Idée 5.3 terminée.
- Amélioration 6.9 « Administration : recherche globale (Ctrl + K) et actions en masse » : livré (README « Administration — recherche globale et actions en masse »).
- Amélioration 7.2 « Tests A/B » — **étape 1 sur 4** (moteur, écran Admin → Tests A/B, zone « bannière de l'accueil visiteur », mesure des inscriptions) : livré (README « Tests A/B — étape 1 »). Suite : page Tarifs, application mobile, test de prix.
- Amélioration 7.2 « Tests A/B » — **étape 2 sur 4** (page Tarifs : textes, formule mise en avant, ordre des formules) : livré (README « Tests A/B — étape 2 »). Suite : application mobile, test de prix.
- Amélioration 7.2 « Tests A/B » — **étape 3 sur 4** (application mobile : écran « Créer un compte », mise à jour en ligne) : livré (README « Tests A/B — étape 3 »). Suite : test de prix.
- Amélioration 7.2 « Tests A/B » — **étape 4 sur 4** (test de prix : prix Stripe par variante, abonnés / revenu mesurés, « garder » applique les prix) : livré (README « Tests A/B — étape 4 »). **7.2 terminée.**
- Amélioration 6.8 « Audit de vitesse et d'accessibilité » : livré (README « Audit de vitesse et d'accessibilité » ; `ops/audit/`). Mobile : performance 80 → 88, CLS 0,18 → 0,01, accessibilité 100. Reste : blocage du fil principal sur mobile, décalage de l'en-tête membre sur ordinateur.
- Projet « Menus » — **étape 1 sur 3** (Admin → Menus : menus nommés, 6 emplacements, sous-menus déroulants, liens catalogue / pages / écrans d'appli ; site et PWA) : livré (README « Menus — étape 1 »). Suite : étape 2 application mobile, étape 3 finitions.
- Projet « Menus » — **étape 2 sur 3** (application mobile : menu ☰ avec sous-menus dépliables et onglets du bas lus depuis Admin → Menus ; mise à jour en ligne) : livré (README « Menus — étape 2 »). Suite : étape 3 finitions.
- Projet « Menus » — **étape 3 sur 3** (finitions : l'ancien éditeur I4 renvoie vers Admin → Menus et signale les emplacements remplacés) : livré (README « Menus — étape 3 »). **Projet Menus terminé.**
- Studio → Nouvelle vidéo : titre, intervenant et description lus automatiquement depuis le lien collé (YouTube, Vimeo, Dailymotion, archive.org, autres sites) : livré (README « Nouvelle vidéo : titre, intervenant… »).
- Studio → Nouvelle vidéo : titre et description lus dans la langue de la vidéo (version localisée YouTube si elle existe) : livré (README « Nouvelle vidéo : titre et description dans la langue de la vidéo »).
- Audit de novembre 2026 — étape 1 (rapport) et **étape 2 (nettoyage)** : fichiers obsolètes, textes et styles morts, code mort, Dockerfile en double supprimés ; README raccourci, historique dans `docs/historique/ETAPES.md` : livré (`docs/AUDIT-2026-11.md`). Anciens réglages de menus (I4) retirés : Admin → Menus est le seul endroit. Reste : étapes 3 (optimisations), 4 (sécurité), 5 (navigation et parcours).
- Audit de novembre 2026 — **étape 3 (optimisations)** : accueil 342 → 152 Ko de JavaScript, Admin 412 → 140 Ko, styles du Studio et de l'admin sortis de la feuille publique, textes un par ligne, bibliothèques à jour : livré (`docs/historique/ETAPES.md`). Reste : étapes 4 (sécurité) et 5 (navigation et parcours).
- Audit de novembre 2026 — **étape 4 (sécurité)** : droits des 689 routes balayés (aucune faille), 3 corrections (adresse réelle des visiteurs pour les limites de débit, frein aux essais de mot de passe par compte, temps de réponse de la connexion), 4 tests permanents, script `ops/audit/security-check.sh` : livré (`docs/historique/ETAPES.md`). Reste : étape 5 (navigation et parcours) ; à décider : zod 4.
- Navigation (audit étape 5) — décisions d'Epok du 11/11 et **lots A, B, C** : Studio en 5 groupes, Admin en 6, en-tête Kids pour le parent, vocabulaire d'Apprendre : livré. Reste : D page Catalogue à onglets, E rubrique Pratique + menu à 5, F menu latéral lié à la rubrique et lecteur pleine largeur, G même barre sur le site téléphone et l'application.
- Navigation — **lots D, E, F** : cinq destinations (Accueil, Catalogue, Apprendre, Pratique, Ma bibliothèque), onglets de rubrique, page Pratique et /adhkar, menu latéral par destination en accordéon, lecteur pleine largeur, bouton Kids dans l'en-tête du téléphone : livré. Reste : lot G (application mobile alignée).
- Navigation — **lot G** et retrait du Coran / adhkar d'Apprendre : application mobile aux cinq onglets du site (Accueil, Catalogue, Apprendre, Pratique, Bibliothèque), écran Pratique, compte dans le menu ☰ ; Apprendre à quatre groupes sur le site et l'application, anciens liens redirigés : livré. Navigation (audit étape 5) terminée. Reste à vérifier sur un vrai téléphone.
- Audit — points reportés (12/11) : **API passée à zod 4** (faille « épuisement mémoire » fermée, 0 faille connue dans l'API, comportement gardé : `patchOf`, `isoDateTime`, messages par défaut en français) et **Studio : « Sous-titres » et « Corrections » réunis** en une rubrique à deux onglets : livré. Reste : cookies YouTube pour la transcription en échec.
- Import — **voix française de la plateforme d'origine** (12/11) : à l'import, la piste audio française de YouTube est prise quand elle existe (case cochée d'origine) ; bouton « Récupérer la voix française » pour une vidéo déjà importée ; le doublage maison est retiré quand elle fait double emploi ; les sous-titres sont refaits sur la piste française : livré. Reste : essai réel sur le VPS (téléchargement depuis YouTube non testable en développement).
- Audyn — **son d'une vidéo importé depuis un lien** (12/11) : YouTube, archive.org, Vimeo, Dailymotion, autre site ou lien direct ; son seul en MP3, voix française en priorité, playlist et élément archive.org découpés en chapitres, image de la vidéo en couverture carrée sur fond flou, création d'un contenu depuis un lien : livré. Reste : essai réel sur le VPS.
- Audyn — **découpage selon les chapitres de la vidéo** (12/11) : un MP3 par chapitre YouTube (titres de l'auteur), case cochée d'origine, bouton « Redécouper » pour les contenus déjà importés (remplacement à sa place, refus sans chapitres avant tout téléchargement) : livré. Reste : essai réel sur une vidéo YouTube à chapitres.
- Audyn — **« Continuer l'écoute »** (site et application, livres commencés sur l'appareil) et **import d'une chaîne ou d'une playlist** (un contenu par vidéo : son, chapitres, titre, auteur, description, couverture ; catégorie, accès et publication choisis à l'import) (12/11) : livré. Reste : essai réel sur une chaîne YouTube ; position sur le compte (non demandé).
- **Descriptions reprises des vidéos** (import chez nous, YouTube/Vimeo/Dailymotion/archive.org, Audyn depuis un lien ; rattrapage automatique des vidéos sans description) et **catégories Audyn gérées** (ajouter, renommer, supprimer, liste déroulante) (12/11) : livré.
- Audyn dans **Android Auto** (12/11) : application 0.18.0 avec service média (Continuer l'écoute, catégories, reprise, chapitres au volant, recherche vocale). Reste : essai en voiture ; publication Play Store pour le grand public.
- Audyn — **import d'une chaîne : catégorie et détail par vidéo**, titres YouTube en français (13/11) : livré.
- Audyn — **page redessinée comme le catalogue vidéo** (bannière, rangées, vignettes 16:9), menu « Audyn » (13/11) : livré.
- Audyn — **YouTube qui bloque le serveur** : file en pause au lieu d'échecs, reprise à l'ajout des cookies, relance des échecs (13/11) : livré.
- Studio → Audyn : **liste redessinée comme « Contenus »** (tableau, filtres, actions groupées) (13/11) : livré.
- Application Android **aussi pour les appareils 32 bits** (autoradios, tablettes, téléphones d'entrée de gamme), version 0.18.1 (13/11) : livré.
- Application : abonnement relu dans « Mon compte », erreurs de l'application dans Admin → Erreurs (13/11) : livré ; « Mon compte → accueil » sur l'autoradio : en diagnostic.
- Application : **« Mon compte » dans la barre du bas**, menu ☰ allégé en trois groupes (13/11) : livré.
- Audyn — **titres et descriptions en français repris de la vidéo** (import d'une chaîne, bouton pour les contenus déjà importés) (13/11) : livré.
- **Chaînes TV en direct 24 h/24** (La Mecque, Médine… : page « En direct », site et application, Studio → Chaînes TV en direct) (13/11) : livré ; liens des chaînes à ajouter par Epok.
- Prière : **adhan même en silencieux ou vibreur** (Android, volume du réveil) (13/11) : livré ; iPhone impossible (alertes critiques réservées par Apple).
- **Application TV — TV-1** (socle, connexion par code, accueil, fiche, lecture et reprise ; application 0.19.0) (13/11) : livré. Suite : TV-2 catalogue et recherche, TV-3 direct et Audyn, TV-4 Kids.
- **Application TV — TV-2** (catalogue, recherche, tailles adaptées aux télés) (14/11) : livré. Suite : TV-3 direct et Audyn, TV-4 Kids.
- **Application TV — TV-3** (chaînes en direct et Audyn sur la télé) (14/11) : livré. Suite : TV-4 Kids.
- **Application TV — TV-4** (espace Kids sur la télé, verrouillé par le code parental) (14/11) : livré. Application TV terminée (TV-1 à TV-4).
- **C-1 — Contenus payants à l'unité, côté serveur** (achat / location, prix abonnés, Stripe, remboursement) (14/11) : livré. Suite : C-2 écrans du site, C-3 appli et télé.
- **C-2 — Contenus payants à l'unité, écrans du site** (achat / location sur les fiches, Studio, Mes achats, Admin → Ventes) (14/11) : livré. Suite : C-3 appli et télé.
- **C-3 — Contenus payants à l'unité dans l'application et sur la télé** (prix, achat sur le site, accès ouvert au retour, Mes achats) (14/11) : livré. C terminé.
- **D — Pages légales** (mentions, CGV/CGU, confidentialité ; fr / en / ar ; remplies par Admin → Paramètres → Informations légales) (14/11) : livré. Reste côté Epok : saisir les informations, choisir un médiateur, relecture juridique.
- **TV en direct indépendante** (page /live, menus, Studio → TV en direct, application ; sans le module « Événements en direct ») (14/11) : livré.
- **N1 — Menu à 5 et « En direct » dans le Catalogue** (TV + événements sur /live, barre du bas avec Compte sur le site comme dans l'application) (15/11) : livré. Suite : N2 Apprendre en 3 onglets (plan : docs/SIMPLIFICATION-PLATEFORME-2026-11.md).
- **N2 — Apprendre en 3 onglets** (Aujourd'hui · Réviser · Mes progrès, sans sous-onglets ; anciennes adresses conservées) (15/11) : livré sur le site. Suite : N3 accueil allégé ; l'application suivra en N7 ; séance de révision unique plus tard.
- **N3 — Accueil allégé** (une carte « À faire aujourd'hui », une seule bande de saison, rangées en double et tuiles de formats retirées) (16/11) : livré. Suite : N4 Catalogue.
- **N4 — Catalogue avec filtres** (formats, thèmes, sous-thèmes en puces, combinables ; une seule grille par thème) (16/11) : livré. Suite : N5 Bibliothèque en 4 onglets et Compte en 3.
- **N5 — Bibliothèque en 4 onglets et Compte en 3** (« Ma liste » = favoris + plus tard ; chaînes suivies dans Catalogue → Chaînes ; réglages de la prière sur la page Prière ; anciennes adresses reprises) (16/11) : livré sur le site. Suite : N6 page vidéo (dont un seul bouton « Ma liste »).
- **N6 — Page vidéo** (3 onglets : À propos · Mes notes · Questions ; un seul bouton « Ma liste » ; fin de vidéo : quiz → que faire → épisode suivant) (16/11) : livré sur le site. Suite : N7 application téléphone et télé alignées.
- **N7 — Application téléphone et télé alignées** (Apprendre 3 onglets, accueil allégé, bibliothèque avec « Ma liste », compte 3 onglets, page vidéo) (16/11) : livré (mise à jour à distance). Simplification N1–N7 terminée ; suite : retours d'Epok, puis séance de révision unique (quiz + cartes).
- **D1 / D1-bis — Planches de design** (16/11) : comparaison bleu / noir et or, puis nouvelle charte « Mejliss bleu » (https://claude.ai/artifact/UM9NJUsQctX5AgrVm49QLv).
- **D2 — Thème « Mejliss bleu »** (16/11) : nouvelle charte appliquée à tout le site comme thème activable et réversible (Admin → Paramètres → Général). Suite : D3 mises en page de l'accueil et d'Apprendre selon la planche, puis application et télé.
- **D3 — Thème bleu en streaming bleu nuit** (17/11) : planches D1-ter, puis accueil (vidéo à la une plein écran, rangées, « Nos univers »), vignettes (affiche de secours par vidéo) et page vidéo (étiquettes, trois cartes Apprendre) ; plus de menu latéral sur ordinateur dans ce thème. Suite, lot par lot : Catalogue, Apprendre, Kids, application téléphone, télé.
- **D4 — Catalogue du thème bleu** (17/11) : champ de recherche (titres, intervenants, transcriptions), filtres en puces, mosaïque « À la une », grille complète. Suite : Apprendre, Kids, application téléphone, télé.
- **D5 — Source des vidéos et audios dans Studio** (18/11) : ligne « Source » cliquable sur la fiche d'une vidéo (lue ailleurs ou copiée chez nous) et sous chaque chapitre Audyn importé par lien ; jamais sur le site public.
- **P1 — Thème « Premium » (V20), lot 1** (19/11) : thème autonome, reproduction exacte de la maquette V20 (feuille d'origine convertie, en-tête, accueil, pied de page, barre du bas) avec les vraies données ; écrans pas encore refaits aux couleurs V20. Suite : catalogue et fiche, Apprendre, Kids, abonnement et profil, lecteur, application TV.
- **P1 — Thème « Premium » (V20), lot 2** (19/11) : catalogue (thèmes avec leur nombre réel de vidéos, formats, tri, grille / liste), liste des séries et fiche série de la maquette V20, avec les vraies données ; API : tri du Catalogue et `GET /talks/facets`. Suite : Apprendre, Kids, abonnement et profil, lecteur et fiche vidéo, application TV.
- **P1 — Thème « Premium » (V20), lot 3** (20/11) : Apprendre (« Mon espace Apprendre » de la maquette : progression, à faire, parcours = séries suivies, révisions, outils, bilan) et bandeau V20 des onglets Réviser / Mes progrès, vraies données seulement. Web uniquement. Suite : Kids, abonnement / inscription / profil, lecteur et fiche vidéo, application TV.
- **P1 — Thème « Premium » (V20), lot 4** (20/11) : Mejliss Kids côté enfant (en-tête Kids, bandeau, pastilles de vraies rubriques, rangées de vraies vidéos de l'âge de l'enfant) ; le reste de l'accueil Kids garde ses fonctions. Web uniquement. Suite : abonnement / inscription / profil (vrais prix), lecteur et fiche vidéo, application TV.
- **P1 — Thème « Premium » (V20), lot 5** (20/11) : Formules, connexion / inscription et Mon compte au style V20 (panneaux dégradés, boutons arrondis) ; la maquette n'ayant pas ces écrans, seul son style est appliqué aux vraies pages. Web uniquement. Suite : lecteur et fiche vidéo, application TV.
- **P1 — Thème « Premium » (V20), lot 6** (20/11) : lecteur et page vidéo `/talks/<id>` à la mise en page V20 (cadre du lecteur, titre, actions, carte Apprendre, panneau latéral, « À suivre »), vrai lecteur et toutes les fonctions conservés. Web uniquement. Suite : application TV (refonte en pause).
- **P1 — Thème « Premium » (V20), lot 7 — application TV (TV-R)** (20/11) : écrans TV refaits en bleu nuit (barre latérale fine, accueil à la une, catalogue, recherche, direct, audio, compte, fiche vidéo, lecteur, Kids), vraies données. Application seulement (APK / mise à jour à distance), aucun redéploiement DockPanel.
- **Catalogue (cahier des charges du 20/11) — phase 1 sur 7** (20/11) : modèle de catégories unique, 14 catégories adultes + 10 univers Kids avec sous-catégories (slugs stables), tranches Kids 3-5 / 6-8 / 9-12 / 13-15, plafond de catégories supprimé, anciennes catégories remplacées (copie dans `legacy_catalogue_backup`). Suite : 2 administration, 3 catalogue adulte, 4 catalogue Kids, 5 recherche et filtres, 6 collections et Apprendre, 7 responsive, TV et SEO.
- **Catalogue — phase 2 sur 7** (20/11) : administration de la taxonomie (écran Admin → Catégories complet, API protégée : slugs uniques, ordre, traductions FR/EN/AR, SEO, images, activation, vidéos multi-catégories, suppression sans perte). Suite : 3 catalogue adulte, 4 Kids, 5 recherche, 6 collections + Apprendre, 7 responsive / TV / SEO.
- **Catalogue — phase 3 sur 7** (20/11) : catalogue adulte (pages /catalogue/<slug> avec sous-catégories, pagination, SEO, états vides ; tuiles avec vrais compteurs ; API publique FR/EN/AR ; sitemap). Suite : 4 Kids (fait), 5 recherche et filtres, 6 collections + Apprendre, 7 responsive / TV / SEO.
- **Catalogue — phase 4 sur 7** (20/11) : catalogue Kids (les 10 univers lus dans `categories`, tranches d'âge côté serveur, tuiles, page d'un univers, page d'une série ; ancien écran Rubriques Kids retiré). Suite : 5 recherche et filtres, 6 collections + Apprendre, 7 responsive / TV / SEO.
- **Catalogue — phase 5 sur 7** (20/11) : recherche et filtres (langue, audio, sous-titres, durée, niveau, progression, ressources ; choix gardés dans l'adresse ; recherche Kids plus tolérante). Suite : 6 collections + Apprendre, 7 responsive / TV / SEO.
- **Catalogue — phase 6 sur 7** (20/11) : collections dynamiques (manuelles, automatiques, saisonnières, personnalisées ; 22 collections du cahier en brouillon) et fiche vidéo reliée à Apprendre (leçon suivante, bilan). Suite : 7 responsive / TV / SEO.
- [x] Design V22 (thème Premium, 20/11/2026) — fiche vidéo en deux colonnes, accueil et catalogue OTT, menu transparent, hub Shorts ; correctifs du 20/11 : fiche, une immersive HD, miniature d'origine à l'import (n° 297).
- [x] Back-office Premium, lot 1 (Admin + Studio, 20/11/2026) — menu, barre du haut (recherche Ctrl K, cloche d'alertes réelles, applications, compte), cartes, tableaux, formulaires d'après la maquette. Lots 2 (écrans clés) et 3 (le reste) à venir sur « go ».

- Back-office Premium, lot 2 (Vue d'ensemble, Utilisateurs, Studio tableau de bord, Mes contenus + fiche rapide) : fait 21/11. Lot 3 sur « go ».

- Back-office Premium, lot 3 (éditeur plein écran, rythme commun des écrans) : fait 21/11. Lot 3b (contrôles d'éditeur de la maquette absents) sur « go ».

- Back-office Premium, « maquette exacte » lot A (Vue d'ensemble et Utilisateurs recomposés à l'identique, feuille bo-mock.css + kit React) : fait 21/11. Écrans suivants par lots, sur « go ».

- Back-office Premium, « maquette exacte » lot B (Statistiques, Revenus / rémunération, Catégories et formats, Intervenants, Veille) : fait 21/11. Suite par lots, sur « go ».

- Back-office Premium, « maquette exacte » lot C (Coran, Adhkar, Ramadan, Saisons, Vendredi : titre, chiffres réels, panneau) : fait 21/11. Suite par lots, sur « go ».

- Back-office Premium, lot C recomposé comme la maquette (Coran, Adhkar, Ramadan, Saisons, Vendredi : composition intérieure complète, remplace l'habillage en cadre) : fait 21/11. Suite par lots (Publicités, Tests A/B, Cartes cadeaux, Ventes à l'unité, Parrainage), sur « go ».

- Back-office Premium, lot D recomposé comme la maquette (Publicités, Tests A/B, Cartes cadeaux, Ventes à l'unité, Parrainage) : fait 21/11. Suite : Régions, Automatisations, Apparence, Pages, Menus, Textes, Légal… sur « go ».

- Back-office Premium, lot E recomposé comme la maquette (Régions, Automatisations, Menus, Pages) : fait 21/11.
- Back-office Premium, lot F recomposé comme la maquette (Apparence, Textes, Légal, Fonctionnalités, Modules) : fait 21/11.
- Back-office Premium, lot G recomposé comme la maquette (Paramètres, Santé, Erreurs, Questions IA, Audit) : fait 21/11.
- Back-office Premium, lot H recomposé comme la maquette (Studio : Tableau de bord, Contenus, Nouvelle vidéo) : fait 21/11.
- Back-office Premium, lot I recomposé comme la maquette (Studio : Fiche, Séries, Shorts, Collections, Sous-titres) : fait 21/11.
- Back-office Premium, lot J recomposé comme la maquette (Studio : Activité, Corrections, Doublage, Audyn) : fait 21/11.
- Back-office Premium, lot K recomposé comme la maquette (Studio : Revenus, Quiz, Ouvrages, Rappels, Pratique, Références) : fait 21/11.
- Back-office Premium, lot L recomposé comme la maquette (Studio : Modération, Événements, TV en direct, Paramètres, Chaînes, Stockage) : fait 21/11. 
- Back-office Premium, lot M recomposé comme la maquette (Studio, pages de détail : ouvrage, série, contenu Audyn, doublage d'une vidéo) : fait 21/11.
- Éditeur de montage, lot 3b (nom, vitesse, opacité, corrections colorimétriques par extrait) : fait 21/11 (voir registre n° 315 pour ce qui n'est pas testé).
- Thème Premium, filtres du Catalogue (phase 5) : fait 21/11. Restent : écrans Apprendre « verrouillé » / « visiteur », Kids (illustration, rubriques réelles), arabe.
- Thème Premium, Apprendre (écrans « verrouillé » et « visiteur ») : fait 21/11. Restent : Kids (illustration du bandeau, rubriques réelles), arabe des autres écrans.
- Thème Premium, Kids : bandeau avec choix « illustration » (défaut) ou vidéo mise en avant : fait 21/11. Restent : essai Kids avec vraies rubriques et sortie par code parental, arabe des autres écrans.
- Thème Premium, Kids : essai avec vraies rubriques et sortie par code parental : fait 21/11 (aucun changement de code). Restent : arabe des autres écrans Premium, petits restes du back-office, phase 7 du catalogue.
- Thème Premium, arabe : contrôle de 44 écrans (site + back-office) fait 21/11, un défaut corrigé (pastille des Modules). Restent : petits restes cosmétiques du back-office, phase 7 du catalogue.
- Thème Premium, back-office : fils d'Ariane Quiz / Pratique / Références / Rappels, plage horaire de l'Activité, Frames.js retiré : fait 21/11. Reste : phase 7 du catalogue.
- Studio : sélecteur de catégories compact (vidéo et série) ; back-office Premium : polices ×1,2 : fait 21/11.
- **Catalogue — phase 7 sur 7** (21/11) : titre / description / canonique de /catalogue, pages filtrées en noindex, rangées « collection » de l'API Kids reconnues par l'application et la télé, essais à 820 et 1920 px. **Cahier des charges du catalogue terminé.** Restent : relecture des catégories par Epok, traductions EN / AR, 32 dessins animés à classer.
- Catalogue : noms EN / AR des 241 catégories (migration 123, propositions IA à valider) : fait 21/11. Reste : afficher ces noms traduits sur le site et l'application adultes.
- Back-office Premium : police Poppins : fait 23/11.
- Catalogue : noms de catégories traduits (EN / AR) sur le site et l'application : fait 23/11.
- Back-office : reste de gauche à droite quand le site est en arabe (textes français) : fait 23/11.
- Catalogue : ItemList des pages de catégorie, accueil Kids Premium à 1920 px : fait 23/11 (hreflang abandonné).
- Back-office Premium, groupe B : Stockage, Chaînes, Doublage par vidéo, fiche Audyn, fiche ouvrage, détail série recomposés : fait 23/11.
- Back-office Premium, groupe A, point 1 : Statistiques (6 onglets, rétention par quartile, Shorts, langues, rapports) : fait 23/11.
- Back-office Premium, groupe A, point 2 : Revenus & abonnements (encaissements réels, abonnés, ventes, cartes) : fait 23/11.
- Back-office Premium, groupe A, point 7 : Fonctionnalités — onglets Dépendances et Historique : fait 23/11.
- Back-office Premium, groupe A, point 5 : Textes — filtre « À vérifier » (absents, identiques au français, variables) : fait 23/11.
- Back-office Premium, groupe A, point 1 : Validation des Shorts (réglage, file « À valider », motif de refus) : fait 23/11.
- Validation des Shorts : notification à l'auteur (push + e-mail) et relecture en lot : fait 23/11.
- Séries à plusieurs saisons (fiche série Premium : onglets de saison, avancement, saison suivante) : fait 23/11.
- Légal : historique des versions des pages légales et matrice de consentement : fait 23/11.
- Pages : référencement (image de partage, noindex, aperçu Google, contrôles) et historique avec résumé des changements : fait 23/11.
- Apparence : onglets Couleurs / Typographies / Composants / Mise en page et pages d'essai (/apercu-theme) : fait 23/11.
- Publicité : onglets Créations / Ciblage / Rapports (courbe 30 jours, ciblage par langue en un clic) : fait 23/11.
- Publicité : ciblage par pays (fuseau du téléphone) et appareil, durée de visionnage, conversions inscription/achat, thème classique à onglets : fait 23/11.
- Kids & familles : nouvel écran Admin d'ensemble de l'espace enfant (familles, tranches d'âge, usage, contrôle parental, catalogue), chiffres agrégés sans identité : fait 23/11.
- Qualité des sous-titres : nouvel onglet Studio → Sous-titres → Qualité (note par langue, défauts de lisibilité, traductions incomplètes, détail des sous-titres à corriger) : fait 23/11.
- Shorts (thème Premium) : lecteur en carte dans le hub et pastilles de thèmes (catégories principales de la vidéo du short) : fait 23/11.
- Qualité des sous-titres : score de confiance de Whisper par phrase (migration 128, transcripteur, défaut « reconnaissance incertaine ») : fait 23/11.
- Thème Premium : progression réelle sur les cartes du Catalogue et des Séries ; correctif du jeton sur /me/learning (accueil, page série) : fait 23/11. Fin de l'ordre convenu pour les points back-office / Premium (hors points mis de côté).
- Studio → Activité : relance en lot des tâches en échec (cases à cocher, « Relancer la sélection ») : fait 23/11.
- Stockage des vidéos sur N0C Storage (PlanetHoster) : étape 0 (diagnostic `ops/n0c`) livrée 23/11 ; basculement et copie après le résultat.
- Accueil Premium : ancien encart Kids avec vidéos rétabli (bannière illustrée en repli) : fait 24/11.
- Éditeur visuel no-code (audit `docs/AUDIT-EDITEUR-VISUEL-2026-11.md`) : étape 1 faite 24/11 — thème Premium réglable (10 couleurs par rôle + polices, catalogue de polices) et choix du thème déplacé dans Apparence ; étape 2 faite 24/11 — éditeur visuel plein écran `/editeur` (glisser-déposer, plan, annuler/rétablir, tailles d'écran, langues, thème en direct ; à valider par Epok). Étape 3 faite 24/11 — bloc Colonnes (1 à 4, empilées sur téléphone), 7 modèles de sections, style de section (image de fond, ombre, bordure, hauteur) ; à valider par Epok. Étape 4a faite 24/11 — accueil Premium recomposable en blocs (8 sections « Premium : … », identique à l'actuel tant qu'on n'y touche pas), en-tête, barre mobile et pied Premium pilotés par Admin → Menus ; à valider par Epok. Étape 4b faite 24/11 — Catalogue Premium recomposable en blocs (5 sections « Catalogue : … », identique à l'actuel tant qu'on n'y touche pas) et zones avant/après sur toutes les pages vidéo, série et catégorie (emplacements `/conferences/*`, `/series/*`, `/catalogue/*`, migration 129) ; l'intérieur de la page vidéo reste fixe ; à valider par Epok. Étape 5 faite 24/11 — finitions : police par bloc, survol, animations d'apparition, espaces / hauteur / alignement par appareil (tablette, téléphone), droits des modérateurs (brouillons seulement, réglage désactivé d'origine) ; à valider par Epok. **Plan de l'éditeur visuel terminé.** Étape 6a faite 24/11 — style par élément (titres, textes, boutons, images) et colonnes dans les colonnes (2 niveaux) ; à valider par Epok. Étape 6b faite 24/11 — fiche vidéo composable : page « Fiche vidéo » en 5 sections (lecteur et titre, messages, contenu et Apprendre, à suivre, livres) réordonnables, masquables, stylables, avec des blocs libres entre elles ; à valider par Epok. Reste : découper la fiche en sections plus fines. **Plan « éditeur complet » (24/11, demande d'Epok) : lot A faite — toutes les pages du site dans l'éditeur (Kids compris, blocs simples seulement) ; lot B faite 24/11 — modèles de sections et de pages enregistrables, sections globales ; lot T faite 24/11 — thèmes uploadables .zip (contrôle, installation, activation, retour en arrière), thème d'exemple « Aurore » et guide pour IA généré depuis le code (`api/theme-kit/`) ; à valider par Epok ; lot C faite 24/11 — 7 pages à fonctions en sections (Tarifs, Compte, Bibliothèque, Apprendre, Série, Chaîne, Collection), thèmes `pages.func` ; à valider par Epok ; lot X1 faite 24/11 — extensions déclaratives .zip (blocs gabarit HTML sûrs, blocs composés / de données, réglages, fonctions activables, textes, CSS limité à leurs classes), kit et guide pour IA ; à valider par Epok ; suite dans l'ordre : X2 extensions serveur isolées (à décider), D édition directe des textes.**
- **Thème Premium — accueil d'après la maquette V22** (24/11) : Shorts en tuiles de la maquette, 2 sélections à 2 affiches intercalées entre les rangées, bandeau « La découverte continue. », 2 nouveaux blocs d'éditeur (sélection, découverte) ; à valider par Epok. Reste : Catalogue (capture de la maquette à fournir).
- **Thème Premium — page vidéo d'après la maquette V22** (24/11) : barre du haut, bloc titre, panneau d'épisodes numérotés, carte « Votre parcours », « À découvrir ensuite » en cartes ; à valider par Epok. Reste : onglets Chapitres / Réglages du panneau, puis Catalogue (capture à fournir).
- **Page vidéo — onglets rangés** (24/11) : Résumé · Descriptif · Notes · Questions · Transcription · À propos (dernier) ; panneau Premium à onglets Épisodes · Chapitres · Réglages ; extrait SEO en bas de page. Voir ligne 365 du registre.
- **Page d'une collection immersive** (24/11) : en-tête plein écran à fond d'affiche, boutons Commencer/Partager, grille numérotée, autres collections (thème Premium). Voir ligne 366 du registre.
- **Liste des collections immersive** (25/11) : une plein écran, pastilles, filtres par type, rangées de grandes cartes (thème Premium). Voir ligne 367 du registre.
- **Collections sur l'application mobile et TV** (25/11) : rangée d'accueil, accès Catalogue, écrans immersifs (liste + détail) sur téléphone ; menu, accueil, liste et détail sur la télé. Voir ligne 368 du registre.
- **Relecture complète de la plateforme** (25/11) : 3 relectures indépendantes ; corrections page vidéo, SSRF IPv6, jeton conservé, workflows. Points restants au registre (369 à 372).
- Catégories automatiques (l'IA propose ; application automatique au-dessus d'un seuil, annulable ; adultes et Kids ; module `autocat`) : livré 26/11 (ETAPES.md), réglages désactivés par défaut, à essayer sur de vraies vidéos.
- Accueil Premium : vignettes alternées (horizontales plus grandes / verticales), survol avec extrait, une et sélections en extrait vidéo après 2 s, intitulés de rangées gris clair : livré 26/11 (ETAPES.md).
- ✅ **Import de shorts YouTube — étape A** (26/11) : shorts autonomes (sans conférence), catégories, Kids, copie chez nous ou lecture depuis YouTube, droits obligatoires. Module shorts 1.2, migration `004_standalone`. Déploiement : API, web, transcriber. Suite : B (séries avec saisons), C (autres sites).
- ✅ **Import de séries YouTube — étape B** (26/11) : liste de lecture / page série → série + saisons + épisodes, saisons détectées dans les titres ou indiquées à la main, copie chez nous au choix par épisode, droits obligatoires. Module series 1.1, migration `001_import`. Déploiement : API, web, transcriber. Suite : C (autres sites : Vimeo, archive.org…).
- ✅ **Import de séries d'autres sites — étape C** (26/11) : Vimeo, Dailymotion, archive.org + liste d'adresses (tout site public, copie d'office). Déploiement : API, web (transcriber inchangé depuis B). Import YouTube terminé (A shorts, B séries, C autres sites).
- ✅ **Profils adultes « Qui regarde ? » — étape 1 : API** (28/11) : profils illimités par compte, données séparées, abonnement hérité ; étapes 2 (site), 3 (appli), 4 (télé), 5 (finitions) à suivre sur « go ».
- ✅ **Profils adultes « Qui regarde ? » — étape 2 : site** (28/11) : page /profils, gestion des profils, garde de démarrage, lien dans le menu ; étapes 3 (appli), 4 (télé), 5 (finitions) à suivre sur « go ».
- ✅ **Profils adultes « Qui regarde ? » — étape 3 : appli mobile** (28/11) : écran des profils, garde au lancement, lien dans le menu ; étapes 4 (télé), 5 (finitions) à suivre sur « go ».
- ✅ **Profils adultes « Qui regarde ? » — étape 4 : télé** (28/11) : écran des profils à la télécommande, garde au lancement, bouton dans Compte ; étape 5 (finitions) à suivre sur « go ».
- ✅ **Profils adultes « Qui regarde ? » — étape 5 : finitions** (28/11) : retour au profil précédent après Kids, profils Kids rattachés au compte partout, aucun e-mail vers un profil. **Projet profils terminé** ; à valider par Epok (tests API jamais exécutés).
- ✅ **Profils adultes « Qui regarde ? » — étape 6 : notifications par profil** (28/11) : notifications réglables par profil, e-mails réservés au titulaire, appareil rattaché au profil actif ; à valider par Epok (tests API jamais exécutés).
- ✅ **Mejliss Kids — verrou de validation des contenus** (30/11, étape 2) : tout contenu Kids nouveau ou modifié est caché tant que l'administrateur ne l'a pas validé (Admin → Kids & familles → Validation) ; contenus déjà en ligne conservés « à relire ». À essayer par Epok après déploiement. Suite sur « go ».
- ✅ **Mejliss Kids — limites du verrou** (30/11) : jeton de lecture enfant, univers / thèmes / collections à valider, saisons, descriptions automatiques, message dans le Studio, validation en FR / EN / AR, coupure des sous-titres de plateforme (YouTube à vérifier sur appareil ; Dailymotion non couvert). Reste ouvert : vidéo changée sur sa plateforme. À essayer par Epok après déploiement.
- ✅ **Mejliss Kids — étape 3** (30/11) : reprise des histoires du soir sur le serveur, quiz des enfants en FR / EN / AR (traductions relues dans le Studio, validation par langue), minutes d'histoires dans le rapport parent, vidéos externes (Dailymotion jamais montré, réglage « vidéos copiées chez nous uniquement », voile et navigation limitée du lecteur enfant, contrôle quotidien de la durée, arrêt après « Masquer »). À essayer par Epok sur appareils réels.
- ✅ **Mejliss Kids — étape 4 : maquettes du Jardin de la foi** (30/11) : maquette interactive (https://claude.ai/artifact/6nbUzXWHf9isaiRU1TziZX) avec les décors V13 (enfantin 3-8 ans, réaliste 9-15 ans) : téléphone (Mon jardin, Activités, Famille) et ordinateur / télévision (Mon jardin, Famille), FR / EN / AR, 1 à 20 plantes (12 par vue, puis pages). Aucun code dans le site. Validé par Epok le 30/11 : le Jardin devient la page d'accueil de l'espace Kids. Suite : étape 5 (moteur de croissance) sur « go ».
- ✅ **Mejliss Kids — étapes 5 et 6 : Jardin de la foi** (30/11) : la plante pousse avec les vidéos, quiz, histoires, actions et le circuit du Ramadan (plafond 10 points par jour, 6 étapes, recul doux par inactivité), onglets Mon jardin · Activités · Histoires · Famille sur le site, le téléphone et la télé, étape de la plante dans le rapport du parent. Déploiement : API (migration 144) puis web. Voir README et registre 409.
- ✅ **Mejliss Kids — étape 7 : quiz thématiques** (01/12) : import des fichiers JSON de ChatGPT, validation langue par langue, jeu à choix mélangés corrigé par le serveur, 2 points au Jardin (une fois par quiz), site + téléphone + télé. Déploiement : API (migration 145) puis web. Voir README et registre 410.
- ✅ **Mejliss Kids — étape 8 : défis du mois** (01/12) : import JSON, validation par langue, « J'ai relevé le défi » → action validée par le parent → 3 points, site + téléphone + télé. Déploiement : API (migration 146) puis web. Voir README et registre 411.
- ✅ **Mejliss Kids — étape 9 : jeux en famille** (01/12) : import JSON, validation par langue, règles + cartes à tirer (réponse cachée), « On a joué ! » = 2 points une fois par jeu, site + téléphone + télé. Déploiement : API (migration 147) puis web. Voir README et registre 412.
- ✅ **Mejliss Kids — étape 10 : Le Grand Voyage (lecture)** (01/12) : import JSON d'une étape par fichier, validation par langue, lecture adaptée à l'âge (fiction de Jeddi / récit / texte coranique séparés), questions corrigées par le serveur, 3 points au Jardin (une fois par étape), site + téléphone + télé. Youssouf d'abord, puis Adam. Déploiement : API (migration 148) puis web. Voir README et registre 413.
- ✅ **Mejliss Kids — étape 11 : la grande aventure (intégration)** (01/12) : entrée depuis le Jardin, sauvegarde par enfant sur le serveur, étapes accomplies (2 points, une fois), « Recommencer » sans recul, protocole de messages v1, limite de temps et pause prière, politique de sécurité propre à `/aventure/`, validation par Epok, site + téléphone (WebView) + télé (Apple TV : message). **Le jeu lui-même n'est pas livré** (essai avec un jeu d'essai). Déploiement : API (migration 149) puis web. Voir README, `docs/KIDS-AVENTURE-PROTOCOLE.md`, registre 414.
- ✅ **Mejliss Kids — import de la livraison ChatGPT du 01/12** : quiz (multi-tranches), 48 défis, 6 jeux, 22 étapes du Grand Voyage importables ; validation d'Epok toujours requise. Images branchées (bandeaux, couvertures, réponses 3-5 ans). Reste : contenus non prêts (Unity V4, hijab V10, plantes assoiffées).
- ✅ **Mejliss Kids — import et validation en lot** (01/12) : plusieurs fichiers JSON d'un coup, sélection, valider / masquer / supprimer en lot, « valider tout ce filtre ». Déploiement : API puis web (pas de migration). Voir registre 417.
- ✅ **Mejliss Kids — hôte de la grande aventure compatible avec le jeu Unity** (01/12) : le site et l'application lisent le format de messages du jeu ; demande à ChatGPT déposée sur `kids/univers`. Reste : étapes accomplies (choix d'Epok), build Unity réel, corrections côté jeu. Voir registre 418.
- ✅ **Mejliss Kids — nouveau design, étape 1** (01/12) : base crème (`kids2.css`), menu avec icônes (barre du bas sur téléphone), accueil « jardin en grand + Arroser + idées du jour », en-tête compact, « Mon jardin » en onglet. Déploiement : `majlistv-web` seul. Reste : les autres pages, variantes d'âge, appli téléphone, TV.
- ✅ **Mejliss Kids — nouveau design, étape 2** (01/12) : Histoires, Quiz, Défis, Jeux, Grand Voyage et Aventure dans le cadre crème commun `KidPage` (menu du bas, cartes blanches ; menu masqué pendant le jeu). Déploiement : `majlistv-web` seul. Reste : Badges, Pause, Sortie, « Qui joue ? », lecteur d'histoire, variantes d'âge, appli téléphone, TV.
- ✅ **Mejliss Kids — nouveau design, étape 3** (01/12) : sortie par code parental et écran « temps de jeu terminé » dans le nouveau design. Déploiement : `majlistv-web` seul. Reste : Badges, pause prière, « Qui joue ? », lecteur d'histoire, variantes d'âge, appli téléphone, TV.
- ✅ **Mejliss Kids — nouveau design, étape 4 : variantes d'âge** (01/12) : 3–5 ans très simple, 9–15 ans sobre, 6–8 ans par défaut. Déploiement : `majlistv-web` seul. Reste : Badges, pause prière, « Qui joue ? », lecteur d'histoire, appli téléphone, TV.
- ✅ **Mejliss Kids — plantes assoiffées intégrées** (01/12) : 12 images de ChatGPT copiées depuis `kids/univers`, `THIRSTY_IMAGES = true` (site et appli). Déploiement : `majlistv-web`. Reste : rendu en capture, TV.
- ✅ **Mejliss Kids — nouveau design, étape 5** (01/12) : lecteur vidéo, histoire, séries, univers, « Qui joue ? » + bouton **pause prière** sur toutes les pages enfant (hors aventure) + 9–15 ans corrigé. Déploiement : `majlistv-web` seul. Reste : textes de la pause à valider par Epok, appli téléphone, TV.
- 🔄 **Mejliss Kids — reprise fidèle des maquettes, lot 1** (01/12) : cadre commun (barre du haut, menu à 4 onglets, sortie avec clavier). Reste : lot 2, chaque page à l'identique. Déploiement : `majlistv-web` seul.
- ✅ **Mejliss Kids — refonte web validée le 01/12** : menu à rubriques, retour partout, accueil et jardin immersifs, trois styles d'âge, « Qui joue ? », espace parents, lecteurs en thème nuit. Déploiement : `majlistv-web` seul. Reste : appli téléphone (Expo) et TV, lecteur d'histoire en capture, arabe 3–5 / 9–15 / parents, appareil réel.
- ✅ **Mejliss Kids — refonte téléphone et télé** (01/12) : barre du bas, menu plein écran, accueil immersif, Pause prière, menu de gauche sur la télé (accueil et jardin) ; à essayer sur appareil réel.
- ✅ **Mejliss Kids — nouvelle base du 02/12** : accueil et 4 rubriques (Regarder, Apprendre, Activités, Histoire du soir) en grandes cartes sur fond de jardin, pour tous les âges ; « Changer de profil » et « Quitter l'espace Kids » toujours visibles (code parent). Site, téléphone, télé. Déploiement : `majlistv-web` (API inchangée) + mise à jour de l'appli. À essayer sur appareils.
- ✅ **Quiz des vidéos et propositions en lot** (05/12) : génération des quiz de plusieurs vidéos d'un coup et validation / refus / suppression en lot des questions proposées (Studio → Questions à relire). Déploiement : `majlistv-api` puis `majlistv-web`.
- 🔄 **Télé : lecteur intégré (YouTube…)** (06/12) : barre de progression, −30 / −10 / +10 / +30, pause / lecture, focus de la télécommande ; à essayer sur la vraie télé.
- ✅ **Télé : accueil refait** (06/12) : bandeau de grandes affiches défilantes (5 vidéos à la une max), vignettes à 4,3 par ligne ; à juger sur la vraie télé.
- 🔄 **Images manquantes (miniatures YouTube expirées)** (21/12) : à vérifier après redéploiement. Ensuite, sur « go » : application mobile puis TV à la charte et à l'agencement du site (alternance des formats conservée).
- 🔄 **Application et TV à la charte et à l'agencement du site ; cases de thèmes retirées** (21/12) : à vérifier sur le téléphone et sur la vraie télé (dont l'arabe sur la TV). Reste hors lot : icône, écran de démarrage, animation du logo (dorés).
- 🔄 **Veille : ajout automatique par chaîne** (22/12) : réglages par chaîne, « tout ajouter », brouillon ou publication directe ; à vérifier après redéploiement.
- 🔄 **Quiz et « Passer à l'action » automatiques** (22/12) : par chaîne et en rattrapage des vidéos publiées, à valider ou publication automatique ; à vérifier après redéploiement.
