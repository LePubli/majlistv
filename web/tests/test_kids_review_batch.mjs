// Validation des contenus Kids : actions en lot (import de plusieurs fichiers, sélection, validation de tout un filtre).
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { DICT } from '../lib/i18n.js';
const root = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(root, 'components/KidsReview.js'), 'utf8');

// Import de plusieurs fichiers à la fois, un fichier refusé n'arrête pas les suivants.
assert.ok(/type="file"[^>]*multiple/.test(src), 'import : plusieurs fichiers');
assert.ok(src.includes('for (const f of files)'), 'import : un fichier après l\'autre');
// Actions en lot : toujours une confirmation, sur la sélection ou sur tout le filtre.
assert.ok(src.includes("'/admin/kids/review/batch'"), 'route des actions en lot');
assert.ok(src.includes('window.confirm(t(`kvrBatchAsk_${action}`)'), 'confirmation avant action');
assert.ok(src.includes("runBatch('approve', true)") && src.includes("runBatch('approve', false)"), 'valider la sélection ET tout le filtre');

// La barre d'actions est dans l'écran de la liste (et non dans la fiche d'un contenu), avant la liste.
const list = src.slice(src.indexOf('export default function KidsReview'));
assert.ok(list.includes('kr-batch') && list.indexOf('kr-batch') < list.indexOf('<ul className="kr-list">'), 'barre d\'actions dans l\'écran de la liste, au-dessus des lignes');
assert.ok(!src.slice(0, src.indexOf('export default function KidsReview')).includes('kr-batch'), 'pas de barre dans la fiche d\'un contenu');
assert.ok(list.includes('toggleAll'), 'tout sélectionner');

// Tous les textes existent en français, anglais et arabe, avec leurs paramètres.
const keys = ['kvrBatchBar', 'kvrSelAll', 'kvrSelCount', 'kvrSelect', 'kvrBatchApprove', 'kvrBatchHide', 'kvrBatchDelete', 'kvrBatchApproveAll',
  'kvrBatchAsk_approve', 'kvrBatchAsk_hide', 'kvrBatchAsk_delete', 'kvrBatchDone_approve', 'kvrBatchDone_hide', 'kvrBatchDone_delete', 'kvrBatchChanged'];
const params = { kvrSelCount: '{n}', kvrBatchApproveAll: '{n}', kvrBatchAsk_approve: '{n}', kvrBatchAsk_hide: '{n}', kvrBatchAsk_delete: '{n}', kvrBatchDone_approve: '{n}', kvrBatchDone_hide: '{t}', kvrBatchDone_delete: '{t}', kvrBatchChanged: '{c}' };
for (const l of ['fr', 'en', 'ar']) for (const k of keys) {
  assert.ok(DICT[l][k] && DICT[l][k].length > 3, `${l}.${k}`);
  if (params[k]) assert.ok(DICT[l][k].includes(params[k]), `${l}.${k} garde ${params[k]}`);
}
console.log('OK   test_kids_review_batch');
