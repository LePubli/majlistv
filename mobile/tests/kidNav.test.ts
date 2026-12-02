// Mejliss Kids (application) : barre du bas, menu plein écran, styles par tranche d'âge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KID_BAR, barActive, bandScale, kidBar, kidMenuSections, zoneCards, zoneHomeCards, zoneOf } from '../src/lib/kidNav';
import { WEB } from '../src/lib/webTexts';

test('la barre a cinq entrées dans l\'ordre validé', () => {
  assert.deepEqual(KID_BAR.map((b) => b[0]), ['home', 'watch', 'learn', 'act', 'story']);
});

test("entrée active selon l'écran", () => {
  assert.equal(barActive('zone'), 'home');
  assert.equal(barActive('zone', 'watch'), 'watch');
  assert.equal(barActive('zone', 'learn'), 'learn');
  assert.equal(barActive('zone', 'act'), 'act');
  assert.equal(barActive('garden'), 'learn');
  assert.equal(barActive('garden', 'acts'), 'act');
  assert.equal(barActive('home'), 'watch');
  assert.equal(barActive('quiz'), 'act');
  assert.equal(barActive('games'), 'act');
  assert.equal(barActive('stories'), 'story');
});

test('la barre masque Apprendre et Histoire du soir selon la formule et la fonction', () => {
  assert.deepEqual(kidBar(true, () => true).map((b) => b[0]), ['home', 'watch', 'learn', 'act', 'story']);
  assert.deepEqual(kidBar(false, () => false).map((b) => b[0]), ['home', 'watch', 'act']);
});

test('accueil : une carte par ancienne rubrique ; rubriques complètes', () => {
  assert.deepEqual(zoneHomeCards(true, () => true).map((c) => c.key), ['watch', 'learn', 'act', 'story']);
  assert.deepEqual(zoneHomeCards(false, () => false).map((c) => c.key), ['watch', 'act']);
  assert.deepEqual(zoneCards('act', true, () => true).map((c) => c.key), ['qvid', 'qgarden', 'games', 'defi', 'voyage', 'aventure', 'small']);
  assert.deepEqual(zoneCards('learn').map((c) => c.key), ['garden', 'family', 'due', 'badges']);
  assert.ok(zoneCards('watch', true, () => true).some((c) => c.key === 'shorts'));
  assert.ok(!zoneCards('watch', true, () => false).some((c) => c.key === 'shorts'));
  assert.equal(zoneOf('learn'), 'learn'); assert.equal(zoneOf('x'), 'home');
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
  const keys = new Set<string>(['krMenu', 'kpzBtn', 'kpzTitle', 'kpzText', 'kpzBack', 'krQuit', 'krYears', 'kdHeroCta', 'kdToday', 'kdTodayStory', 'kdTodayQuiz', 'kdTodayAct', 'kdHello', 'kzSwap', 'kzSwapSub', 'kzQuit', 'kzQuitSub', 'kzWatchSub', 'kzLearnSub', 'kzActSub', 'kzStory']);
  for (const z of ['home', 'watch', 'learn', 'act'] as const) for (const c of (z === 'home' ? zoneHomeCards() : zoneCards(z))) { keys.add(c.title); keys.add(c.sub); }
  for (const b of KID_BAR) keys.add(b[1]);
  for (const s of kidMenuSections()) { keys.add(s.label); for (const i of s.items) keys.add(i.label); }
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of keys) assert.ok((WEB[l] as Record<string, string>)[k], `${l}:${k}`);
});

test('écran zone du téléphone et de la télé : cartes, sortie par code parent, verrou', async () => {
  const { readFileSync } = await import('node:fs');
  const r = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  for (const f of ['src/app/kids/zone.tsx', 'src/app/tv/kids/zone.tsx']) {
    const s = r(f);
    assert.match(s, /kzSwap/); assert.match(s, /kzQuit/); assert.match(s, /zoneHomeCards/); assert.match(s, /zoneCards/); assert.match(s, /to: 'profile'/);
  }
  assert.match(r('src/app/kids/exit.tsx'), /\/profiles/); assert.match(r('src/app/tv/kids/exit.tsx'), /\/tv\/profiles/);
  assert.match(r('src/lib/tvRules.ts'), /'zone'/);
});
