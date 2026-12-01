# Mejliss Kids — livraison des plantes assoiffées

**Date :** 1er décembre 2026  
**Dépôt :** `LePubli/majlistv` — **branche :** `kids/univers` uniquement  
**Statut :** `a_valider` par Epok ; **aucune publication automatique**.

## Livrables

- **12 WebP transparents 1024 × 1024** : 6 stades de croissance pour chaque style, tous inférieurs à **150 000 octets**.
- **12 PNG sources transparents 1254 × 1254**, nettoyés pour permettre une retouche ultérieure sans dépendre de WebP compressés.
- Le manifeste `docs/kids/plantes-assoiffees-manifest.json` donne les chemins, tailles, dimensions et empreintes SHA-256 de chaque fichier.

### Emplacement des WebP à utiliser côté application

`web/public/kids/jardin/{enfantin|realiste}/plante-assoiffee-stade-{1..6}.webp`

### Emplacement des PNG sources

`docs/kids/illustrations/originaux-png/{enfantin|realiste}/plante-assoiffee-stade-{1..6}.png`

**Styles :** `enfantin` pour 3–5 et 6–8 ans ; `realiste` pour 9–12 et 13–15 ans.

## Intention graphique et contrôle

- Chaque plante est vivante, légèrement assoiffée : feuillage un peu plus terne et/ou retombant, **pas morte ni effrayante**.
- Les six stades correspondent à la plante existante, de la jeune pousse à l'arbre fleuri ; aucune nouvelle étape de croissance n'est proposée.
- Point de pied visé dans la toile WebP : **environ `(512, 922)`**, comme la série en place. Le pied visible reste proche de y=922 ; variations d'antialiasing possibles de 1 à 3 pixels.
- **Détourage corrigé** à partir de la livraison complémentaire Mejliss Kids du 01/12/2026 : suppression des pixels quasi transparents responsables des halos rouge/jaune lors de certains rééchantillonnages, nettoyage du canal alpha, puis export transparent optimisé.
- Revue visuelle des 12 sorties **sur fond sombre et fond clair** ; dimensions, transparence, poids et emplacement du pied vérifiés. **Aucun test d'intégration dans l'application n'a encore été réalisé.**

## Pour Claude — intégration demandée

1. Réutiliser la **valeur de stade actuelle** (1 à 6) et le style calculé d'après l'âge. Ne changer ni les règles de progression, ni les conditions d'arrosage, ni les sauvegardes.
2. Afficher la variante `plante-assoiffee-stade-N.webp` lorsque l'état existant de la plante indique un besoin d'eau, et la variante normale `plante-a-stade-N.webp` dans les autres cas. Vérifier si l'état « assoiffée » est déjà disponible dans l'interface actuelle ; sinon **ne pas inventer de mécanique sans accord d'Epok**.
3. Vérifier le cadrage et la superposition avec `emplacement-terre-alpha.webp` sur web, mobile et télé, dans les deux styles d'âge.
4. Préserver la règle du **jardin familial partagé**, une plante par enfant, et **aucune régression de croissance ni comparaison entre frères et sœurs**.
5. Soumettre le rendu à Epok avant toute publication/merge vers `main` : couleurs, état « assoiffée », visibilité sur fonds clair/sombre et navigation.

## Provenance et droits

Série de visuels créée par génération d'images IA pour le projet Mejliss Kids, incluse dans l'archive de livraison complémentaire du 01/12/2026, puis ajustée techniquement pour les contours et la compression. Aucun élément tiers n'a été ajouté pendant cette livraison. **Vérification finale des droits/licences et validation artistique sous la responsabilité d'Epok avant diffusion.**

## Hors périmètre

- Aucune modification du code Mejliss TV, des règles du Jardin de la foi, ni des autres illustrations.
- Aucune modification du projet Unity `mejliss-kids-unity` (Epok est en train d'en effectuer les tests).
- Aucun déploiement, aucun merge sur `main`.
