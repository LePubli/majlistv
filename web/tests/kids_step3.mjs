// Mejliss Kids, étape 3 : logique pure côté site (reprise des histoires du soir, textes FR / EN / AR).
// Lancement depuis la racine du dépôt : node web/tests/kids_step3.mjs
import assert from 'node:assert/strict';
import { newestResume, shouldPushResume, RESUME_PUSH_MS } from '../lib/audyn.js';
import { DICT } from '../lib/i18n.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n += 1; console.log('OK   ' + m); };

const a = { cid: 'c1', pos: 10, at: 1000 }; const b = { cid: 'c2', pos: 20, at: 2000 };
ok(newestResume(a, b) === b && newestResume(b, a) === b, 'reprise : la plus récente gagne (appareil ou serveur)');
ok(newestResume(null, b) === b && newestResume(a, null) === a && newestResume(null, undefined) === null, 'reprise : une seule source');
ok(shouldPushResume(NaN, 1, false) && !shouldPushResume(1000, 1000 + RESUME_PUSH_MS - 1, false) && shouldPushResume(1000, 1000 + RESUME_PUSH_MS, false), 'envoi au serveur : au plus toutes les 15 s');
ok(shouldPushResume(1000, 1001, true), 'envoi immédiat à la pause ou à l\'arrêt');

const keys = ['krStories', 'kdQuizOtherLang', 'kdLang_fr', 'kdLang_en', 'kdLang_ar', 'kvrR_platform', 'kvrQuizLang', 'kvrDmWarn',
  'qtrTitle', 'qtrHelp', 'qtrTranslate', 'qtrRetranslate', 'qtrApprove', 'qtrReject', 'qtrEdit', 'qtrDelete', 'qtrStale', 'qtrSt_draft', 'qtrSt_approved', 'qtrSt_rejected', 'qtrKidsNote'];
for (const l of ['fr', 'en', 'ar']) ok(keys.every((k) => typeof DICT[l][k] === 'string' && DICT[l][k].length > 0), `textes de l'étape 3 présents en ${l}`);
ok(DICT.ar.kdQuizOtherLang.includes('{l}') && DICT.en.qtrTranslate.includes('{l}'), 'les marques de remplacement sont gardées');
console.log(`\n${n} contrôles réussis`);
