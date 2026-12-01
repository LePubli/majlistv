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

test('quiz thématiques : étoiles de 1 à 3, jamais zéro', async () => {
  const { themeStars } = await import('../src/lib/themeQuiz');
  assert.equal(themeStars(6, 6), 3);
  assert.equal(themeStars(4, 6), 2);
  assert.equal(themeStars(0, 6), 1);
  assert.equal(themeStars(0, 0), 1);
});

test('quiz thématiques : écrans téléphone et télé branchés sur l’API, la bonne réponse vient du serveur', () => {
  for (const f of ['src/app/kids/quiz.tsx', 'src/app/tv/kids/quiz.tsx']) {
    const s = read(f);
    assert.match(s, /\/kids\/quizzes\/\$\{/);
    assert.match(s, /\/answer/); assert.match(s, /\/finish/);
    assert.doesNotMatch(s, /bonne_reponse|correct_index/);
  }
  assert.match(read('src/lib/tvRules.ts'), /'quiz'/);
  assert.match(read('src/app/kids/garden.tsx'), /\/kids\/quiz/);
  assert.match(read('src/lib/kidNav.ts'), /\/kids\/quiz/); assert.match(read('src/app/tv/kids/garden.tsx'), /TvKidRail/); assert.match(read('src/components/tv/TvKidRail.tsx'), /\/tv\/kids/); // télé : menu de gauche
});

test('défis du mois : écrans branchés sur l’API, état d’attente du parent, routes télé', async () => {
  const { challengeStateKey } = await import('../src/lib/challenges');
  assert.equal(challengeStateKey('todo'), '');
  assert.equal(challengeStateKey('claimed'), 'kcWaiting');
  assert.equal(challengeStateKey('validated'), 'kcValidated');
  for (const f of ['src/app/kids/challenges.tsx', 'src/app/tv/kids/challenges.tsx']) {
    const s = read(f);
    assert.match(s, /\/kids\/challenges/); assert.match(s, /\/claim/); assert.doesNotMatch(s, /\.points/);
  }
  assert.match(read('src/lib/tvRules.ts'), /'challenges'/);
  assert.match(read('src/app/kids/garden.tsx'), /\/kids\/challenges/);
  assert.match(read('src/lib/kidNav.ts'), /\/kids\/challenges/); assert.match(read('src/app/tv/kids/garden.tsx'), /TvKidRail/); assert.match(read('src/components/tv/TvKidRail.tsx'), /\/tv\/kids/); // télé : menu de gauche
});

// Jeux en famille (étape 9)
import { buildDeck, seeded } from '../src/lib/games';

test('jeux : carte simple = recto/verso, la réponse reste au verso', () => {
  const d = buildDeck([{ id: 'a', group: null, fields: { affirmation: 'Le ciel est bleu', reponse: 'Vrai', explication: 'Parce que.' } }]);
  assert.equal(d.length, 1);
  assert.deepEqual(d[0].front.map((l) => l.k), ['affirmation']);
  assert.deepEqual(d[0].back.map((l) => l.k), ['reponse', 'explication']);
});

test('jeux : les scènes d\'une histoire forment une seule carte, le verso donne le bon ordre', () => {
  const sc = (n: number, o: number) => ({ id: `s${n}`, group: 'h1', fields: { titre_histoire: 'Titre', scene: `scène ${o}`, solution_ordre: o } });
  const d = buildDeck([sc(1, 3), sc(2, 1), sc(3, 2)]);
  assert.equal(d.length, 1);
  assert.equal(d[0].title, 'Titre');
  assert.equal(d[0].front.length, 3);
  assert.deepEqual(d[0].back.map((l) => l.v.split(' : ')[1]), ['scène 1', 'scène 2', 'scène 3']);
});

test('jeux : le mélange est stable et complet', () => {
  const a = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(seeded(a, 'x'), seeded(a, 'x'));
  assert.deepEqual([...seeded(a, 'x')].sort(), a);
});

test('jeux : écrans branchés (téléphone, télé, jardin)', () => {
  assert.match(read('src/lib/tvRules.ts'), /'games'/);
  assert.match(read('src/app/kids/garden.tsx'), /\/kids\/games/);
  assert.match(read('src/lib/kidNav.ts'), /\/kids\/games/); assert.match(read('src/app/tv/kids/garden.tsx'), /TvKidRail/); assert.match(read('src/components/tv/TvKidRail.tsx'), /\/tv\/kids/); // télé : menu de gauche
  assert.match(read('src/app/kids/_layout.tsx'), /name="games"/);
});

// Le Grand Voyage (étape 10)
import { pagesOf, splitTag, type VoyageStep } from '../src/lib/voyage';

test('voyage : la balise de nature devient un bandeau, le texte reste intact', () => {
  assert.deepEqual(splitTag('[FICTION PÉDAGOGIQUE] Dans le jardin, Jeddi ouvre un livre.'), { kind: 'fiction', body: 'Dans le jardin, Jeddi ouvre un livre.' });
  assert.equal(splitTag('[PARAPHRASE PÉDAGOGIQUE, NON TRADUCTION] Youssouf raconte.').kind, 'paraphrase');
  assert.equal(splitTag('[خيال تربوي] يفتح جدّي كتابًا.').kind, 'fiction');
  assert.equal(splitTag('[PEDAGOGICAL PARAPHRASE, NOT A TRANSLATION] Yusuf tells.').kind, 'paraphrase');
  assert.deepEqual(splitTag('Sans balise'), { kind: '', body: 'Sans balise' });
  assert.equal(splitTag('[AUTRE] x').kind, '');
});

test('voyage : pages d\'une étape — pas de page « citations » tant que le texte coranique n\'est pas livré', () => {
  const base: VoyageStep = { id: 'a', n: 1, lang: 'fr', fallback: false, story: 'S', title: 'T', subtitle: '', duration: '', opening: 'o', account: 'a', reading: 'r', talk: [], activity: '', tasks: [], geography: '', closing: 'c', citations: [{ surah: 12, verse: 4, arabic: '', translation: '' }], questions: [{ id: 'q1', question: '?', choices: [{ i: 0, text: 'x' }] }, { id: 'q2', question: '?', choices: [{ i: 0, text: 'x' }] }] };
  assert.deepEqual(pagesOf(base).map((p) => p.k), ['open', 'account', 'q', 'q', 'close']);
  const full = { ...base, tasks: ['Observe'], citations: [{ surah: 12, verse: 4, arabic: 'x', translation: '' }] };
  assert.deepEqual(pagesOf(full).map((p) => p.k), ['open', 'account', 'cites', 'together', 'q', 'q', 'close']);
});

test('voyage : écrans branchés (téléphone, télé, jardin)', () => {
  assert.match(read('src/lib/tvRules.ts'), /'voyage'/);
  assert.match(read('src/app/kids/garden.tsx'), /\/kids\/voyage/);
  assert.match(read('src/lib/kidNav.ts'), /\/kids\/voyage/); assert.match(read('src/app/tv/kids/garden.tsx'), /TvKidRail/); assert.match(read('src/components/tv/TvKidRail.tsx'), /\/tv\/kids/); // télé : menu de gauche
  assert.match(read('src/app/kids/_layout.tsx'), /name="voyage"/);
});

// La grande aventure (étape 11)
import { BRIDGE_JS, allowAdventureNavigation, hostMessage, initMessage, parseGameMessage, pauseMessage, toGameScript } from '../src/lib/adventure';

test('aventure : messages du jeu valides et invalides (même cas que le site)', () => {
  assert.deepEqual(parseGameMessage({ mejliss: 1, type: 'ready' }), { type: 'ready' });
  assert.deepEqual(parseGameMessage(JSON.stringify({ mejliss: 1, type: 'milestone', id: 'niveau-1-fin' })), { type: 'milestone', id: 'niveau-1-fin' });
  assert.equal(parseGameMessage({ mejliss: 1, type: 'milestone', id: 'Étape 1' }), null);
  assert.equal(parseGameMessage({ mejliss: 2, type: 'ready' }), null);
  assert.equal(parseGameMessage({ type: 'ready' }), null);
  assert.equal(parseGameMessage('pas du json'), null);
  assert.equal(parseGameMessage({ mejliss: 1, type: 'inconnu' }), null);
  assert.deepEqual(parseGameMessage({ mejliss: 1, type: 'save', version: 3, data: { a: 1 } }), { type: 'save', version: 3, data: { a: 1 } });
  assert.equal(parseGameMessage({ mejliss: 1, type: 'save', version: 0, data: {} }), null);
  assert.equal(parseGameMessage({ mejliss: 1, type: 'save', version: 1, data: [1] }), null);
  assert.equal(parseGameMessage({ mejliss: 1, type: 'save', version: 1, data: { x: 'a'.repeat(300 * 1024) } }), null);
});

test('aventure : messages de l\'application (init, pause) et pont natif', () => {
  const i = initMessage({ lang: 'ar', save: { version: 1, data: { n: 1 } }, milestones: ['a1'] });
  assert.equal(i.dir, 'rtl'); assert.equal(i.type, 'init'); assert.deepEqual(i.milestones, ['a1']);
  assert.equal(initMessage({ lang: 'fr' }).save, null);
  assert.equal(pauseMessage('prayer').reason, 'prayer'); assert.equal(pauseMessage('n\'importe quoi').reason, 'parent');
  // Le script envoyé au jeu est exécutable et livre le message sous forme de chaîne JSON.
  let got: unknown = null;
  const win = { dispatchEvent: (e: { data: string }) => { got = JSON.parse(e.data); } };
  class MessageEvent { data: string; constructor(_t: string, o: { data: string }) { this.data = o.data; } }
  new Function('window', 'MessageEvent', toGameScript(hostMessage('saved')))(win, MessageEvent);
  assert.deepEqual(got, { mejliss: 1, type: 'saved', source: 'mejliss-tv', protocol: 1, payload: {} });
  // Le pont poste un objet ou une chaîne vers l'application.
  const posted: string[] = [];
  const w2: Record<string, unknown> = { ReactNativeWebView: { postMessage: (s: string) => posted.push(s) } };
  new Function('window', BRIDGE_JS)(w2);
  (w2.MejlissHost as { postMessage: (m: unknown) => void }).postMessage({ mejliss: 1, type: 'ready' });
  assert.deepEqual(JSON.parse(posted[0]), { mejliss: 1, type: 'ready' });
});

test('aventure : compatibilité avec le jeu Unity Canaan (même cas que le site)', () => {
  const unity = (type: string, payload: unknown) => ({ source: 'mejliss-grand-aventure', protocol: 1, type, payload });
  assert.deepEqual(parseGameMessage(unity('ready', { engine: 'unity', zone: 'canaan', schema_version: 1 })), { type: 'ready' });
  const sv = parseGameMessage(unity('save', { schema_version: 1, zone: 'canaan', found: { dream: true }, canaanNotes: { 'canaan-field-vista': true } })) as { type: string; version: number; data: Record<string, unknown> };
  assert.equal(sv.type, 'save'); assert.equal(sv.version, 1); assert.equal(sv.data.zone, 'canaan');
  assert.equal((parseGameMessage(JSON.stringify(unity('save', { schema_version: 3 }))) as { version: number }).version, 3);
  assert.equal((parseGameMessage(unity('save', { found: {} })) as { version: number }).version, 1);
  assert.equal(parseGameMessage(unity('milestone', { id: 'x1' })), null);
  assert.equal(parseGameMessage(unity('exit', {})), null);
  assert.equal(parseGameMessage({ source: 'autre', protocol: 1, type: 'ready' }), null);
  assert.equal(parseGameMessage(unity('save', { x: 'a'.repeat(300 * 1024) })), null);
  const i = initMessage({ lang: 'ar', save: { version: 1, data: { found: { a: true } } }, milestones: ['m1'] }) as Record<string, any>;
  assert.equal(i.source, 'mejliss-tv'); assert.equal(i.protocol, 1); assert.equal(i.save.data.found.a, true);
  assert.equal(i.payload.save.found.a, true); assert.equal(i.payload.dir, 'rtl');
  assert.equal((initMessage({ lang: 'fr' }) as Record<string, any>).payload.save, null);
  assert.equal((pauseMessage('prayer') as Record<string, any>).payload.reason, 'prayer');
});

test('aventure : le jeu ne quitte jamais son dossier /aventure/ du site', () => {
  const site = 'https://majlisstv.le-publicitaire.fr';
  assert.equal(allowAdventureNavigation(`${site}/aventure/index.html`, site), true);
  assert.equal(allowAdventureNavigation(`${site}/aventure/Build/jeu.wasm`, site), true);
  assert.equal(allowAdventureNavigation(`${site}/kids`, site), false);
  assert.equal(allowAdventureNavigation('https://autre.example/aventure/index.html', site), false);
  assert.equal(allowAdventureNavigation('javascript:alert(1)', site), false);
  assert.equal(allowAdventureNavigation('about:blank', site), true);
});

test('aventure : écrans branchés (téléphone, télé, Apple TV, jardin)', () => {
  assert.match(read('src/lib/tvRules.ts'), /'adventure'/);
  assert.match(read('src/app/kids/garden.tsx'), /\/kids\/adventure/);
  assert.match(read('src/lib/kidNav.ts'), /\/kids\/adventure/); assert.match(read('src/app/tv/kids/garden.tsx'), /TvKidRail/); assert.match(read('src/components/tv/TvKidRail.tsx'), /\/tv\/kids/); // télé : menu de gauche
  assert.match(read('src/app/kids/_layout.tsx'), /name="adventure"/);
  assert.match(read('src/app/tv/kids/adventure.tsx'), /appleTv/);
  assert.match(read('src/components/kids/AdventureHost.tsx'), /domStorageEnabled=\{false\}/);
});
