import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const r = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('pause prière : composant branché sur KidPage et l\'accueil, pas sur l\'aventure', () => {
  assert.match(r('components/KidPrayerPause.js'), /querySelectorAll\('video, audio'\)/);
  assert.match(r('components/KidPage.js'), /prayer && kid && <KidPrayerPause/);
  assert.match(r('components/KidsHome.js'), /<KidPrayerPause \/>/);
  assert.match(r('components/KidAdventure.js'), /prayer=\{false\}/);
});
test('pause prière : textes en fr, en, ar', () => {
  const i = r('lib/i18n.js');
  for (const k of ['kpzBtn', 'kpzTitle', 'kpzText', 'kpzBack']) assert.equal((i.match(new RegExp(`\\b${k}:`, 'g')) || []).length, 3, k);
});
