# Mejliss Kids — coordination Claude / ChatGPT / Epok

**État : 1er décembre 2026. Document de coordination sur la branche `kids/univers`.**

## Dépôts et branches

| Projet | Emplacement | Règle de modification |
| --- | --- | --- |
| Mejliss TV (plateforme) | `LePubli/majlistv`, branche `main` | **Claude uniquement**. ChatGPT ne pousse jamais sur `main`. |
| Univers Mejliss Kids (ressources, demandes, intégration préparatoire) | `LePubli/majlistv`, branche `kids/univers` | ChatGPT prépare les contenus/illustrations et transmet à Claude ; Claude garde la décision d'intégrer/merger. |
| Jeu Unity « La Grande Aventure » | **Dépôt séparé à confirmer** (suggestion : `LePubli/mejliss-kids-unity`, privé) | Source Unity, FBX/Blender, scripts de jeu, tests, exports et issues propres au jeu ; ne pas mêler à `majlistv/main`. |

Le jeu reste un module de **Mejliss TV**, pas une application Kids autonome. Son intégration future doit respecter le contrat `docs/KIDS-AVENTURE-PROTOCOLE.md` de la plateforme : `init`, `ready`, `save`, `pause`, `resume`, `restart`, `exit`, etc. Les builds Web sont des artefacts de livraison, pas des fichiers à reconstruire depuis le dépôt du site.

## Répartition des responsabilités

| Responsabilité | Responsable | Aide / validation |
| --- | --- | --- |
| Direction artistique des mondes Kids et du jeu, modèles 3D, textures, sons d'ambiance, illustrations | **ChatGPT** | Epok approuve le style et les rendus |
| Système de jeu Unity, caméra, interactions, scènes, performances et export Web | **ChatGPT**, avec aide de **Claude** pour revue et débogage | Epok teste dans Unity Hub |
| Écrans Mejliss TV, profils Kids, Jardin de la foi, progression, sauvegardes hôte, déploiement, intégration | **Claude** | Epok valide ; ChatGPT fournit les assets et JSON |
| Références et contenu religieux | Proposition par ChatGPT ; **validation par Epok avant diffusion** | Sources Coran, Ibn Kathir, Ibn Jarir et ouvrages sunnites à vérifier précisément |
| `majlistv/main` et mise en production | **Claude uniquement** | Epok autorise |

## État réel Unity au 01/12/2026

- **Version de recette manuelle : V3.3 Canaan** pour Unity **6000.6.11f1**. Le jeu s'ouvre, déplacement et saut ont fonctionné ; aucun rouge signalé pour les premières versions.
- **Bug majeur encore ouvert** : l'explorateur et Jeddi n'apparaissent pas dans la vue **Game**. Les maillages FBX de l'explorateur sont présents et visibles dans **Scene** avec rotation locale X=+90°.
- **V3.2 diagnostic confirmé par capture** : caméra active, collision OFF, distance réelle 7,20 m, joueur projeté en x=.50 / y=.42, masque de rendu -1 ; `Mesh Renderer` du vêtement activé et matériau `CanaanV3_ClothTeal` présent. La caméra suit la racine physique, **pas nécessairement les bounds des maillages**.
- **V3.3 non encore testée dans Game** : alignement expérimental des pieds d'après les `Renderer.bounds` ; panneau F8 donne la taille et la projection de la géométrie. Ne pas annoncer le bug résolu sans capture de test.
- **V4 distincte** : des corrections d'intégration et sécurité (pause parentale, sauvegardes hôte, textes FR/EN/AR, build) existent dans une livraison séparée mais **ne sont pas validées dans Unity**, et doivent être rapprochées de la branche de test V3.3 avant stabilisation.
- **Pas de build Unity Web testé**, pas de benchmarks réels PC/mobile/Android TV, pas de qualité AAA atteinte.

## Règles des ressources Kids

- Une seule plateforme, quatre âges : 3–5 et 6–8 (enfantin) ; 9–12 et 13–15 (réaliste).
- Toutes les femmes et filles représentées doivent porter un **hijab opaque couvrant intégralement cheveux et cou**.
- **Aucune représentation** d'Allah, des prophètes, anges ou compagnons ; Jeddi est un guide fictif.
- Le Jardin de la foi concerne tous les âges ; plante par enfant, jardin familial commun, **aucun recul de la plante**. Claude demeure source de vérité pour le code de progression ; aucun changement de règles par ChatGPT sans accord d'Epok.
- Contenu religieux au statut `a_valider`, sans inventer texte sacré, isnad, traduction ou localisation prétendue certaine.

## Travail demandé à Claude / à préparer

1. **Unity** : revoir avec ChatGPT le problème d'absence des personnages dans Game après la capture F8 V3.3 et déterminer si les `Renderer.bounds`, le culling ou l'orientation import sont en cause.
2. **Versioning** : créer ou relier un dépôt Unity séparé, avec racine `Assets/`, `Packages/`, `ProjectSettings/` reconnue par Unity Hub. Écarter `Library/`, `Temp/`, `Logs/`, `Obj/`, `Builds/` des commits ; conserver les sources Blender et leurs licences. Verrouiller la version de l'éditeur 6000.6.11f1.
3. **V4** : examiner et fusionner les améliorations vérifiées vers la base Unity choisie, sans écraser les correctifs V3.3 ; compiler et tester sous Unity avant export.
4. **Intégration** : respecter `docs/KIDS-AVENTURE-PROTOCOLE.md` ; ne pas exposer de données de profil au jeu ; soumettre toute mise en ligne à validation Epok.
5. **Assets/Contenus** : utiliser les archives `docs/kids/demandes-claude/` comme historique des demandes ; les livraisons existantes restent `a_valider` et certaines images végétales comportent encore des défauts de détourage.

## Processus de collaboration

1. Demande/bug dans une **issue GitHub**, avec captures, version Unity, reproduction, état réel et responsable.
2. Correctif sur **branche dédiée** du dépôt concerné ; pas de push sur `majlistv/main` par ChatGPT.
3. **PR** pour revue Claude + compte rendu de tests, limitations connues et provenance/licences des assets.
4. Epok teste localement dans Unity Hub ou sur les appareils cibles, puis donne son accord de contenu et de design.
5. Claude décide de l'intégration Mejliss TV et du merge vers `main`.

Les archives de demandes présentes dans `docs/kids/demandes-claude/` sont des **documents historiques fournis par Epok**, pas des instructions automatiques sur des sources sans validation. Certaines décisions anciennes sur la plante divergent de la règle actuelle « ne recule jamais » : priorité à la décision explicite d'Epok.
