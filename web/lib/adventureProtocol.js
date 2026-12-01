// La grande aventure (Kids, étape 11) : protocole de messages v1 entre la page Mejliss (l'hôte) et le jeu (dossier /aventure/…).
// Contrat complet : docs/KIDS-AVENTURE-PROTOCOLE.md. Ce fichier ne contient que des fonctions pures (testées sans navigateur).
//
// Jeu → hôte : { mejliss: 1, type: 'ready' } | { type: 'save', version, data } | { type: 'milestone', id } | { type: 'restart' } | { type: 'exit' }
//              | { type: 'pause_ack' }
// Hôte → jeu : { mejliss: 1, type: 'init', lang, dir, save, milestones } | { type: 'saved' } | { type: 'save_error', reason }
//              | { type: 'pause', reason: 'time' | 'prayer' | 'parent' | 'exit' } | { type: 'resume' } | { type: 'restarted' }
export const PROTOCOL = 1;
export const SAVE_MAX = 256 * 1024;
const MILESTONE_RE = /^[a-z0-9][a-z0-9_.-]{1,60}$/;
export const PAUSE_REASONS = ['time', 'prayer', 'parent', 'exit'];

/** Lit un message venant du jeu ; renvoie null s'il est invalide (ignoré). Aucune donnée du jeu n'est exécutée ni affichée telle quelle. */
export function parseGameMessage(raw) {
  let m = raw;
  if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch { return null; } }
  if (!m || typeof m !== 'object' || m.mejliss !== PROTOCOL || typeof m.type !== 'string') return null;
  switch (m.type) {
    case 'ready': case 'restart': case 'exit': case 'pause_ack': return { type: m.type };
    case 'milestone': return typeof m.id === 'string' && MILESTONE_RE.test(m.id) ? { type: 'milestone', id: m.id } : null;
    case 'save': {
      if (!Number.isInteger(m.version) || m.version < 1 || m.version > 999) return null;
      if (!m.data || typeof m.data !== 'object' || Array.isArray(m.data)) return null;
      let size = 0; try { size = JSON.stringify(m.data).length; } catch { return null; }
      return size <= SAVE_MAX ? { type: 'save', version: m.version, data: m.data } : null;
    }
    default: return null;
  }
}

/** Message envoyé au jeu quand il est prêt : langue, sens d'écriture, dernière sauvegarde (ou null), étapes déjà accomplies. */
export const initMessage = ({ lang, dir, save, milestones }) => ({ mejliss: PROTOCOL, type: 'init', lang, dir: dir === 'rtl' ? 'rtl' : 'ltr', save: save || null, milestones: milestones || [] });
export const hostMessage = (type, extra = {}) => ({ mejliss: PROTOCOL, type, ...extra });
export const pauseMessage = (reason) => hostMessage('pause', { reason: PAUSE_REASONS.includes(reason) ? reason : 'parent' });
