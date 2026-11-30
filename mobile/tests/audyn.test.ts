import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fmtClock, fmtLong, resumeKey, encodeResume, decodeResume, resumePoint, nextPlayable, prevPlayable, continueCandidates, listenState, CONTINUE_MAX,
  startSleep, fadeVolume, audynBase, audynResumeId, canSetTimer, STORY_PING_MS, sleepTick, nextSpeed, seekTarget, shouldSaveResume, NO_TIMER, newestResume, shouldPushResume, RESUME_PUSH_MS, type AudynChapter,
} from '../src/lib/audyn';
import { DICT } from '../src/lib/i18n';

const ch = (id: string, playable = true, d = 600): AudynChapter => ({ id, title: id, durationSeconds: d, playable });

test('formats de durée', () => {
  assert.equal(fmtClock(125), '2:05'); assert.equal(fmtClock(3725), '1:02:05'); assert.equal(fmtClock(-4), '0:00'); assert.equal(fmtClock(NaN), '0:00');
  assert.equal(fmtLong(5400), '1 h 30'); assert.equal(fmtLong(1500), '25 min'); assert.equal(fmtLong(7200), '2 h'); assert.equal(fmtLong(0), '0 min');
});

test('reprise : codage et décodage robustes', () => {
  const r = { cid: 'c1', pos: 123.6, at: 5 };
  assert.deepEqual(decodeResume(encodeResume(r)), { cid: 'c1', pos: 124, at: 5 });
  for (const bad of [null, undefined, '', 'x', '{}', '[1,2]', '["a",-1,0]', '["a","b"]']) assert.equal(decodeResume(bad as never), null);
  assert.match(resumeKey('a/b c'), /^audyn\.pos\.a_b_c$/);
});

test('reprise : point de reprise', () => {
  const list = [ch('a'), ch('b'), ch('c', false)];
  assert.deepEqual(resumePoint(list, null), { index: 0, pos: 0 });
  assert.deepEqual(resumePoint(list, { cid: 'b', pos: 100, at: 0 }), { index: 1, pos: 97 });
  assert.deepEqual(resumePoint(list, { cid: 'b', pos: 3, at: 0 }), { index: 1, pos: 0 });           // début : reste au début
  assert.deepEqual(resumePoint(list, { cid: 'b', pos: 597, at: 0 }), { index: 1, pos: 0 });         // quasi fini : repart du début
  assert.deepEqual(resumePoint(list, { cid: 'c', pos: 100, at: 0 }), { index: 0, pos: 0 });         // chapitre non jouable (aperçu)
  assert.deepEqual(resumePoint(list, { cid: 'zzz', pos: 100, at: 0 }), { index: 0, pos: 0 });        // chapitre supprimé
  assert.deepEqual(resumePoint([ch('a', false), ch('b')], null), { index: 1, pos: 0 });             // premier jouable
});

test('chapitre suivant / précédent jouable', () => {
  const list = [ch('a'), ch('b', false), ch('c')];
  assert.equal(nextPlayable(list, 0), 2); assert.equal(nextPlayable(list, 2), -1);
  assert.equal(prevPlayable(list, 2), 0); assert.equal(prevPlayable(list, 0), -1);
});

test('minuteur : durée fixe, fondu de 30 s puis arrêt', () => {
  const t0 = 1_000_000;
  const tm = startSleep(10, t0);
  assert.equal(tm.endAt, t0 + 600000);
  assert.deepEqual(sleepTick(tm, t0, 300), { volume: 1, stop: false, remainingMs: 600000 });
  assert.equal(sleepTick(tm, t0 + 570000, 300).volume, 1);             // 30 s restantes : début du fondu
  const mid = sleepTick(tm, t0 + 585000, 300);                         // 15 s restantes
  assert.ok(Math.abs(mid.volume - 0.5) < 1e-9 && !mid.stop);
  const end = sleepTick(tm, t0 + 600000, 300);
  assert.equal(end.volume, 0); assert.equal(end.stop, true);
  assert.equal(sleepTick(tm, t0 + 700000, 300).stop, true);            // dépassé : coupe quand même
});

test('minuteur : fin du chapitre et absence de minuteur', () => {
  const tm = startSleep(0, 0);
  assert.deepEqual(tm, { endAt: null, endOfChapter: true });
  assert.equal(sleepTick(tm, 0, 120).volume, 1);
  assert.ok(sleepTick(tm, 0, 4).volume < 1 && sleepTick(tm, 0, 4).volume > 0);
  assert.equal(sleepTick(tm, 0, null).volume, 1);
  assert.deepEqual(sleepTick(NO_TIMER, 0, 10), { volume: 1, stop: false, remainingMs: null });
  assert.deepEqual(startSleep(-5, 0), NO_TIMER); assert.deepEqual(startSleep(NaN, 0), NO_TIMER);
});

test('fondu : bornes', () => {
  assert.equal(fadeVolume(0), 0); assert.equal(fadeVolume(-5), 0); assert.equal(fadeVolume(1e9), 1); assert.equal(fadeVolume(NaN), 1);
});

test('vitesse, saut et fréquence d\'enregistrement', () => {
  assert.equal(nextSpeed(1), 1.25); assert.equal(nextSpeed(2), 0.8); assert.equal(nextSpeed(3), 0.8);
  assert.equal(seekTarget(10, -15, 100), 0); assert.equal(seekTarget(95, 15, 100), 100); assert.equal(seekTarget(50, 15, 0), 65);
  assert.equal(shouldSaveResume(0, 5), false); assert.equal(shouldSaveResume(0, 10), true); assert.equal(shouldSaveResume(NaN, 1), true);
});

test('histoires du soir : adresses, reprise propre à l\'enfant, minuteur selon l\'autorisation du parent', () => {
  assert.equal(audynBase({}), '/audyn'); assert.equal(audynBase({ kids: true }), '/kids/stories');
  assert.equal(audynResumeId({ id: 'b1' }), 'b1'); assert.equal(audynResumeId({ id: 'b1', resumeId: 'kid-p1-b1' }), 'kid-p1-b1');
  assert.notEqual(resumeKey(audynResumeId({ id: 'b1', resumeId: 'kid-p1-b1' })), resumeKey(audynResumeId({ id: 'b1', resumeId: 'kid-p2-b1' }))); // deux enfants, deux reprises
  assert.equal(canSetTimer({}), true);                                   // adulte : toujours
  assert.equal(canSetTimer({ kids: true }), false);                      // enfant : interdit par défaut
  assert.equal(canSetTimer({ kids: true, timerAllowed: true }), true);   // enfant : si le parent l'accorde
  assert.equal(STORY_PING_MS, 30000);
});

test("continuer l'écoute : commencés, pas finis, les plus récents d'abord", () => {
  const ch = [{ id: 'a', title: 'A', playable: true, durationSeconds: 600 }, { id: 'b', title: 'B', playable: true, durationSeconds: 1200 }, { id: 'c', title: 'C', playable: true, durationSeconds: 300 }];
  assert.equal(listenState(ch, null), null);
  assert.equal(listenState(ch, { cid: 'a', pos: 3, at: 1 }), null);
  assert.deepEqual(listenState(ch, { cid: 'a', pos: 60, at: 1 }), { index: 0, count: 3, left: 2040, pct: 60 / 2100 });
  assert.equal(listenState(ch, { cid: 'c', pos: 280, at: 1 }), null, 'fini');
  assert.equal(listenState(ch, { cid: 'zz', pos: 200, at: 1 }), null, 'chapitre disparu');
  assert.ok(listenState(ch, { cid: 'b', pos: 1199, at: 1 }));
  const items = [{ id: '1' }, { id: '2' }, { id: '3' }];
  assert.deepEqual(continueCandidates(items, { 1: { cid: 'a', pos: 10, at: 100 }, 2: null, 3: { cid: 'a', pos: 10, at: 300 } }).map((x) => x.item.id), ['3', '1']);
  assert.equal(continueCandidates(Array.from({ length: 20 }, (_, i) => ({ id: String(i) })), Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(i), { cid: 'a', pos: 9, at: 5 }]))).length, CONTINUE_MAX);
  for (const k of ['aud.continue', 'aud.chapterOf', 'aud.left'] as const) for (const l of ['fr', 'en', 'ar'] as const) assert.ok((DICT[l] as Record<string, string>)[k], `${k} (${l})`);
});


test('histoires du soir : reprise de l\'appareil ou du serveur, la plus récente gagne ; envoi au serveur limité', () => {
  const a = { cid: 'c1', pos: 10, at: 1000 }; const b = { cid: 'c2', pos: 20, at: 2000 };
  assert.deepEqual(newestResume(a, b), b); assert.deepEqual(newestResume(b, a), b);
  assert.deepEqual(newestResume(null, b), b); assert.deepEqual(newestResume(a, null), a); assert.equal(newestResume(null, undefined), null);
  assert.equal(shouldPushResume(NaN, 5000, false), true, 'premier envoi');
  assert.equal(shouldPushResume(1000, 1000 + RESUME_PUSH_MS - 1, false), false, 'trop tôt');
  assert.equal(shouldPushResume(1000, 1000 + RESUME_PUSH_MS, false), true, '15 s passées');
  assert.equal(shouldPushResume(1000, 1001, true), true, 'pause, arrêt : tout de suite');
});
