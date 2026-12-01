// Mejliss Kids : les illustrations d'entrée existent pour les deux styles et le composant n'affiche que des noms connus.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve(import.meta.dirname, '..');
for (const style of ['enfantin', 'realiste'])
  for (const n of ['quiz', 'defis_du_mois', 'jeux_en_famille', 'grand_voyage'])
    assert.ok(fs.statSync(path.join(root, 'public/kids/img', style, `entree-${n}.webp`)).size > 1000, `${style}/${n}`);
const src = fs.readFileSync(path.join(root, 'components/KidEntryArt.js'), 'utf8');
assert.ok(src.includes("alt=\"\""), 'image décorative');
for (const f of ['KidGames', 'KidChallenges', 'KidThemeQuiz', 'KidVoyage']) assert.ok(fs.readFileSync(path.join(root, `components/${f}.js`), 'utf8').includes('<KidEntryArt'), f);
console.log('OK   test_kids_entry_art');
