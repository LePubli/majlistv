// Carte « Premium » (comme le site) : titre en majuscules posé sur le bas de l'image, rond de lecture en haut à droite,
// petite étiquette rectangulaire en haut à gauche.
import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { Txt } from '../ui';

export function OverlayTitle({ title, size = 12 }: { title: string; size?: number }) {
  return (
    <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(3,4,10,0.72)', 'rgba(3,4,10,0.95)']} style={{ position: 'absolute', start: 0, end: 0, bottom: 0, paddingTop: size * 2.6, paddingHorizontal: 9, paddingBottom: 10 }}>
      <Txt weight="extrabold" size={size} color="#fff" numberOfLines={3} style={{ textTransform: 'uppercase', lineHeight: Math.round(size * 1.25) }}>{title}</Txt>
    </LinearGradient>
  );
}

export function Tag({ label, top = 8 }: { label: string; top?: number }) {
  if (!label) return null;
  return (
    <View style={{ position: 'absolute', start: 8, top, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2, backgroundColor: 'rgba(8,13,23,0.85)' }}>
      <Txt weight="bold" size={8} color="#fff" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</Txt>
    </View>
  );
}

export function PlayDot() {
  return (
    <View style={{ position: 'absolute', end: 8, top: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)', backgroundColor: 'rgba(3,4,10,0.5)' }}>
      <Feather name="play" size={12} color="#fff" />
    </View>
  );
}
