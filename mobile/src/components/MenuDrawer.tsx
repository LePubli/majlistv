// Menu latéral (comme le tiroir du site) : pages à découvrir, catégories, compte, langue.
import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { reportAppError } from '@/lib/reportError';
import { practiceOn } from '@/lib/practice';
import { useAsync } from '@/lib/useAsync';
import { LOCALES, Locale } from '@/lib/i18n';
import { SITE_URL } from '@/lib/config';
import type { Category } from '@/lib/types';
import { colors } from '@/lib/theme';
import { Button, Chip, Txt } from './ui';
import { useKidsPending } from '@/lib/kidsPending';
import { badgeText } from '@/lib/ramadan';
import { resolveAppMenu, type AppItem, type Target } from '@/lib/menus';

type Item = { key: string; label: string; icon: React.ComponentProps<typeof Feather>['name']; go: () => void; on: boolean };

export function MenuDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, user, config, menus, feat, api, locale, setLocale, logout, dirStyle } = useSession();
  const pending = useKidsPending();
  const insets = useSafeAreaInsets();
  const cats = useAsync(async () => (await api.get<Category[]>('/categories').catch(() => [])).filter((c) => c.parentId == null), []);
  const site = (path: string) => () => { onClose(); void Linking.openURL(`${SITE_URL}${path}`); };
  // Écran ouvert AVANT la fermeture du menu ; si la navigation échoue, la cause est envoyée au serveur (Admin → Erreurs).
  const go = (fn: () => void, where: string) => { try { fn(); } catch (e) { reportAppError(e, `menu ${where}`); } onClose(); };
  const nav = (path: Parameters<typeof router.navigate>[0]) => () => go(() => router.navigate(path), String(path));

  // Projet Menus : un menu affecté à « Application — menu ☰ » (Admin → Menus) remplace la liste d'origine et les catégories.
  const custom = resolveAppMenu(menus?.app_drawer, { locale, loggedIn: !!user, role: user?.role, hasSeries: !!config?.hasSeries, feat, siteUrl: SITE_URL });
  const open = (tg: Target | null) => {
    if (!tg) return;
    if (tg.type !== 'route') onClose();
    if (tg.type === 'route') { go(() => router.navigate({ pathname: tg.pathname, params: tg.params } as never), tg.pathname); return; }
    void Linking.openURL(tg.url);
  };

  // Menu allégé (13/11) : ce qui est déjà dans la barre du bas (Accueil, Catalogue, Apprendre, Pratique, Mon compte) n'y est plus ;
  // Prière, Coran, Adhkar et Ramadan sont dans l'onglet « Pratique ». Trois groupes courts, catégories repliées.
  const groups: { key: string; title: string; items: Item[] }[] = [
    { key: 'watch', title: t('mnWatch'), items: [
      { key: 'series', label: t('seriesNav'), icon: 'layers', go: nav('/series'), on: !!config?.hasSeries },
      { key: 'collections', label: t('colNav'), icon: 'folder', go: nav('/collections'), on: feat('collections') },
      { key: 'shorts', label: t('shrTitle'), icon: 'zap', go: nav('/shorts'), on: feat('shorts') },
      // TV en direct et événements : onglet « En direct » du Catalogue depuis l'étape N1 (15/11), plus dans ce menu.
    ] },
    { key: 'listen', title: t('mnListen'), items: [
      { key: 'audyn', label: t('aud.nav'), icon: 'headphones', go: nav('/audyn'), on: feat('audyn') },
      { key: 'books', label: t('bkNav'), icon: 'book', go: site('/books'), on: !!config?.hasBooks },
      { key: 'quran', label: t('qrNav'), icon: 'book', go: nav('/quran'), on: feat('quran') && !practiceOn(feat) },
    ] },
    { key: 'mine', title: t('mnMine'), items: [
      { key: 'profiles', label: t('prSwitch'), icon: 'users', go: nav('/profiles'), on: !!user },
      { key: 'library', label: t('library'), icon: 'bookmark', go: nav('/library'), on: !!user && (feat('favorites') || feat('lists')) },
      { key: 'downloads', label: t('dl.open'), icon: 'download', go: nav('/downloads'), on: feat('offline') },
      { key: 'kids', label: t('kdNav'), icon: 'smile', go: nav('/kids'), on: feat('kids') },
    ] },
  ];
  const [catsOpen, setCatsOpen] = useState(false);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[{ flex: 1, flexDirection: 'row' }, dirStyle]}>
        <View style={{ width: '82%', maxWidth: 360, backgroundColor: colors.bg, borderEndWidth: 1, borderColor: colors.border, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Image source={require('../../assets/brand/emblem.png')} style={{ width: 32, height: 34 }} contentFit="contain" />
              <Image source={require('../../assets/brand/wordmark.png')} style={{ width: 88, height: 18 }} contentFit="contain" />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('hmClose')} onPress={onClose} hitSlop={10}><Feather name="x" size={22} color={colors.text} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24, gap: 2 }}>
            {custom ? custom.map((i) => <CustomRow key={i.key} item={i} open={open} />) : (
              <>
            {groups.map((g) => {
              const list = g.items.filter((i) => i.on);
              if (!list.length && g.key !== 'watch') return null;
              return (
                <View key={g.key}>
                  <Txt weight="bold" size={11} color={colors.muted} style={{ letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 8, paddingTop: g.key === 'watch' ? 4 : 14, paddingBottom: 4 }}>{g.title}</Txt>
                  {list.map((i) => (
                    <Pressable key={i.key} accessibilityRole="link" onPress={i.go} style={({ pressed }) => ({ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, borderRadius: 12, backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
                      <Feather name={i.icon} size={19} color={colors.goldLight} />
                      <Txt weight="medium" size={15} style={{ flex: 1 }}>{i.label}</Txt>
                      {/* Étape M4 : pastille des validations en attente sur l'entrée Kids (parent). */}
                      {i.key === 'kids' && badgeText(pending?.total ?? 0) ? (
                        <View accessibilityLabel={t('kpBadge', { n: pending?.total ?? 0 })} style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger }}>
                          <Txt weight="bold" size={12} color="#FFFFFF" style={{ writingDirection: 'ltr' }}>{badgeText(pending?.total ?? 0)}</Txt>
                        </View>
                      ) : null}
                    </Pressable>
                  ))}
                  {/* Catégories des vidéos : repliées (une seule ligne tant qu'on ne les ouvre pas). */}
                  {g.key === 'watch' && (cats.data ?? []).length > 0 ? (
                    <>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: catsOpen }} onPress={() => setCatsOpen((v) => !v)}
                        style={({ pressed }) => ({ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, borderRadius: 12, backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
                        <Feather name="grid" size={19} color={colors.goldLight} />
                        <Txt weight="medium" size={15} style={{ flex: 1 }}>{t('msCats')}</Txt>
                        <Feather name={catsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                      </Pressable>
                      {catsOpen ? (cats.data ?? []).map((c) => (
                        <Pressable key={c.id} accessibilityRole="link" onPress={() => go(() => router.navigate({ pathname: '/talks', params: { cat: String(c.id) } }), 'cat')}
                          style={({ pressed }) => ({ minHeight: 42, justifyContent: 'center', paddingStart: 43, paddingEnd: 10, borderRadius: 12, backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
                          <Txt size={14} color={colors.text2}>{c.name}</Txt>
                        </Pressable>
                      )) : null}
                    </>
                  ) : null}
                </View>
              );
            })}
              </>
            )}
            <View style={{ height: 1, backgroundColor: colors.borderSoft, marginVertical: 12 }} />
            {!user ? (
              <Pressable accessibilityRole="link" onPress={nav('/login')} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10 }}>
                <Feather name="log-in" size={19} color={colors.goldLight} /><Txt weight="medium" size={15}>{t('login')}</Txt>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="link" onPress={site('/pricing')} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10 }}>
              <Feather name="credit-card" size={19} color={colors.goldLight} /><Txt weight="medium" size={15}>{t('pricing')}</Txt>
            </Pressable>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 10 }}>
              {(Object.keys(LOCALES) as Locale[]).map((l) => <Chip key={l} label={LOCALES[l]} active={l === locale} onPress={() => setLocale(l)} />)}
            </View>
            <View style={{ paddingHorizontal: 10, gap: 10 }}>
              {!user ? <Button label={t('hmSubscribe')} onPress={() => { onClose(); router.push({ pathname: '/login', params: { mode: 'register' } }); }} /> : <Button label={t('logout')} variant="dark" onPress={() => { onClose(); void logout(); }} />}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18, paddingTop: 16 }}>
              {feat('onboarding') ? (
                <Pressable accessibilityRole="link" onPress={() => go(() => router.navigate({ pathname: '/', params: { tour: '1' } }), 'tour')} hitSlop={8}>
                  <Txt size={13} color={colors.muted}>{t('tourMenu')}</Txt>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="link" onPress={site('/licences')} hitSlop={8}><Txt size={13} color={colors.muted}>{t('licNav')}</Txt></Pressable>
            </View>
          </ScrollView>
        </View>
        <Pressable accessibilityLabel={t('hmClose')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      </View>
    </Modal>
  );
}

// Un élément d'un menu personnalisé : lien, ou titre qui déplie ses sous-liens (un lien qui porte un sous-menu garde son adresse en premier choix).
function CustomRow({ item, open }: { item: AppItem; open: (t: Target | null) => void }) {
  const [expanded, setExpanded] = useState(false);
  const row = { minHeight: 48, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 14, paddingHorizontal: 10, borderRadius: 12 };
  if (!item.children.length) {
    return (
      <Pressable accessibilityRole="link" onPress={() => open(item.target)} style={({ pressed }) => ({ ...row, backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
        <Feather name={item.icon as never} size={19} color={colors.goldLight} />
        <Txt weight="medium" size={15}>{item.label}</Txt>
      </Pressable>
    );
  }
  const kids: AppItem[] = item.target ? [{ ...item, children: [] }, ...item.children] : item.children;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((v) => !v)} style={({ pressed }) => ({ ...row, justifyContent: 'space-between', backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Feather name={(item.target ? item.icon : 'folder') as never} size={19} color={colors.goldLight} />
          <Txt weight="bold" size={15}>{item.label}</Txt>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {expanded ? (
        <View style={{ marginStart: 22, paddingStart: 8, borderStartWidth: 1, borderColor: colors.border }}>
          {kids.map((k) => (
            <Pressable key={k.key} accessibilityRole="link" onPress={() => open(k.target)} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12, backgroundColor: pressed ? colors.panel2 : 'transparent' })}>
              <Txt size={14} color={colors.text2}>{k.label}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
