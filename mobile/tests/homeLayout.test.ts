// Accueil « Premium » : même alternance et mêmes insertions que le site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { homeFeed, isTallRow, premiumTallWidth, premiumWideWidth } from '../src/lib/homeLayout';

test('alternance : une rangée sur deux en vertical', () => {
  assert.deepEqual([0, 1, 2, 3].map(isTallRow), [false, true, false, true]);
});

test('homeFeed : sélection après la 4e rangée, Shorts après la 7e, 2e sélection après la 10e', () => {
  const rows = Array.from({ length: 11 }, (_, i) => i);
  const out = homeFeed(rows, ['spot1', 'shorts', 'spot2']).map((x) => (x.kind === 'row' ? x.row : x.insert));
  assert.deepEqual(out, [0, 1, 2, 3, 'spot1', 4, 5, 6, 'shorts', 7, 8, 9, 'spot2', 10]);
});

test('homeFeed : peu de rangées, les insertions suivent à la fin', () => {
  assert.deepEqual(homeFeed([1], ['spot1', 'shorts']).map((x) => (x.kind === 'row' ? x.row : x.insert)), [1, 'spot1', 'shorts']);
  assert.deepEqual(homeFeed([], []), []);
});

test('largeurs : proportions du site sur un téléphone de 390', () => {
  assert.equal(premiumWideWidth(390), 257);
  assert.equal(premiumTallWidth(390), 150);
  assert.equal(premiumWideWidth(1024), 312);
});
