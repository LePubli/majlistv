# Mejliss Kids : étapes 7 à 11 — état au 01/12/2026

Dépôt LePubli/majlistv, branche main. Commits : étapes 5-6 `df2e184` ; étapes 7-8-9 `6ba6766` ; étape 10 `724794f` ; étape 11 `42aa0f4`. Détail : README (une section par étape), ROADMAP, docs/PROBLEMES-A-REGLER.md (#410 à #414), docs/KIDS-AVENTURE-PROTOCOLE.md.

## Livré (site, téléphone, télé ; FR / EN / AR)
| Étape | Contenu | Migration | Points au Jardin |
|---|---|---|---|
| 7 | Quiz thématiques (import JSON ChatGPT, validation par langue) | 145 | 2, une fois par quiz |
| 8 | Défis du mois (le parent valide) | 146 | 3 (action validée par le parent) |
| 9 | Jeux en famille (règles + cartes, réponse cachée) | 147 | 2, une fois par jeu |
| 10 | Grand Voyage, lecture (Youssouf, puis Adam) | 148 | 3, une fois par étape |
| 11 | Grande aventure : intégration (sauvegarde par enfant, protocole v1) | 149 | 2, une fois par étape accomplie |

Plafond 10 points par jour ; l'enfant ne voit jamais de chiffre ; la plante ne recule que par inactivité (étape 5).

## Décisions prises par Claude (Epok peut les changer)
- Quiz thématique : 2 points une fois ; défi : l'enfant « relève », le parent valide (3 points) ; défi sans `mois` = tous les mois ; jeu : « On a joué ! » = 2 points une fois, ni score ni classement ; Grand Voyage : 3 points par étape terminée, pas de verrou d'ordre ; aventure : 2 points par étape accomplie, pas de reprise après « temps écoulé ».

## Essais réels vs non essayés
- Essayé : API sur base neuve (tests de chaque étape), builds du site, captures 390 / 1440 px FR et AR sans débordement ni erreur JS, hôte web de l'aventure avec un jeu d'essai (sauvegarde, étape, recommencer, pause, sortie), tests mobile (337).
- NON essayé : téléphone et télé sur appareil réel (code seulement), WebView de l'aventure, le vrai jeu 3D (non livré), vrais lecteurs YouTube / Vimeo, validation religieuse par Epok, traduction automatique.
- CI : la suite API a 13 échecs hérités (theme_kit, zod4, kids_learning, showcase, shorts/series, themes, gdpr, transcriber, ext_kit, category_images) identiques sans mes changements ; aucun nouvel échec.

## Déploiement (DockPanel, jamais Coolify)
1. Git Deploy → Redeploy : `majlistv-api` (migrations 145 à 149 au démarrage), puis `majlistv-web`. Rien à redéployer pour worker / transcriber / translator.
2. Application : workflow GitHub « Application Android (APK) » (se lance au push de `mobile/`).
3. Sur le VPS :
```
/root/apply-limits.sh
grep -n proxy_pass /etc/nginx/sites-enabled/*majlisstv*
nginx -t && systemctl reload nginx
bash /root/verify-deploy.sh
```
Résultat attendu : 0 échec.

## Points ouverts (à regarder à la fin, comme demandé)
Quiz : images de réponses 3-5 ans, couvertures, 30 questions prototype. Défis : champ `mois`. Jeux : 6 jeux du prototype. Voyage : citations exactes, Adam, EN / AR, images, audio. Aventure : jeu non livré, corrections Unity, en-têtes de compression du build, WebView TV non mesurée, Apple TV impossible. Tout le fond religieux : validation d'Epok. Message unique pour ChatGPT : `claude/KIDS-MESSAGE-FINAL-CHATGPT.md`.
