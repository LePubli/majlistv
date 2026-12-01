# Mejliss Kids : message UNIQUE à envoyer à ChatGPT (rédigé le 01/12/2026, après les étapes 1 à 11)

Consigne d'Epok : un seul message, ChatGPT livre un seul ZIP avec tout ce qui manque. À copier-coller tel quel.
Le fond religieux reste validé par Epok : rien ne s'affiche aux enfants avant sa validation.

---

Bonjour ChatGPT,

Mejliss Kids est maintenant câblé de bout en bout côté site, application et télé : Jardin de la foi, quiz thématiques, défis du mois, jeux en famille, Grand Voyage (lecture) et intégration de la grande aventure. Il manque du CONTENU et des CORRECTIONS. Merci de tout livrer en UN SEUL ZIP (même structure que le Lot 0, manifeste avec SHA-256, un tableau « fichier / rôle / origine / droits d'usage »).

Règles qui ne changent pas : français, anglais, arabe (droite à gauche) ; aucun texte lisible dans les images ; hijab couvrant cheveux et cou pour toute femme ou fille visible ; aucune représentation de prophètes ni de compagnons ; une seule `source` par élément (schéma unique, voir C3) ; `statut` toujours « a_valider » ; ne jamais inventer un verset, un hadith ou une traduction : si le texte exact n'est pas disponible avec ses droits, laisser vide et le dire.

## A. Jardin de la foi (images)
A1. 12 images « plante assoiffée » : 6 stades × 2 styles (enfantin, réaliste), toile 1024×1024, même pied (512, 922) que les plantes existantes, WebP transparent ≤ 150 Ko + PNG d'origine. Plante un peu penchée, feuilles ternies ; jamais morte, jamais effrayante.
A2. Retouche du liseré coloré autour des plantes (détourage) ; essais sur fond clair ET sombre.
A3. Origine et droits d'usage de TOUTES les images (jardin, couvertures, quiz).
A4. Maquette d'accueil enfantine V10 : les cheveux de la fille sont visibles → à corriger (règle hijab).

## B. Contenu manquant (le code est prêt ; chaque format ci-dessous s'importe tel quel)
B1. **Quiz thématiques** (`rubrique: quiz_thematiques`) : EN et AR pour les 24 questions du Lot 0 ; puis les 30 questions du prototype au format importable (aujourd'hui seulement un inventaire) ; images de réponses pour les 3-5 ans (non-lecteurs : bloquant) ; couvertures.
B2. **Défis du mois** (`rubrique: defis_du_mois`) : EN et AR ; ajouter le champ **`mois`** (entier 1 à 12, vide = tous les mois) pour répartir les 48 défis du prototype sur l'année ; un défi par tranche d'âge et par mois.
B3. **Jeux en famille** (`rubrique: jeux_en_famille`) : EN et AR (toutes les cartes de chaque jeu : une langue n'est proposée que si TOUTES les cartes sont remplies) ; les 6 jeux du prototype au format importable (aujourd'hui 4 jeux d'essai).
B4. **Grand Voyage** (`rubrique: grand_voyage`, un fichier par étape, identifiant `mk-voyage-<histoire>-etape-NN`) :
   - Youssouf : étapes 2 et suivantes (le récit complet du prototype), puis **Adam** (un parcours complet ; aujourd'hui un simple synopsis) ;
   - EN et AR pour l'étape 1 de Youssouf ;
   - `citations_canoniques` : texte arabe EXACT (Mushaf de Médine, Hafs, tashkil vérifié) et traduction exacte avec DROITS de reproduction confirmés ; sinon laisser vide : l'application n'affiche alors aucun verset ;
   - une seule orthographe : `adaptations_par_age` (le Lot 0 écrit `adaptions_par_age`) ;
   - garder les balises de nature en début de texte : `[FICTION PÉDAGOGIQUE]` et `[PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION]` (l'application en fait des bandeaux pour l'enfant) ;
   - illustrations réellement livrées pour `images_liees` (aujourd'hui seulement des chemins) et un enregistrement audio si le script audio doit être lu.
B5. Les 12 fiches de programmes sans vidéo (inventaire) : au format importable si elles doivent apparaître.

## C. Corrections du Lot 0 (à appliquer à tous les lots suivants)
C1. Images de quiz : lier le style de la TRANCHE (3-8 enfantin, 9-15 réaliste) ou deux champs nommés ; pas les deux mélangés.
C2. Bonne réponse : ne plus la placer à une position prévisible (6-8 : 5 sur 6 en première position) ; aucune explication qui dépende de la position (« la première réponse… »).
C3. Schéma `source` unique pour tous les éléments (`type`, `reference`, `sourate`, `versets`, `edition_arabe`, `traduction`, `lien`, `verification`) ; un seul champ de statut de vérification (pas `verification` ET `statut_verification`).
C4. Distracteurs plausibles (pas « Une barque dans une rivière », « De prendre un bateau », etc.) ; la question 9-12 sur les « deux astres » est soufflée par la question 1.
C5. Indice GÉNÉROSITÉ « Je rime avec bonté et partage » est faux (partage ne rime pas) : à refaire.
C6. Couverture quiz réaliste : un jeton est une étoile à six branches (peut être lue comme une étoile de David) : à remplacer.
C7. Couverture réaliste « Grand Voyage » (homme âgé + adolescent) : risque d'être prise pour Yaʿqoub et Youssouf : à remplacer par une scène sans personnage.
C8. Fond à contrôler (Epok décidera) : références 6-8 « à contrôler » (dont Ayyoub, 38:44), édition du Coran et traduction (droits), cartes vrai/faux sans source primaire.

## D. La grande aventure (jeu 3D)
Le côté Mejliss est livré : contrat dans `docs/KIDS-AVENTURE-PROTOCOLE.md` du dépôt LePubli/majlistv (protocole v1 : init / ready / save / saved / save_error / milestone / pause / pause_ack / resume / restart / restarted / exit). Jeu d'essai : `web/public/aventure/test/`. Merci de :
D1. Livrer un **build Web statique** autonome (dossier `index.html` + fichiers `.js` / `.wasm` / données ; AUCUN script dans la page HTML ; aucune adresse externe ; aucun `eval`) qui suit le protocole (`window.MejlissHost || window.parent`).
D2. Répondre par écrit aux questions : moteur et format d'export ? WebAssembly, `eval`, Web Workers ? poids du premier chargement et de chaque niveau ? appareil minimal et mesures sur téléphone d'entrée de gamme ET Android TV ? en-têtes de compression nécessaires (Brotli / Gzip) ? arabe (lettres liées, droite à gauche) ? licences de TOUS les éléments (modèles, sons, polices) ? (Apple TV : impossible côté Mejliss, pas de WebView.)
D3. Corriger les défauts du projet Unity « Canaan V1 » : (1) pause parentale : retirer la sélection du bouton sous l'écran de pause ; (2) ne plus restaurer de sauvegarde PlayerPrefs, partir UNIQUEMENT de `init.save` ; (3) matériaux et shaders inclus dans le build Web (pas seulement `Shader.Find`) ; (4) pause parentale pendant une pause locale : `resume` ne doit pas fermer la pause ; (5) fr / en / ar hors du C# (arabe RTL, lettres liées) ; (6) vérifier « Active Input Handling » ; (7) les sentiers invisibles vus du dessus (`CanaanWorldBuilder.LayPath`, inverser l'ordre des sommets).
D4. Mode test autonome (page Mejliss simulée), commandes tactile + clavier + télécommande (flèches, OK, Retour), son coupé au départ, sauvegarde ≤ 256 Ko à chaque étape et à chaque pause.
D5. Corrections de la V13 (prototype web du jeu 2D, si conservé) : mini-carte sur la mission en arabe à 1280×720 ; bouton Ambiance hors écran à 390 et 375 px ; flèche coupée sur écrans de 667 px ; nom de lieu et mission non traduits en arabe.

## E. À me dire explicitement
E1. Ce qui n'est PAS livré dans ce ZIP et pourquoi.
E2. Pour chaque contenu religieux : la source exacte et le degré de vérification (rien n'est « vérifié » tant qu'Epok ne l'a pas validé).

Merci !
