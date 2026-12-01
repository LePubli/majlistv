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

// Compatibilité avec le jeu Unity « Canaan » (dépôt mejliss-kids-unity) : il écrit { source: 'mejliss-grand-aventure', protocol: 1, type, payload }.
// On le ramène au format de ce contrat : « ready » reste « ready » ; « save » devient une sauvegarde complète (le payload entier, version = schema_version).
// Le jeu n'envoie pas de « milestone » : aucune étape n'est comptée tant qu'Epok n'a pas décidé lesquelles (voir docs/KIDS-AVENTURE-PROTOCOLE.md §7).
export function fromUnityEnvelope(m) {
  if (!m || typeof m !== 'object' || m.source !== 'mejliss-grand-aventure' || m.protocol !== PROTOCOL || typeof m.type !== 'string') return m;
  const p = m.payload && typeof m.payload === 'object' && !Array.isArray(m.payload) ? m.payload : {};
  if (m.type === 'ready') return { mejliss: PROTOCOL, type: 'ready' };
  if (m.type === 'save') return { mejliss: PROTOCOL, type: 'save', version: Number.isInteger(p.schema_version) ? p.schema_version : 1, data: p };
  return null;
}

/** Lit un message venant du jeu ; renvoie null s'il est invalide (ignoré). Aucune donnée du jeu n'est exécutée ni affichée telle quelle. */
export function parseGameMessage(raw) {
  let m = raw;
  if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch { return null; } }
  m = fromUnityEnvelope(m);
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
// Chaque message de l'hôte porte aussi l'enveloppe du jeu Unity ({ source: 'mejliss-tv', protocol: 1, payload }) : un jeu qui suit ce contrat lit les champs
// à plat, le jeu Unity lit « payload » (pour « init », payload.save = la sauvegarde elle-même, telle que le jeu l'a envoyée).
export const hostMessage = (type, extra = {}) => ({
  mejliss: PROTOCOL, type, ...extra,
  source: 'mejliss-tv', protocol: PROTOCOL,
  payload: type === 'init' ? { lang: extra.lang, dir: extra.dir, milestones: extra.milestones, save: extra.save?.data ?? null } : { ...extra },
});
export const initMessage = ({ lang, dir, save, milestones }) => hostMessage('init', { lang, dir: dir === 'rtl' ? 'rtl' : 'ltr', save: save || null, milestones: milestones || [] });
export const pauseMessage = (reason) => hostMessage('pause', { reason: PAUSE_REASONS.includes(reason) ? reason : 'parent' });
