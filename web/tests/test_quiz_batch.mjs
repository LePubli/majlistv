// Quiz en lot : textes dans les trois langues et routes déclarées côté API.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICT } from '../lib/i18n.js';

const KEYS = ['qzbSelectAll', 'qzbSelected', 'qzbApprove', 'qzbReject', 'qzbDelete', 'qzbConfirmDelete', 'qzbDone', 'qzbSkipped', 'qzbRuleMissing', 'qzbRuleFull',
  'qzbRuleNotFound', 'qzbGenTitle', 'qzbGenIntro', 'qzbGenNoQuiz', 'qzbGenAction', 'qzbGenEmpty', 'qzbGenQueued', 'qzbGenSkipped', 'qzbReasonNotReady',
  'qzbReasonFull', 'qzbReasonBusy', 'qzbReasonNotFound', 'qzbCount', 'qzbWorking'];

test('textes du quiz en lot présents en fr, en et ar', () => {
  for (const l of ['fr', 'en', 'ar']) for (const k of KEYS) assert.ok(DICT[l][k], `${l}.${k}`);
});
test('les textes à variables gardent leur variable dans chaque langue', () => {
  for (const l of ['fr', 'en', 'ar']) {
    assert.match(DICT[l].qzbSelected, /\{n\}/); assert.match(DICT[l].qzbGenAction, /\{n\}/); assert.match(DICT[l].qzbCount, /\{a\}.*\{d\}|\{d\}.*\{a\}/);
  }
});
test("l'API expose les trois routes en lot", () => {
  const src = readFileSync(new URL('../../api/src/modules/quiz/routes.js', import.meta.url), 'utf8');
  for (const r of ['/studio/quiz/overview', '/studio/quiz/generate-batch', '/studio/quiz/questions/batch']) assert.ok(src.includes(r), r);
});
