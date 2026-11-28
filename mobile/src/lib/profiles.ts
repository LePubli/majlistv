// Profils adultes (« Qui regarde ? ») : règles pures et avatars, partagés par l'écran des profils et la garde de démarrage.
export type AdultProfile = { id: string; name: string; avatar: string; isOwner: boolean; current: boolean };
export type KidProfileLite = { id: string; name: string; avatar: string; band: string };
export type ProfilesState = { current: string; adults: AdultProfile[]; kids: KidProfileLite[]; avatars: string[]; needsPicker: boolean };

export const PROFILE_EMOJI: Record<string, string> = { lion: '🦁', owl: '🦉', fox: '🦊', turtle: '🐢', rabbit: '🐰', bear: '🐻', camel: '🐪', star: '⭐', moon: '🌙', book: '📖', tree: '🌳', sun: '☀️' };
export const profileEmoji = (a: string | null | undefined) => PROFILE_EMOJI[a ?? ''] ?? PROFILE_EMOJI.star;

/** « Qui regarde ? » ne s'affiche que s'il y a plus d'un profil (adulte ou enfant). */
export const needsPicker = (d: Pick<ProfilesState, 'adults' | 'kids'> | null | undefined): boolean =>
  !!d && (d.adults?.length ?? 0) + (d.kids?.length ?? 0) > 1;
