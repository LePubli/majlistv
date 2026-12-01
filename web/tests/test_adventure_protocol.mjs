// La grande aventure (étape 11) : protocole de messages v1 du site (web/lib/adventureProtocol.js) et politique CSP du jeu (web/middleware.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PROTOCOL, parseGameMessage, initMessage, hostMessage, pauseMessage, SAVE_MAX } from '../lib/adventureProtocol.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); console.log('OK  ', m); n++; };
ok(PROTOCOL === 1, 'protocole v1');
ok(JSON.stringify(parseGameMessage({ mejliss: 1, type: 'ready' })) === '{"type":"ready"}', 'ready accepté');
ok(parseGameMessage(JSON.stringify({ mejliss: 1, type: 'milestone', id: 'niveau-1-fin' })).id === 'niveau-1-fin', 'étape accomplie (chaîne JSON)');
for (const bad of [{ mejliss: 1, type: 'milestone', id: 'Étape 1' }, { mejliss: 2, type: 'ready' }, { type: 'ready' }, 'pas du json', null, 42, { mejliss: 1, type: 'inconnu' },
  { mejliss: 1, type: 'save', version: 0, data: {} }, { mejliss: 1, type: 'save', version: 1, data: [1] }, { mejliss: 1, type: 'save', version: 1, data: { x: 'a'.repeat(SAVE_MAX + 1) } }]) {
  ok(parseGameMessage(bad) === null, `message refusé : ${JSON.stringify(bad)?.slice(0, 50)}`);
}
ok(parseGameMessage({ mejliss: 1, type: 'save', version: 3, data: { a: 1 } }).version === 3, 'sauvegarde acceptée');
ok(initMessage({ lang: 'ar', dir: 'rtl', save: null, milestones: ['a1'] }).dir === 'rtl' && initMessage({ lang: 'fr', dir: 'nimporte' }).dir === 'ltr' && initMessage({ lang: 'fr' }).save === null, 'init : sens d\'écriture, aucune sauvegarde = null');
ok(pauseMessage('time').reason === 'time' && pauseMessage('autre').reason === 'parent', 'pause : raison connue seulement');
ok(hostMessage('saved').mejliss === 1, 'message hôte versionné');

// Politique du jeu : lue dans le source (le middleware dépend de next/server, absent hors du serveur Next).
const mw = fs.readFileSync(new URL('../middleware.js', import.meta.url), 'utf8');
const body = mw.slice(mw.indexOf('export function buildGameCsp'), mw.indexOf('export async function middleware')).replace('export function', 'function');
const buildGameCsp = new Function(`${body}; return buildGameCsp;`)();
const g = buildGameCsp({ https: true });
ok(g.includes("script-src 'self' 'wasm-unsafe-eval'"), 'jeu : scripts du site et WebAssembly');
ok(g.includes("default-src 'none'") && g.includes("connect-src 'self'") && !/https?:\/\/|\*/.test(g), 'jeu : aucune adresse externe autorisée');
ok(g.includes("frame-ancestors 'self'") && g.includes("object-src 'none'") && g.includes("form-action 'none'") && g.includes('upgrade-insecure-requests'), 'jeu : cadre du site seulement, pas de formulaire, https forcé');
ok(!g.includes('nonce') && !g.includes('strict-dynamic') && !g.includes("'unsafe-eval'"), 'jeu : pas de nonce, pas de unsafe-eval');
ok(!buildGameCsp({ https: false }).includes('upgrade-insecure-requests'), 'jeu : https forcé seulement en https');
// L'ouverture « WebAssembly » ne vaut que pour /aventure/ : la politique du site, elle, n'en contient pas.
const siteBody = mw.slice(mw.indexOf('export function buildCsp'), mw.indexOf('// La grande aventure'));
ok(!siteBody.includes('wasm-unsafe-eval'), 'site : WebAssembly toujours refusé (ouverture limitée à /aventure/)');
ok(/pathname\.startsWith\('\/aventure\/'\)/.test(mw), 'middleware : la politique du jeu ne s\'applique qu\'à /aventure/');
console.log(`OK : ${n} contrôles`);

// Compatibilité avec le jeu Unity « Canaan » : { source: 'mejliss-grand-aventure', protocol: 1, type, payload }.
{
  const unity = (type, payload) => ({ source: 'mejliss-grand-aventure', protocol: 1, type, payload });
  ok(JSON.stringify(parseGameMessage(unity('ready', { engine: 'unity', zone: 'canaan', schema_version: 1 }))) === '{"type":"ready"}', 'Unity : ready accepté');
  const sv = parseGameMessage(unity('save', { schema_version: 1, zone: 'canaan', found: { dream: true }, canaanNotes: { 'canaan-field-vista': true }, fieldObservations: {} }));
  ok(sv?.type === 'save' && sv.version === 1 && sv.data.canaanNotes['canaan-field-vista'] === true && sv.data.zone === 'canaan', 'Unity : save = sauvegarde complète (version = schema_version)');
  ok(parseGameMessage(JSON.stringify(unity('save', { schema_version: 3, found: {} }))).version === 3, 'Unity : chaîne JSON acceptée, version du schéma conservée');
  ok(parseGameMessage(unity('save', { found: {} })).version === 1, 'Unity : sans schema_version, version 1');
  ok(parseGameMessage(unity('milestone', { id: 'x1' })) === null, 'Unity : aucun milestone déduit (décision d\'Epok)');
  ok(parseGameMessage(unity('exit', {})) === null && parseGameMessage({ source: 'autre', protocol: 1, type: 'ready' }) === null, 'Unity : types inconnus ou autre source refusés');
  ok(parseGameMessage(unity('save', { schema_version: 1, x: 'a'.repeat(SAVE_MAX + 5) })) === null, 'Unity : sauvegarde trop grosse refusée');
  // Messages de l'hôte : champs à plat (contrat) ET enveloppe du jeu Unity
  const init = initMessage({ lang: 'ar', dir: 'rtl', save: { version: 1, data: { found: { a: true } } }, milestones: ['m1'] });
  ok(init.mejliss === 1 && init.save.data.found.a === true && init.source === 'mejliss-tv' && init.protocol === 1, 'init : champs à plat et enveloppe Unity');
  ok(init.payload.save.found.a === true && init.payload.lang === 'ar' && init.payload.dir === 'rtl', 'init : payload.save = la sauvegarde telle que le jeu l\'a envoyée');
  ok(initMessage({ lang: 'fr', save: null }).payload.save === null, 'init sans sauvegarde : payload.save = null');
  const ps = pauseMessage('prayer');
  ok(ps.type === 'pause' && ps.reason === 'prayer' && ps.payload.reason === 'prayer' && ps.source === 'mejliss-tv', 'pause : raison à plat et dans payload');
  ok(hostMessage('resume').payload && Object.keys(hostMessage('resume').payload).length === 0, 'resume : payload vide');
}
console.log(`${n} vérifications`);
