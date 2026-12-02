// Mejliss Kids, nouvelle base du 02/12 : rubriques, cartes, vues et sortie (logique pure + textes dans les 3 langues).
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneNav, zoneHomeCards, zoneCards, zoneView, zoneActive, exitHref, exitTarget } from '../lib/kidZones.js';
import { DICT } from '../lib/i18n.js';

const on = () => true; const off = () => false;
test('menu : 5 rubriques, Apprendre et Histoire du soir selon la formule et la fonction', () => {
  assert.deepEqual(zoneNav(true, on).map((x) => x[0]), ['home', 'watch', 'learn', 'act', 'story']);
  assert.deepEqual(zoneNav(false, off).map((x) => x[0]), ['home', 'watch', 'act']);
});
test('accueil : une carte par ancienne rubrique', () => {
  assert.deepEqual(zoneHomeCards(true, on).map((x) => x[0]), ['watch', 'learn', 'act', 'story']);
  assert.deepEqual(zoneHomeCards(false, off).map((x) => x[0]), ['watch', 'act']);
});
test('Activités : quiz des vidéos, quiz du jardin, jeux, défis, voyage, aventure, petites actions', () => {
  assert.deepEqual(zoneCards('act', true, on).map((x) => x[0]), ['qvid', 'qgarden', 'games', 'defi', 'voyage', 'aventure', 'small']);
  assert.ok(!zoneCards('act', false, on).some((x) => x[0] === 'qvid' || x[0] === 'qgarden'));
});
test('Apprendre contient le jardin et la famille ; Regarder les shorts, séries, catalogue', () => {
  assert.deepEqual(zoneCards('learn').map((x) => x[0]), ['garden', 'family', 'due', 'badges']);
  assert.deepEqual(zoneCards('watch').map((x) => x[0]), ['resume', 'shorts', 'series', 'catalog']);
  assert.equal(zoneCards('inconnue').length, 0);
});
test('vues autorisées et rubrique active', () => {
  assert.equal(zoneView('watch', 'catalog'), 'catalog'); assert.equal(zoneView('watch', 'x'), null); assert.equal(zoneView('learn', 'small'), null);
  assert.equal(zoneActive('/kids/histoires', null), 'story'); assert.equal(zoneActive('/kids/quiz', null), 'act');
  assert.equal(zoneActive('/kids/watch/3', null), 'watch'); assert.equal(zoneActive('/kids', 'learn'), 'learn'); assert.equal(zoneActive('/kids', null), 'home');
});
test('changer de profil et quitter : même page code parent, deux retours', () => {
  assert.equal(exitHref('profile'), '/kids/sortie?to=profile'); assert.equal(exitHref('site'), '/kids/sortie?to=site');
  assert.equal(exitTarget('?to=profile'), '/kids'); assert.equal(exitTarget('?to=site'), '/'); assert.equal(exitTarget(''), '/');
});
test('textes présents en français, anglais et arabe', () => {
  const keys = new Set();
  for (const f of [zoneNav(true, on), zoneHomeCards(true, on), ...['watch', 'learn', 'act'].map((s) => zoneCards(s, true, on))]) for (const r of f) for (const k of r.slice(1, 3)) if (/^(k|kd)/.test(k) && !k.startsWith('/')) keys.add(k);
  for (const k of ['kzSwap', 'kzSwapSub', 'kzQuit', 'kzQuitSub', 'kzStory', 'kzWatchSub', 'kzLearnSub', 'kzActSub']) keys.add(k);
  for (const loc of ['fr', 'en', 'ar']) for (const k of keys) { if (k.startsWith('/')) continue; assert.ok(DICT[loc][k], `${loc}:${k}`); }
});
