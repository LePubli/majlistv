// Mejliss Kids, nouveau design étape 1 : menu avec icônes, accueil (jardin en grand), feuille de style crème, textes en 3 langues.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { DICT } from '../lib/i18n.js';
import { todayItems } from '../lib/kidHome.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('cartes du jour : histoire seulement si la fonction est active, quiz et activités toujours', () => {
  assert.deepEqual(todayItems(() => true).map((x) => x[0]), ['kdTodayStory', 'kdTodayQuiz', 'kdTodayAct']);
  assert.deepEqual(todayItems(() => false).map((x) => x[0]), ['kdTodayQuiz', 'kdTodayAct']);
});

test('chaque carte du jour a une illustration d’entrée livrée dans les deux styles', () => {
  for (const [, , art] of todayItems(() => true)) {
    for (const style of ['enfantin', 'realiste']) assert.ok(fs.existsSync(new URL(`../public/kids/img/${style}/entree-${art}.webp`, import.meta.url)), `${style}/${art}`);
  }
});

test('textes du nouveau design en français, anglais et arabe', () => {
  for (const k of ['kdHeroCta', 'kdToday', 'kdTodayStory', 'kdTodayQuiz', 'kdTodayAct', 'kdLeaveShort']) {
    for (const l of ['fr', 'en', 'ar']) assert.ok(DICT[l][k] && DICT[l][k].length > 1, `${l}.${k}`);
  }
});

test('l’accueil est la page d’arrivée ; le jardin s’ouvre depuis l’accueil (pas d’onglet à part, comme les maquettes)', () => {
  const s = read('components/KidsHome.js');
  assert.match(s, /\['home', 'garden', 'watch', 'learn', 'act'\]\.includes\(tab0\) \? tab0 : 'home'/);
  assert.doesNotMatch(s, /\['garden', 'kgTMine'/);
  assert.match(s, /<KidTabs /);
  assert.match(s, /view=\{view\}/);
  assert.match(read('components/KidTabs.js'), /tab === 'garden' \? 'act' : tab/);
  assert.match(s, /k2-page/);
});

test('menu : icônes en trait SVG (pas d’emoji), texte présent, page courante signalée', () => {
  const s = read('components/KidTabs.js');
  assert.match(s, /aria-current/);
  assert.match(s, /aria-hidden="true"/);
  assert.doesNotMatch(s, /[\u{1F300}-\u{1FAFF}]/u);
});

test('feuille de style : barre du bas sur téléphone, cibles d’au moins 44 px, importée dans le layout', () => {
  const css = read('app/kids2.css');
  assert.match(css, /position: fixed; inset-inline: 0; bottom: 0/);
  assert.match(css, /min-height: 60px/);
  assert.match(css, /\.kh-cta \.btn \{[^}]*min-height: 60px/);
  assert.match(read('app/layout.js'), /import '\.\/kids2\.css'/);
});

test('en-tête enfant : libellé court de sortie sur téléphone, libellé complet pour les lecteurs d’écran', () => {
  const s = read('components/Header.js');
  assert.match(s, /aria-label=\{t\('kdLeave'\)\}/);
  assert.match(s, /kd-leave-short/);
});

test('étape 2 : les pages Histoires, Quiz, Défis, Jeux, Voyage et Aventure utilisent le cadre commun KidPage', () => {
  for (const f of ['components/KidThemeQuiz.js', 'components/KidChallenges.js', 'components/KidGames.js', 'components/KidVoyage.js', 'components/KidAdventure.js', 'app/(module-kids)/kids/histoires/page.js']) {
    const s = read(f);
    assert.match(s, /<KidPage /, f);
    assert.doesNotMatch(s, /<main className="page kd-page [a-z]+-page"/, `${f} : plus de cadre propre`);
  }
  assert.match(read('components/KidAdventure.js'), /tabs=\{!a\?\.available\}/, 'pas de menu pendant le jeu');
  assert.match(read('components/KidPage.js'), /kidMenu\(learning\)/);
});

test('menu partagé : « Apprendre » seulement si la formule l’inclut', async () => {
  const { kidMenu } = await import('../lib/kidHome.js');
  assert.deepEqual(kidMenu(true).map((x) => x[0]), ['home', 'watch', 'learn', 'act']);
  assert.deepEqual(kidMenu(false).map((x) => x[0]), ['home', 'watch', 'act']);
});

test('étape 3 : sortie par code et temps terminé dans le nouveau design, en trois langues', () => {
  for (const l of ['fr', 'en', 'ar']) assert.ok(DICT[l].kdStay, `${l}.kdStay`);
  assert.match(read('components/Header.js'), /t\('kdStay'\)/);
  const k = read('components/KidsHome.js');
  assert.match(k, /if \(time\?\.timeUp\) return \(\s*<div className="k2-page">/);
  assert.match(read('app/kids2.css'), /\.kd-modal-box \{ background: #FFF7E6/);
});

test('étape 4 : style selon la tranche d’âge (3–5 très simple, 9–15 sobre)', async () => {
  const { bandClass } = await import('../lib/kidHome.js');
  assert.equal(bandClass('3-5'), 'k2-b35');
  assert.equal(bandClass('6-8'), 'k2-b68');
  assert.equal(bandClass('9-12'), 'k2-b915');
  assert.equal(bandClass('13-15'), 'k2-b915');
  assert.equal(bandClass(undefined), 'k2-b68');
  assert.match(read('components/KidsHome.js'), /bandClass\(kid\.band\)/);
  assert.match(read('components/KidPage.js'), /bandClass\(kid\?\.band\)/);
  const css = read('app/kids2.css');
  assert.match(css, /\.k2-b35 \.kh-cta \.btn \{ min-height: 76px/);
  assert.match(css, /\.k2-b915 \.kh-card \{[^}]*flex-direction: row/);
});
