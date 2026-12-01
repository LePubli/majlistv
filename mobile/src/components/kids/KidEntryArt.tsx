// Mejliss Kids : illustration d'entrée d'une rubrique (quiz, défis, jeux, Grand Voyage). Image du site (https://<site>/kids/img/<style>/…),
// donc une mise à jour des images ne demande pas de nouvelle application. Décorative : le titre de la rubrique reste le texte lu.
import React from 'react';
import { Image } from 'react-native';
import { SITE_URL } from '@/lib/config';

export type EntryName = 'quiz' | 'defis_du_mois' | 'jeux_en_famille' | 'grand_voyage';
export const entryArtUrl = (site: string, art: string, name: EntryName) => `${site.replace(/\/+$/, '')}/kids/img/${art === 'realiste' ? 'realiste' : 'enfantin'}/entree-${name}.webp`;

export function KidEntryArt({ art, name, height = 160 }: { art: string; name: EntryName; height?: number }) {
  if (art !== 'enfantin' && art !== 'realiste') return null;
  return <Image source={{ uri: entryArtUrl(SITE_URL, art, name) }} accessible={false} resizeMode="cover" style={{ width: '100%', maxWidth: 640, height, borderRadius: 20 }} />;
}
