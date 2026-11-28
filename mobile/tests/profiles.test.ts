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
