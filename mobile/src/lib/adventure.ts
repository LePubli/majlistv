// La grande aventure (Kids, étape 11) côté application : même protocole v1 que le site (web/lib/adventureProtocol.js ; contrat complet :
// docs/KIDS-AVENTURE-PROTOCOLE.md). Dans la WebView, le jeu écrit à window.MejlissHost (pont natif) ; l'application lui répond par un
// évènement « message » dont les données sont une chaîne JSON.
export const PROTOCOL = 1;
export const SAVE_MAX = 256 * 1024;
const MILESTONE_RE = /^[a-z0-9][a-z0-9_.-]{1,60}$/;
export const PAUSE_REASONS = ['time', 'prayer', 'parent', 'exit'] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];

export type AdventureState = { available: boolean; url?: string; gameVersion?: string; save?: { version: number; data: Record<string, unknown> } | null; milestones?: string[] };
export type GameMessage =
  | { type: 'ready' | 'restart' | 'exit' | 'pause_ack' }
  | { type: 'milestone'; id: string }
  | { type: 'save'; version: number; data: Record<string, unknown> };

/** Compatibilité avec le jeu Unity « Canaan » : { source: 'mejliss-grand-aventure', protocol: 1, type, payload } est ramené au format de ce contrat
 *  (même règle que le site, web/lib/adventureProtocol.js). Pas de « milestone » : le jeu n'en envoie pas. */
export function fromUnityEnvelope(m: Record<string, unknown>): Record<string, unknown> | null {
  if (m.source !== 'mejliss-grand-aventure' || m.protocol !== PROTOCOL || typeof m.type !== 'string') return m;
  const p = m.payload && typeof m.payload === 'object' && !Array.isArray(m.payload) ? (m.payload as Record<string, unknown>) : {};
  if (m.type === 'ready') return { mejliss: PROTOCOL, type: 'ready' };
  if (m.type === 'save') return { mejliss: PROTOCOL, type: 'save', version: Number.isInteger(p.schema_version) ? p.schema_version : 1, data: p };
  return null;
}

/** Lit un message du jeu ; null s'il est invalide (ignoré). */
export function parseGameMessage(raw: unknown): GameMessage | null {
  let m: unknown = raw;
  if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch { return null; } }
  if (!m || typeof m !== 'object') return null;
  const o = fromUnityEnvelope(m as Record<string, unknown>);
  if (!o) return null;
  if (o.mejliss !== PROTOCOL || typeof o.type !== 'string') return null;
  switch (o.type) {
    case 'ready': case 'restart': case 'exit': case 'pause_ack': return { type: o.type };
    case 'milestone': return typeof o.id === 'string' && MILESTONE_RE.test(o.id) ? { type: 'milestone', id: o.id } : null;
    case 'save': {
      const v = o.version;
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 999) return null;
      if (!o.data || typeof o.data !== 'object' || Array.isArray(o.data)) return null;
      let size = 0; try { size = JSON.stringify(o.data).length; } catch { return null; }
      return size <= SAVE_MAX ? { type: 'save', version: v, data: o.data as Record<string, unknown> } : null;
    }
    default: return null;
  }
}

// Chaque message de l'hôte porte aussi l'enveloppe du jeu Unity ({ source: 'mejliss-tv', protocol: 1, payload }), comme sur le site.
export const hostMessage = (type: string, extra: Record<string, unknown> = {}) => ({
  mejliss: PROTOCOL, type, ...extra,
  source: 'mejliss-tv', protocol: PROTOCOL,
  payload: type === 'init'
    ? { lang: extra.lang, dir: extra.dir, milestones: extra.milestones, save: (extra.save as { data?: unknown } | null | undefined)?.data ?? null }
    : { ...extra },
});
export const initMessage = (p: { lang: string; save?: AdventureState['save']; milestones?: string[] }) =>
  hostMessage('init', { lang: p.lang, dir: p.lang === 'ar' ? 'rtl' : 'ltr', save: p.save ?? null, milestones: p.milestones ?? [] });
export const pauseMessage = (reason: string) => hostMessage('pause', { reason: (PAUSE_REASONS as readonly string[]).includes(reason) ? reason : 'parent' });

/** Pont installé AVANT le chargement du jeu : window.MejlissHost.postMessage(objet) arrive à l'application. */
export const BRIDGE_JS = "window.MejlissHost={postMessage:function(m){window.ReactNativeWebView.postMessage(typeof m==='string'?m:JSON.stringify(m));}};true;";
/** Réponse de l'application au jeu : un évènement « message » dont `data` est une chaîne JSON (le jeu accepte objet ou chaîne). */
export const toGameScript = (m: object) => `window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(JSON.stringify(m))}}));true;`;

/** Le jeu ne peut naviguer que dans son dossier /aventure/ du site ; tout autre lien (site, autre origine) est refusé. */
export function allowAdventureNavigation(url: string, siteUrl: string): boolean {
  if (url === 'about:blank') return true;
  try {
    const u = new URL(url); const s = new URL(siteUrl);
    return u.origin === s.origin && u.pathname.startsWith('/aventure/');
  } catch { return false; }
}
