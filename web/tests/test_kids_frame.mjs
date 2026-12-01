// Mejliss Kids, cadre validé le 01/12 : menu à rubriques, entrée active, retour partout, trois styles d'âge, textes en 3 langues.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { DICT } from '../lib/i18n.js';
import { kidRail, railActive, bandClass } from '../lib/kidHome.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('menu de gauche : 5 rubriques ; Apprendre et Histoires du soir seulement si la formule / la fonction les inclut', () => {
  assert.deepEqual(kidRail(true, () => true).map((s) => s.key), ['home', 'garden', 'watch', 'learn', 'act']);
  assert.deepEqual(kidRail(false, () => true).map((s) => s.key), ['home', 'garden', 'watch', 'act']);
  const watch = (feat) => kidRail(true, feat).find((s) => s.key === 'watch').items.map((i) => i[0]);
  assert.deepEqual(watch(() => true), ['videos', 'stories']);
  assert.deepEqual(watch(() => false), ['videos']);
  const act = kidRail(true, () => true).find((s) => s.key === 'act').items.map((i) => i[0]);
  assert.deepEqual(act, ['act', 'defis', 'jeux', 'voyage', 'aventure']);
});

test('entrée active du menu selon l’adresse et l’onglet', () => {
  assert.equal(railActive('/kids/defis', null, 'mine'), 'defis');
  assert.equal(railActive('/kids/histoires/abc', null, 'mine'), 'stories');
  assert.equal(railActive('/kids/watch/42', null, 'mine'), 'videos');
  assert.equal(railActive('/kids', 'garden', 'mine'), 'garden');
  assert.equal(railActive('/kids', 'garden', 'family'), 'family');
  assert.equal(railActive('/kids', 'learn', 'mine'), 'badges');
  assert.equal(railActive('/kids', 'act', 'mine'), 'act');
  assert.equal(railActive('/kids', null, 'mine'), 'home');
});

test('toutes les adresses du menu existent dans l’application', () => {
  for (const s of kidRail(true, () => true)) for (const [, , href] of [...(s.href ? [[0, 0, s.href]] : []), ...s.items]) {
    const path = href.split('?')[0].split('#')[0];
    if (path === '/kids') continue;
    assert.ok(fs.existsSync(new URL(`../app/(module-kids)${path}/page.js`, import.meta.url)), path);
  }
});

test('trois styles d’âge distincts', () => {
  assert.equal(bandClass('3-5'), 'k2-b35');
  assert.equal(bandClass('6-8'), 'k2-b68');
  assert.equal(bandClass('9-12'), 'k2-b915');
  const css = read('app/kids3.css');
  for (const c of ['.k35-tile', '.k9-hero', '.kr-rail', '.k9-top']) assert.ok(css.includes(c), c);
});

test('retour présent sur toutes les pages : barre du haut, bouton retour, pause prière ; accueil avec bouton retour', () => {
  assert.match(read('components/KidTop.js'), /kt-back/);
  assert.match(read('components/KidHomeHero.js'), /kt-back/);
  assert.match(read('components/KidPage.js'), /kd-col/);
  assert.match(read('components/KidPrayerPause.js'), /kpz-open/);
});

test('textes du menu et des accueils en français, anglais et arabe', () => {
  const keys = ['krGarden', 'krMyPlant', 'krVideos', 'krYears', 'krQuit', 'k35Hello', 'k35Story', 'k35Game', 'k9Resume', 'k9Discover', 'k9Stars', 'k9Due', 'k9Badges', 'k9Level', 'k9Min', 'k9Go', 'k9For'];
  for (const l of ['fr', 'en', 'ar']) for (const k of keys) assert.ok(DICT[l][k], `${l}.${k}`);
});
