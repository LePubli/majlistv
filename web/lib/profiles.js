// Profils adultes (« Qui regarde ? ») : avatars (emoji) et règles pures, partagés par l'écran des profils et la garde de démarrage.
export const PROFILE_EMOJI = { lion: '🦁', owl: '🦉', fox: '🦊', turtle: '🐢', rabbit: '🐰', bear: '🐻', camel: '🐪', star: '⭐', moon: '🌙', book: '📖', tree: '🌳', sun: '☀️' };
export const profileEmoji = (a) => PROFILE_EMOJI[a] || PROFILE_EMOJI.star;

// Pages où l'on ne redirige jamais vers « Qui regarde ? » (connexion, administration, pages légales…).
const NO_GATE = /^\/(profils|login|register|forgot|reset|welcome|admin|studio|legal|licences|unsubscribe|api|kids|tv|apercu-theme|pb-preview|editeur)(\/|$)/;
export const gateApplies = (path) => !NO_GATE.test(path || '/');

// Faut-il afficher « Qui regarde ? » ? Seulement s'il y a plus d'un profil (adulte ou enfant).
export const needsPicker = (d) => Boolean(d) && ((d.adults?.length || 0) + (d.kids?.length || 0)) > 1;
