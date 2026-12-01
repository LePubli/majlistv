// Mejliss Kids : pause prière. Écran plein qui se ferme avec « Je reviens après » ; ne dépend d'aucune heure de prière (même règle que le site).
import React from 'react';
import { Modal, View } from 'react-native';
import { useSession } from '@/lib/session';
import { KC } from '@/lib/kids';
import { KButton, KTxt } from '@/components/kids/KidUi';

export function KidPrayerPause({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, dirStyle } = useSession();
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(7,11,39,0.94)' }, dirStyle]} accessibilityViewIsModal>
        <View style={{ width: '100%', maxWidth: 420, alignItems: 'center', gap: 14, padding: 28, borderRadius: 28, backgroundColor: KC.surface, borderWidth: 2, borderColor: KC.accent }}>
          <KTxt size={56} style={{ lineHeight: 68 }}>🕌</KTxt>
          <KTxt weight="extrabold" size={24} accessibilityRole="header" style={{ textAlign: 'center' }}>{t('kpzTitle' as never)}</KTxt>
          <KTxt style={{ textAlign: 'center' }} color={KC.text2}>{t('kpzText' as never)}</KTxt>
          <KButton label={t('kpzBack' as never)} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
