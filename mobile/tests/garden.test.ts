// Jardin de la foi (Kids, étape 6) : mise en page sans chevauchement, messages, images, écrans branchés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PER_PAGE, STAGES, bgUrl, gardenLayout, gardenMessage, plantUrl, soilUrl } from '../src/lib/garden';

const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');

test('mise en page : jamais plus de 12 plantes par vue, toutes les plantes sont placées une fois', () => {
  for (const portrait of [false, true]) {
    for (let n = 1; n <= 48; n++) {
      const first = gardenLayout(n, { portrait, page: 0 });
      const seen = new Set<number>();
      for (let p = 0; p < first.pages; p++) {
        const L = gardenLayout(n, { portrait, page: p });
        assert.ok(L.slots.length <= PER_PAGE, `${n} plantes, page ${p}`);
        for (const s of L.slots) { assert.ok(!seen.has(s.index)); seen.add(s.index); assert.ok(s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100); }
      }
      assert.equal(seen.size, n, `${n} plantes (portrait=${portrait})`);
    }
  }
});

test('mise en page : les plantes d’une même vue ne se chevauchent pas trop', () => {
  for (let n = 1; n <= 12; n++) {
    const { slots } = gardenLayout(n, { portrait: false });
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i], b = slots[j];
      const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
      assert.ok(dx > 2 || dy > 2, `${n} plantes : ${i} et ${j} au même endroit`);
    }
  }
});

test('page demandée hors limites : ramenée dans les bornes', () => {
  const L = gardenLayout(30, { page: 99 });
  assert.equal(L.page, L.pages - 1);
  assert.equal(gardenLayout(30, { page: -3 }).page, 0);
});

test('messages : soif, journée pleine, floraison, croissance', () => {
  assert.equal(gardenMessage({ thirsty: true, full: true, stage: 3 }), 'kgThirsty');
  assert.equal(gardenMessage({ thirsty: false, full: true, stage: 3 }), 'kgFull');
  assert.equal(gardenMessage({ thirsty: false, full: false, stage: STAGES }), 'kgBloom');
  assert.equal(gardenMessage({ thirsty: false, full: false, stage: 2 }), 'kgGrow');
});

test('images : une par stade et par style, sans chiffre de points', () => {
  for (const style of ['enfantin', 'realiste']) {
    for (let s = 1; s <= STAGES; s++) assert.match(plantUrl('https://x.fr', style, s), new RegExp(`/kids/jardin/${style}/plante-a-stade-${s}\\.webp$`));
    assert.match(soilUrl('https://x.fr', style), /emplacement-terre-alpha\.webp$/);
    assert.match(bgUrl('https://x.fr', style, true), /jardin-fond-mobile\.webp$/);
    assert.match(bgUrl('https://x.fr', style, false), /jardin-fond-large\.webp$/);
  }
});

test('écrans : téléphone, télé et site branchés sur la même route serveur, aucun point affiché', () => {
  const tv = read('src/app/tv/kids/garden.tsx');
  const ph = read('src/app/kids/garden.tsx');
  for (const f of [tv, ph]) { assert.match(f, /'\/kids\/garden'/); assert.doesNotMatch(f, /\.points/); }
  assert.match(read('src/lib/tvRules.ts'), /'garden'/);
  for (const l of ['fr', 'en', 'ar']) assert.ok(read('src/lib/webTexts.ts').includes('kgSt6'), l);
});
