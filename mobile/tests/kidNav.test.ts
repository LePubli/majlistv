// Mejliss Kids (application) : barre du bas, menu plein écran, styles par tranche d'âge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KID_BAR, barActive, bandScale, kidMenuSections } from '../src/lib/kidNav';
import { WEB } from '../src/lib/webTexts';

test('la barre a cinq entrées dans l\'ordre validé', () => {
  assert.deepEqual(KID_BAR.map((b) => b[0]), ['home', 'watch', 'learn', 'act', 'menu']);
});

test('entrée active selon l\'écran', () => {
  assert.equal(barActive('garden'), 'home');
  assert.equal(barActive('garden', 'acts'), 'act');
  assert.equal(barActive('home'), 'watch');
  assert.equal(barActive('quiz'), 'learn');
  assert.equal(barActive('games'), 'act');
  assert.equal(barActive('menu'), 'menu');
});

test('le menu masque les histoires si la fonction est coupée', () => {
  const all = kidMenuSections(() => true).flatMap((s) => s.items.map((i) => i.key));
  const off = kidMenuSections((id) => id !== 'audyn').flatMap((s) => s.items.map((i) => i.key));
  assert.ok(all.includes('stories'));
  assert.ok(!off.includes('stories'));
  assert.ok(all.includes('family') && all.includes('aventure'));
});

test('tranches d\'âge : 3–5 plus grand, 9–15 plus compact', () => {
  assert.ok(bandScale('3-5').text > bandScale('6-8').text);
  assert.ok(bandScale('9-12').compact && bandScale('13-15').compact && !bandScale('6-8').compact);
});

test('tous les textes du menu existent en FR, EN et AR', () => {
  const keys = new Set<string>(['krMenu', 'kpzBtn', 'kpzTitle', 'kpzText', 'kpzBack', 'krQuit', 'krYears', 'kdHeroCta', 'kdToday', 'kdTodayStory', 'kdTodayQuiz', 'kdTodayAct', 'kdHello']);
  for (const b of KID_BAR) keys.add(b[1]);
  for (const s of kidMenuSections()) { keys.add(s.label); for (const i of s.items) keys.add(i.label); }
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of keys) assert.ok((WEB[l] as Record<string, string>)[k], `${l}:${k}`);
});
