// Jeton de lecture court (HMAC) : autorise la lecture des playlists HLS d'une vidéo précise.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from './config.js';

const sign = (talkId, exp, kind = 'play') =>
  createHmac('sha256', config.jwtSecret).update(`${kind}:${talkId}:${exp}`).digest('base64url');

export function makePlaybackToken(talkId, ttlSeconds = 6 * 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${sign(talkId, exp)}`;
}

// Jeton d'aperçu : mêmes règles mais signature différente ; ne donne accès qu'au début de la vidéo.
export function makePreviewToken(talkId, ttlSeconds = 2 * 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `p${exp}.${sign(talkId, exp, 'preview')}`;
}

// Jeton « enfant » : délivré par la fiche vidéo à une session Kids. Il n'ouvre QUE la vidéo et les sous-titres validés
// (verrou Kids, contrôlé à chaque demande). Tout le reste (résumés, doublage, corrections) le refuse : il n'est reconnu
// que par les routes qui l'acceptent explicitement avec checkKidToken.
export function makeKidToken(talkId, ttlSeconds = 4 * 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `k${exp}.${sign(talkId, exp, 'kid')}`;
}

const PREFIX = { play: '', preview: 'p', kid: 'k' };

function verify(talkId, token, kind) {
  if (typeof token !== 'string') return false;
  const [rawExp, mac] = token.split('.');
  const prefix = PREFIX[kind];
  if (!(rawExp || '').startsWith(prefix)) return false;
  const exp = (rawExp || '').slice(prefix.length);
  if (!/^\d+$/.test(exp) || !mac || Number(exp) < Date.now() / 1000) return false;
  const a = Buffer.from(mac);
  const b = Buffer.from(sign(talkId, exp, kind));
  return a.length === b.length && timingSafeEqual(a, b);
}

// Lecture complète (abonné, gratuit, propriétaire).
export const checkPlaybackToken = (talkId, token) => verify(talkId, token, 'play');

export const checkKidToken = (talkId, token) => verify(talkId, token, 'kid');

// 'full' | 'preview' | null
export function playbackLevel(talkId, token) {
  if (verify(talkId, token, 'play')) return 'full';
  if (verify(talkId, token, 'preview')) return 'preview';
  return null;
}
