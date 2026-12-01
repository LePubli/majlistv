// Mejliss Kids sur la télé : cadre commun des écrans (menu de gauche + contenu), pour que toute la télé ait la même navigation.
import React from 'react';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { KC } from '@/lib/kids';
import { TvKidRail } from '@/components/tv/TvKidRail';

export function TvKidFrame({ active, children }: { active: string; children: React.ReactNode }) {
  const { dirStyle } = useSession();
  return (
    <View style={[{ flex: 1, flexDirection: 'row', backgroundColor: KC.bg }, dirStyle]}>
      <TvKidRail active={active} focusFirst={false} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
