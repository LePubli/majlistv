// Jeu d'essai (protocole v1) : voir index.html. Script externe : la politique du jeu (/aventure/) interdit les scripts dans la page.
(function () {
  var host = window.MejlissHost || window.parent;       // téléphone / télé : pont natif ; site : page parente
  var save = { level: 1, steps: 0 }, ms = [];
  var $ = function (i) { return document.getElementById(i); };
  var say = function (m) { m.mejliss = 1; host.postMessage(m, '*'); };
  var paused = false;
  function draw() { $('n').textContent = save.steps; $('steps').textContent = ms.length; }
  window.addEventListener('message', function (e) {
    var m = e.data; if (typeof m === 'string') { try { m = JSON.parse(m); } catch (x) { return; } }
    if (!m || m.mejliss !== 1) return;
    if (m.type === 'init') {
      document.documentElement.lang = m.lang; document.documentElement.dir = m.dir;
      $('t').textContent = m.lang === 'ar' ? 'مغامرة تجريبية' : m.lang === 'en' ? 'Test adventure' : 'Aventure d’essai';
      save = (m.save && m.save.data) || { level: 1, steps: 0 }; ms = m.milestones || []; $('state').textContent = m.save ? 'Sauvegarde reprise.' : 'Nouvelle aventure.'; draw();
    } else if (m.type === 'saved') { $('state').textContent = 'Sauvegardé.'; }
    else if (m.type === 'save_error') { $('state').textContent = 'Sauvegarde impossible.'; }
    else if (m.type === 'pause') { paused = true; $('pause').style.display = 'grid'; $('pausetext').textContent = 'Pause (' + m.reason + ')'; say({ type: 'save', version: 1, data: save }); say({ type: 'pause_ack' }); }
    else if (m.type === 'resume') { paused = false; $('pause').style.display = 'none'; }
    else if (m.type === 'restarted') { save = { level: 1, steps: 0 }; draw(); $('state').textContent = 'Nouvelle aventure.'; }
  });
  $('step').onclick = function () { if (paused) return; save.steps++; draw(); say({ type: 'save', version: 1, data: save }); };
  $('m').onclick = function () { if (paused) return; var id = 'essai-niveau-' + save.level; if (ms.indexOf(id) < 0) ms.push(id); save.level++; draw(); say({ type: 'milestone', id: id }); say({ type: 'save', version: 1, data: save }); };
  $('r').onclick = function () { if (!paused) say({ type: 'restart' }); };
  $('x').onclick = function () { if (!paused) say({ type: 'exit' }); };
  say({ type: 'ready' });
})();
