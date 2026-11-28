// Profils adultes — étape 2 (site) : écran « Qui regarde ? », garde de démarrage, liens des menus, textes en 3 langues.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { gateApplies, needsPicker, profileEmoji, PROFILE_EMOJI } from '../lib/profiles.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// Règles pures
assert.equal(needsPicker({ adults: [{}], kids: [] }), false, 'un seul profil : pas de « Qui regarde ? »');
assert.equal(needsPicker({ adults: [{}], kids: [{}] }), true, 'un adulte + un enfant : on demande');
assert.equal(needsPicker({ adults: [{}, {}], kids: [] }), true);
assert.equal(needsPicker(null), false);
for (const p of ['/', '/catalogue', '/talks/abc', '/explorer', '/account']) assert.equal(gateApplies(p), true, p);
for (const p of ['/profils', '/login', '/register', '/admin', '/admin/users', '/studio', '/kids', '/legal/cgu', '/reset/x']) assert.equal(gateApplies(p), false, p);
assert.equal(profileEmoji('owl'), '🦉'); assert.equal(profileEmoji('inconnu'), PROFILE_EMOJI.star);

// Textes en français, anglais et arabe
const i18n = read('lib/i18n.js');
for (const k of ['prWho', 'prManage', 'prDone', 'prAdd', 'prEdit', 'prName', 'prAvatar', 'prSave', 'prCancel', 'prDelete', 'prDeleteConfirm', 'prKids', 'prOwner', 'prDuplicate', 'prSwitch', 'prKidMode', 'prKidsManage']) {
  assert.equal((i18n.match(new RegExp(`^    ${k}:`, 'gm')) || []).length, 3, `texte ${k} dans les 3 langues, sans doublon`);
}

// Branchement
assert.match(read('app/layout.js'), /<ProfileGate \/>/, 'garde montée dans la mise en page');
assert.match(read('components/premium/PmHeader.js'), /href="\/profils"/, 'lien « Changer de profil » (Premium)');
assert.match(read('components/Header.js'), /href="\/profils"/, 'lien « Changer de profil » (classique)');
const client = read('components/ProfilesClient.js');
assert.match(client, /\/me\/profiles\/\$\{p\.id\}\/switch/, 'bascule de profil');
assert.match(client, /\/me\/kids\/profiles\/\$\{p\.id\}\/enter/, 'entrée dans un profil enfant');
assert.match(client, /startsWith\('\/'\) && !n\.startsWith\('\/\/'\)/, 'adresse de retour limitée au site');
assert.match(read('components/Providers.js'), /removeItem\('pf_ok'\)/, 'déconnexion : « Qui regarde ? » repart de zéro');
assert.match(read('app/globals.css'), /\.pf-grid/, 'styles des profils');
console.log('OK — test_profiles_web');
