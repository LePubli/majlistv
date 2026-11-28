// Profils adultes (« Qui regarde ? ») — étape 3 (appli) : règles, textes en 3 langues, branchements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { needsPicker, profileEmoji, PROFILE_EMOJI } from '../src/lib/profiles';
import { WEB } from '../src/lib/webTexts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('« Qui regarde ? » seulement s\'il y a plus d\'un profil', () => {
  assert.equal(needsPicker(null), false);
  assert.equal(needsPicker({ adults: [{} as never], kids: [] }), false);
  assert.equal(needsPicker({ adults: [{} as never], kids: [{} as never] }), true);
  assert.equal(needsPicker({ adults: [{} as never, {} as never], kids: [] }), true);
});

test('avatars : repli sur l\'étoile', () => {
  assert.equal(profileEmoji('owl'), '🦉');
  assert.equal(profileEmoji('inconnu'), PROFILE_EMOJI.star);
  assert.equal(profileEmoji(null), PROFILE_EMOJI.star);
});

test('textes des profils présents en français, anglais et arabe', () => {
  const keys = ['prWho', 'prManage', 'prDone', 'prAdd', 'prEdit', 'prName', 'prAvatar', 'prSave', 'prCancel', 'prDelete', 'prDeleteConfirm', 'prKids', 'prOwner', 'prDuplicate', 'prSwitch', 'prKidMode', 'prKidsManage'];
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of keys) assert.ok((WEB[l] as Record<string, string>)[k], `${l}.${k}`);
});

test('branchements : écran, garde, menu', () => {
  const layout = read('src/app/_layout.tsx');
  assert.match(layout, /<Stack\.Screen name="profiles" \/>/);
  assert.match(layout, /<ProfileGate \/>/);
  assert.match(read('src/components/MenuDrawer.tsx'), /nav\('\/profiles'\)/, 'lien « Changer de profil » dans le menu');
  const scr = read('src/app/profiles.tsx');
  assert.match(scr, /\/me\/profiles\/\$\{p\.id\}\/switch/, 'bascule de profil');
  assert.match(scr, /enter\(p\.id\)/, 'entrée dans un profil enfant');
  assert.match(scr, /pin_required/, 'code parental absent : renvoi vers l\'espace parent');
});

test('télé : écran des profils, garde au lancement, lien depuis le compte', () => {
  assert.match(read('src/app/_layout.tsx'), /<ProfileGate to="\/tv\/profiles" \/>/, 'garde télé');
  assert.match(read('src/app/tv/account.tsx'), /router\.push\('\/tv\/profiles'\)/, 'bouton « Changer de profil »');
  const scr = read('src/app/tv/profiles.tsx');
  assert.match(scr, /\/me\/profiles\/\$\{p\.id\}\/switch/);
  assert.match(scr, /enter\(p\.id\)/);
  assert.match(scr, /router\.replace\('\/tv\/kids'\)/, 'code parental absent');
  for (const l of ['fr', 'en', 'ar']) {
    const block = read('src/lib/i18n.ts').split('\n').filter((x) => x.includes("'tv.profilesManage'"));
    assert.equal(block.length, 3, `texte télé ${l}`);
  }
});
