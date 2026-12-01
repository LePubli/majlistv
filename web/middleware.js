// Content-Security-Policy du site public (liste blanche de ce que le navigateur a le droit de charger).
//
// Pourquoi un « middleware » : la politique contient un code aléatoire (nonce) différent à chaque page vue.
// Seuls les scripts portant ce code s'exécutent : un script injecté par une faille (XSS) n'en a pas, il est bloqué.
// Next.js ajoute lui-même le nonce à ses propres scripts quand il lit l'en-tête ci-dessous.
//
// Réglages (variables d'environnement du service majlistv-web, toutes facultatives) :
//   CSP_MODE             enforce (défaut) | report-only (le navigateur signale sans bloquer) | off (aucune CSP)
//   CSP_STORAGE_ORIGINS  adresse(s) du stockage vidéo/images (Garage), ex. https://s3.le-publicitaire.fr — séparées par des virgules.
//                        À défaut, on prend S3_PUBLIC_URL puis S3_ENDPOINT s'ils existent ; sinon tout https: est accepté
//                        pour les images, médias et envois (moins strict, mais le site continue de fonctionner).
//   CSP_EXTRA_FRAME      origines supplémentaires autorisées en cadre (iframe), séparées par des virgules.
//   CSP_MEDIA_ORIGINS    origines audio/vidéo supplémentaires (facultatif depuis l'étape A1 : voir ci-dessous).
// Récitateurs du Coran (étape A1) : les serveurs des deux catalogues (EveryAyah, Islamic Network) sont toujours autorisés en
// « media-src » (pour écouter un récitateur avant de le proposer), ainsi que l'origine de chaque récitateur proposé
// (liste lue sur l'API, GET /quran/reciters, gardée 5 minutes).
import { NextResponse } from 'next/server';
import { reciterOriginsOf } from './lib/quranAudio';

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

// Réduit une adresse complète à son origine (https://hote:port), seule forme acceptée par la CSP.
function origin(u) {
  try { return new URL(u).origin; } catch { return null; }
}

export const RECITER_ORIGINS = ['https://everyayah.com', 'https://cdn.islamic.network'];

// Origines des récitateurs proposés (adresse modèle → origine) ; en cas d'erreur, la dernière liste connue est gardée.
const reciterCache = { at: 0, origins: [] };
async function reciterOrigins() {
  const now = Date.now();
  if (now - reciterCache.at < 5 * 60 * 1000 || !process.env.API_URL) return reciterCache.origins;
  reciterCache.at = now;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const r = await fetch(`${process.env.API_URL.replace(/\/+$/, '')}/quran/reciters`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (r.ok) reciterCache.origins = reciterOriginsOf(await r.json());
  } catch { /* liste précédente gardée */ }
  return reciterCache.origins;
}

export function buildCsp(nonce, { https, dev, media = [] }) {
  const storage = [...new Set([...list(process.env.CSP_STORAGE_ORIGINS), process.env.S3_PUBLIC_URL, process.env.S3_ENDPOINT]
    .map((u) => (u ? origin(u) : null)).filter(Boolean))];
  // Sans adresse de stockage connue : schéma https: (ou http: en test local) plutôt que de casser les vidéos et images.
  const stor = storage.length ? storage : [https ? 'https:' : 'https: http:'];
  // 'self' : l'aperçu d'Admin → Apparence affiche une page du site dans un cadre (étape I1).
  const frames = ["'self'", 'https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://player.vimeo.com', 'https://www.dailymotion.com', 'https://geo.dailymotion.com', ...list(process.env.CSP_EXTRA_FRAME)];
  const d = {
    'default-src': ["'self'"],
    // strict-dynamic : les scripts chargés par un script de confiance (API YouTube / Vimeo) sont autorisés ;
    // les adresses listées ne servent qu'aux très vieux navigateurs qui ignorent strict-dynamic.
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", 'https://www.youtube.com', 'https://player.vimeo.com', 'https://geo.dailymotion.com', 'https://www.gstatic.com', ...(dev ? ["'unsafe-eval'"] : [])],
    // Les attributs style="…" de React ne peuvent pas porter de nonce : 'unsafe-inline' reste nécessaire pour les styles
    // (risque faible comparé aux scripts).
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https://i.ytimg.com', 'https://i.vimeocdn.com', 'https://www.dailymotion.com', 'https://*.dmcdn.net', 'https://archive.org', 'https://*.archive.org', ...stor],
    'media-src': [...new Set(["'self'", 'blob:', ...stor, ...RECITER_ORIGINS, ...media, ...list(process.env.CSP_MEDIA_ORIGINS).map(origin).filter(Boolean)])],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", 'https://www.gstatic.com', ...stor],
    'frame-src': frames,
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
  };
  const parts = Object.entries(d).map(([k, v]) => `${k} ${v.join(' ')}`);
  if (https) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

// La grande aventure (étape Kids 11) : le jeu est une page statique du site (/aventure/…) dans un cadre. Il n'a pas de nonce (il n'est pas rendu par Next) :
// sa propre politique est PLUS stricte que celle du site sur le réseau (rien d'externe, aucune connexion hors du site, aucun cadre) et n'autorise que
// ce qu'un moteur 3D exporté demande : ses scripts du site, le WebAssembly ('wasm-unsafe-eval'), les workers et blobs. Cette ouverture ne vaut QUE pour /aventure/.
export function buildGameCsp({ https } = {}) {
  const d = {
    'default-src': ["'none'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'media-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", 'data:', 'blob:'],
    'worker-src': ["'self'", 'blob:'],
    'child-src': ["'self'", 'blob:'],
    'object-src': ["'none'"], 'base-uri': ["'none'"], 'form-action': ["'none'"],
    'frame-ancestors': ["'self'"],
  };
  const parts = Object.entries(d).map(([k, v]) => `${k} ${v.join(' ')}`);
  if (https) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export async function middleware(req) {
  const mode = (process.env.CSP_MODE || 'enforce').toLowerCase();
  if (mode === 'off') return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/aventure/')) {
    const gproto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
    const g = NextResponse.next();
    g.headers.set(mode === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', buildGameCsp({ https: gproto === 'https' }));
    g.headers.set('Cache-Control', 'no-cache');
    return g;
  }

  const nonce = btoa(crypto.randomUUID());
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  const csp = buildCsp(nonce, { https: proto === 'https', dev: process.env.NODE_ENV !== 'production', media: await reciterOrigins() });
  const header = mode === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';

  // L'en-tête est aussi transmis à Next.js (requête) pour qu'il pose le nonce sur ses scripts.
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('x-pathname', req.nextUrl.pathname); // lu par app/layout.js : le back-office reste de gauche à droite (textes en français)
  headers.set(header, csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set(header, csp);
  return res;
}

export const config = {
  // Pages uniquement : ni fichiers statiques, ni le proxy /api (l'API pose ses propres en-têtes).
  matcher: [{ source: '/((?!api/|_next/static|_next/image|favicon|icon-|apple-touch-icon|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml|webmanifest)$).*)' }],
};
