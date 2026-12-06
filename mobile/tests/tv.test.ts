// Application TV (étape TV-1) : règles pures, QR code, déclaration Android TV, écrans, textes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fmtTvCode, tvCardWidth, tvMenuWidth, tvResumeSeconds, tvRouteFor, tvRows, audynRows } from '../src/lib/tvRules';
import { qrMatrix } from '../src/lib/qr';
import { DICT } from '../src/lib/i18n';

const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

test('règles TV', () => {
  assert.equal(fmtTvCode('ABCD2345'), 'ABCD 2345');
  assert.equal(tvRouteFor(['tv']), null);
  assert.equal(tvRouteFor(['(tabs)']), '/tv', 'écran du téléphone ouvert sur la télé : retour à l’accueil TV');
  assert.deepEqual(tvRows([{ key: 'a', talks: [] }, { key: 'b', talks: [1] }, { key: 'c' }]).map((r) => r.key), ['b']);
  assert.equal(tvResumeSeconds(10_000, 3600), 0, 'moins de 30 s : depuis le début');
  assert.equal(tvResumeSeconds(600_000, 3600), 600);
  assert.equal(tvResumeSeconds(3_590_000, 3600), 0, 'fin de vidéo : depuis le début');
});

test('QR code de connexion (JavaScript pur)', () => {
  const m = qrMatrix('https://majlisstv.le-publicitaire.fr/tv?code=ABCD2345');
  assert.ok(m.length >= 25 && m.every((r) => r.length === m.length));
  assert.equal(m[0][0], true, 'repère de coin');
  assert.equal(m[7][7], false, 'séparateur du repère');
});

test('déclaration Android TV (plugin) et version', () => {
  const p = read('plugins/withAndroidTV.js');
  for (const s of ['android.software.leanback', 'android.hardware.touchscreen', "'android:required': 'false'", 'LEANBACK_LAUNCHER', "'@drawable/tv_banner'", 'tv-banner.png']) assert.ok(p.includes(s), s);
  const app = JSON.parse(read('app.json'));
  assert.ok(app.expo.plugins.includes('./plugins/withAndroidTV'));
  const png = readFileSync(join(__dirname, '..', 'assets/tv-banner.png'));
  assert.equal(png.readUInt32BE(16), 320); assert.equal(png.readUInt32BE(20), 180);
});

test('écrans TV branchés', () => {
  const l = read('src/app/_layout.tsx');
  assert.match(l, /if \(isTV\(\)\) \{/); assert.match(l, /<TvLock \/>/);
  const a = read('src/app/tv/account.tsx');
  assert.match(a, /api\.post<Start>\('\/auth\/tv\/start'/); assert.match(a, /'\/auth\/tv\/poll', \{ secret: s\.secret \}/); assert.match(a, /await adopt\(\{ token: r\.token, user: r\.user \}\)/);
  const p = read('src/app/tv/play/[id].tsx');
  assert.match(p, /new ProgressTracker\(/, 'reprise synchronisée'); assert.match(p, /nativeControls/);
  assert.match(read('src/components/tv/Focusable.tsx'), /hasTVPreferredFocus=\{first\}/);
  const keys = ['tv.home', 'tv.account', 'tv.login', 'tv.featured', 'tv.watch', 'tv.resume', 'tv.fromStart', 'tv.continue', 'tv.locked', 'tv.loginTitle', 'tv.loginStep1', 'tv.loginStep2', 'tv.newCode', 'tv.scan'];
  for (const lang of ['fr', 'en', 'ar'] as const) for (const k of keys) assert.ok((DICT[lang] as Record<string, string>)[k], `${k} (${lang})`);
});

test('TV-2 : tailles pour une télé 1080p, catalogue et recherche', () => {
  assert.equal(tvMenuWidth(960), 180); assert.equal(tvMenuWidth(1920), 220);
  const w = tvCardWidth(960 - 180); assert.ok(w > 150 && w < 230, `vignette des rangées : ${w}`);
  assert.ok(tvCardWidth(960 - 180 - 200, 4) >= 150, 'grille de 4 : jamais sous 150');
  const c = read('src/app/tv/catalog.tsx');
  assert.match(c, /api\.get<Card\[\]>\('\/talks', \{ category: cat \?\? undefined, limit: PAGE, offset \}\)/);
  assert.match(c, /onEndReached=\{\(\) => \{ void load\(false\); \}\}/, 'suite chargée en bas de la grille');
  const s = read('src/app/tv/search.tsx');
  assert.match(s, /api\.get<SearchResult>\('\/search', \{ q: term, limit: 40 \}\)/);
  const sh = read('src/components/tv/TvShell.tsx');
  for (const h of ["'/tv/catalog'", "'/tv/search'"]) assert.ok(sh.includes(h), h);
  for (const lang of ['fr', 'en', 'ar'] as const) for (const k of ['tv.catalog', 'tv.search', 'tv.allCategories', 'tv.searchPh', 'tv.searchHelp', 'tv.noResult', 'tv.results']) assert.ok((DICT[lang] as Record<string, string>)[k], `${k} (${lang})`);
});

test('TV-3 : rangées Audyn (nouveautés, catégories, autres)', () => {
  const items = [{ id: 'a', category: 'Sîra' }, { id: 'b', category: null }, { id: 'c', category: 'Fiqh' }, { id: 'd', category: 'Sîra' }];
  const r = audynRows({ items, categories: ['Fiqh', 'Sîra', 'Vide'] }, 'Nouveautés', 'Autres');
  assert.deepEqual(r.map((x) => [x.key, x.items.map((i) => i.id).join('')]), [['new', 'abcd'], ['c-Fiqh', 'c'], ['c-Sîra', 'ad'], ['other', 'b']]);
  assert.deepEqual(audynRows({ items: [], categories: [] }, 'N', 'A'), []);
  assert.deepEqual(audynRows({ items: [{ id: 'x' }], categories: [] }, 'N', 'A').map((x) => x.key), ['new']);
});

test('TV-3 : écrans direct et Audyn présents, menu conditionné aux fonctions', () => {
  const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
  const shell = read('src/components/tv/TvShell.tsx');
  assert.match(shell, /'\/tv\/live'[^\n]*feat\('livetv'\)/);
  assert.match(shell, /'\/tv\/audyn'[^\n]*feat\('audyn'\)/);
  assert.match(read('src/app/tv/live.tsx'), /api\.get<\{ channels: LiveChannel\[\] \}>\('\/live'\)/);
  assert.match(read('src/app/tv/embed.tsx'), /validEmbedId\(/);
  const det = read('src/app/tv/audyn/[id].tsx');
  assert.match(det, /au\.openResume\(b\)/);
  assert.match(det, /router\.push\('\/tv\/audyn\/player'\)/);
  const pl = read('src/components/tv/TvNowPlaying.tsx');
  for (const f of ['au.toggle', 'au.skip(-15)', 'au.skip(15)', 'au.prev', 'au.next']) assert.ok(pl.includes(f), f);
  for (const k of ['tv.live', 'tv.noLive', 'tv.listen', 'tv.chaptersTitle', 'tv.nothingPlaying']) for (const l of ['fr', 'en', 'ar'] as const) assert.ok((DICT[l] as Record<string, string>)[k], `${l}:${k}`);
});

test('TV-4 : verrou de l’espace Kids sur la télé', () => {
  assert.equal(tvRouteFor(['tv', 'kids', 'home'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'garden'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'watch', '[id]'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'exit'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'stories'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'story', '[id]'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids', 'listen'], true), null);
  assert.equal(tvRouteFor(['tv', 'kids'], true), '/tv/kids/zone', 'choix du profil fermé à l’enfant');
  assert.equal(tvRouteFor(['tv'], true), '/tv/kids/zone', 'accueil adulte fermé');
  assert.equal(tvRouteFor(['tv', 'account'], true), '/tv/kids/zone');
  assert.equal(tvRouteFor(['tv', 'audyn', 'player'], true), '/tv/kids/zone');
  assert.equal(tvRouteFor(['(tabs)'], true), '/tv/kids/zone');
  assert.equal(tvRouteFor(['tv', 'kids'], false), null);
});

test('TV-4 : écrans Kids de la télé', () => {
  const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
  assert.match(read('src/components/tv/TvShell.tsx'), /'\/tv\/kids'[^\n]*feat\('kids'\)/);
  assert.match(read('src/app/_layout.tsx'), /tvRouteFor\(segments, !!kid\)/);
  const home = read('src/app/tv/kids/home.tsx');
  assert.match(home, /hardwareBackPress', \(\) => true/, '« Retour » ne quitte pas l’espace');
  assert.match(home, /\/tv\/kids\/exit/);
  assert.doesNotMatch(home, /TvShell/, 'pas de menu adulte pour l’enfant');
  assert.match(read('src/app/tv/kids/exit.tsx'), /await exit\(code\)/);
  const w = read('src/app/tv/kids/watch/[id].tsx');
  assert.match(w, /kidApi\.put\(`\/kids\/progress\/\$\{talk\.id\}`/);
  assert.match(w, /isTimeUp\(err\)/);
  assert.match(read('src/app/tv/kids/story/[id].tsx'), /kidApi\.get<AudynDetail>\(`\/kids\/stories\/\$\{id\}`\)/);
  for (const k of ['tv.kidsNeedSub', 'tv.kidsSetup', 'tv.kidsManage']) for (const l of ['fr', 'en', 'ar'] as const) assert.ok((DICT[l] as Record<string, string>)[k], `${l}:${k}`);
});

test('TV-R : tailles de la maquette, clavier à l’écran, images de fond', async () => {
  const { tvScale, tvKeyboardKeys, tvKeyApply, tvBackdropUrls, tvClock, tvLeftMin, TV_RAIL, TV_RAIL_OPEN } = await import('../src/lib/tvRules');
  assert.equal(tvScale(960, 540), 0.5, 'télé 1080p ordinaire');
  assert.equal(tvScale(1920, 1080), 1);
  assert.equal(tvScale(960, 480), 480 / 1080, 'écran plus bas (vidéoprojecteur) : on prend la hauteur, rien n’est coupé');
  assert.equal(tvScale(0, 0), 0.5);
  assert.ok(TV_RAIL < TV_RAIL_OPEN);
  const fr = tvKeyboardKeys('fr');
  assert.equal(fr.length, 36); assert.equal(fr[0], 'a'); assert.equal(fr[35], '9');
  assert.equal(tvKeyboardKeys('ar')[0], 'ا', 'clavier arabe');
  assert.equal(tvKeyApply('kah', 'f'), 'kahf');
  assert.equal(tvKeyApply('kahf', 'del'), 'kah');
  assert.equal(tvKeyApply('kahf', 'clear'), '');
  assert.equal(tvKeyApply('', 'space'), '', 'pas d’espace en tête');
  assert.equal(tvKeyApply('al ', 'space'), 'al ', 'pas d’espace doublé');
  assert.equal(tvKeyApply('x'.repeat(60), 'y').length, 60);
  assert.deepEqual(tvBackdropUrls({ posterUrl: 'https://s/p.jpg', source: 'youtube', video_ref: 'abc' }), ['https://s/p.jpg']);
  assert.deepEqual(tvBackdropUrls({ source: 'youtube', video_ref: 'abcDEF12345' }), ['https://i.ytimg.com/vi/abcDEF12345/maxresdefault.jpg', 'https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg']);
  assert.deepEqual(tvBackdropUrls({ source: 'upload' }), []);
  assert.equal(tvClock(492), '8:12'); assert.equal(tvClock(3725), '1:02:05');
  assert.equal(tvLeftMin(60_000, 600), 9); assert.equal(tvLeftMin(0, 600), 0); assert.equal(tvLeftMin(599_500, 600), 1);
});

test('TV-R : écrans redessinés (menu repliable, accueil plein écran, fiche, lecteur, Kids)', () => {
  const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
  const shell = read('src/components/tv/TvShell.tsx');
  assert.match(shell, /TV_RAIL_OPEN/, 'menu ouvert en grand au focus');
  assert.match(shell, /onFocus=\{onIn\} onBlur=\{onOut\}/);
  assert.match(shell, /emblem-bleu\.png/, 'logo bleu');
  assert.match(read('src/app/tv/index.tsx'), /<TvShell overlay>/, 'image à la une sous le menu');
  assert.match(read('src/app/tv/index.tsx'), /onFocusTalk=\{setBg\}/, 'le fond suit la vignette choisie');
  const talk = read('src/app/tv/talk/[id].tsx');
  assert.match(talk, /\/talks\/\$\{id\}\/insights/, 'chapitres');
  assert.match(talk, /QrCode value=\{`\$\{SITE_URL\}\/pricing`\}/, 'QR code d’abonnement');
  assert.match(talk, /t\('tv\.iSubscribed'\)/);
  assert.match(read('src/app/tv/search.tsx'), /tvKeyApply\(v, k\)/, 'clavier à l’écran');
  assert.match(read('src/app/tv/play/[id].tsx'), /<TvPlayerBar /);
  assert.match(read('src/app/tv/kids/watch/[id].tsx'), /<TvPlayerBar /);
  assert.match(read('src/components/tv/TvPlayerBar.tsx'), /TV_BAR_HIDE_MS/);
  assert.match(read('src/components/OtaBanner.tsx'), /if \(isTV\(\)\) return <TvOtaToast \/>/, 'bulle discrète sur la télé');
  assert.doesNotMatch(read('src/app/tv/kids/index.tsx'), /TvShell/, '« Qui regarde ? » en plein écran');
  const keys = ['tv.leftMin', 'tv.myList', 'tv.inMyList', 'tv.lockedTitle', 'tv.resumeAt', 'tv.iSubscribed', 'tv.otherVideos', 'tv.subscribeQr', 'tv.chapterN', 'tv.back10', 'tv.fwd10',
    'tv.kbSpace', 'tv.kbDelete', 'tv.kbClear', 'tv.kbVoice', 'tv.resultsFor', 'tv.searchTitle', 'tv.liveIntro', 'tv.audynIntro', 'tv.planLearning', 'tv.planStandard', 'tv.subscription',
    'tv.manageOnSite', 'tv.logoutTv', 'tv.backToTv', 'tv.kidsResume', 'tv.kidsPick', 'tv.updateReady', 'tv.moreVideos', 'tv.latest', 'tv.quiz'];
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of keys) assert.ok((DICT[l] as Record<string, string>)[k], `${l}:${k}`);
});

test('lecteur TV : progression, barre et commandes', () => {
  const { tvProgress } = require('../src/lib/tvRules');
  assert.equal(tvProgress(30, 120), 0.25);
  assert.equal(tvProgress(500, 120), 1, 'jamais au-delà de 1');
  assert.equal(tvProgress(10, 0), 0, 'direct : durée inconnue');
  const bar = read('src/components/tv/TvPlayerBar.tsx');
  for (const k of ['tv.back30', 'tv.fwd30', 'tvProgress']) assert.ok(bar.includes(k), k);
  assert.ok(read('src/app/tv/play/[id].tsx').includes('duration={clock.d}'), 'la barre reçoit la durée');
  assert.ok(read('src/components/ExternalVideo.tsx').includes('noFocus'), 'la page du lecteur ne prend pas le focus');
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of ['tv.back30', 'tv.fwd30'] as const) assert.ok(DICT[l][k], `${l}.${k}`);
});

test('accueil TV : grandes affiches défilantes et vignettes à 4,3 par ligne', () => {
  const { tvRowCardWidth } = require('../src/lib/tvRules');
  // 1920 px de large mis à l'échelle 0,5 : 960 pt, retrait 100 pt, écart 14 pt.
  const w = tvRowCardWidth(960, 100, 14, 4.3);
  assert.ok(w * 4.3 + 14 * 4 <= 960 - 100 + 1, 'quatre vignettes entières et 0,3 de la suivante tiennent à l’écran');
  assert.ok(w > 173, 'plus grande qu’avant (4,4 par ligne)');
  assert.ok(tvRowCardWidth(10, 100, 14) >= 150, 'plancher de largeur');
  const home = read('src/app/tv/index.tsx');
  assert.ok(home.includes('TvHero') && home.includes('slice(0, 5)') && home.includes('tvRowCardWidth(W, pad, u(28), 4.3)'));
  const hero = read('src/components/tv/TvHero.tsx');
  for (const k of ['TV_HERO_MS', 'tv.heroPrev', 'tv.heroNext', 'chevron']) assert.ok(hero.includes(k), k);
  for (const l of ['fr', 'en', 'ar'] as const) for (const k of ['tv.heroPrev', 'tv.heroNext'] as const) assert.ok(DICT[l][k], `${l}.${k}`);
});
