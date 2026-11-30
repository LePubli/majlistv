// « Qui regarde ? » : profils adultes et profils enfants au même endroit ; gérer (ajouter, renommer, changer l'avatar, supprimer).
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { ApiError } from '@/lib/api';
import { colors, radius } from '@/lib/theme';
import { avatarEmoji } from '@/lib/kids';
import { PROFILE_EMOJI, profileEmoji, type AdultProfile, type KidProfileLite, type ProfilesState } from '@/lib/profiles';
import { markProfilePicked } from '@/components/ProfileGate';
import { Button, Field, IconButton, Loading, Txt, screenStyle } from '@/components/ui';

type Form = { id?: string; name: string; avatar: string } | null;

function Tile({ emoji, name, sub, badge, current, onPress, disabled }: { emoji: string; name: string; sub?: string; badge?: string; current?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: '100%', alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: radius.card, borderWidth: 2, borderColor: current ? colors.goldLine : 'transparent', opacity: pressed || disabled ? 0.7 : 1 })}>
      <View style={{ width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panel, borderWidth: 2, borderColor: colors.border }}>
        <Txt size={44} style={{ lineHeight: 54 }}>{emoji}</Txt>
      </View>
      <Txt weight="extrabold" size={16} numberOfLines={1} style={{ maxWidth: '90%' }}>{name}</Txt>
      {badge ? <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.gold }}><Txt weight="bold" size={11} color={colors.onGold}>{badge}</Txt></View> : null}
      {sub ? <Txt size={12} color={colors.muted}>{sub}</Txt> : null}
    </Pressable>
  );
}

export default function ProfilesScreen() {
  const { t, user, api, adopt, dirStyle, isRTL } = useSession();
  const { kid, enter } = useKid();
  const state = useAsync(async () => (user ? await api.get<ProfilesState>('/me/profiles') : null), [user?.id]);
  const [manage, setManage] = useState(false);
  const [form, setForm] = useState<Form>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const fail = (e: unknown) => setMsg(e instanceof ApiError && e.code === 'duplicate' ? t('prDuplicate') : e instanceof ApiError ? e.message : t('common.error'));

  if (kid) return <SafeAreaView style={[screenStyle, dirStyle, { padding: 24 }]}><Txt weight="extrabold" size={22}>{t('prWho')}</Txt><Txt color={colors.muted}>{t('prKidMode')}</Txt></SafeAreaView>;
  if (!user) return <SafeAreaView style={[screenStyle, dirStyle, { padding: 24, gap: 14 }]}><Button label={t('login')} onPress={() => router.replace('/login')} /></SafeAreaView>;
  const d = state.data;
  if (state.loading && !d) return <SafeAreaView style={[screenStyle, dirStyle]}><Loading /></SafeAreaView>;
  if (!d) return <SafeAreaView style={[screenStyle, dirStyle, { padding: 24, gap: 14 }]}><Txt>{t('common.error')}</Txt><Button label={t('common.retry')} onPress={state.reload} /></SafeAreaView>;

  const pickAdult = async (p: AdultProfile) => {
    setMsg('');
    if (!p.current) {
      setBusy(true);
      try { await adopt(await api.post<{ token: string; user: never }>(`/me/profiles/${p.id}/switch`, {})); } catch (e) { fail(e); setBusy(false); return; }
      setBusy(false);
    }
    markProfilePicked(p.id);
    router.replace('/');
  };
  const pickKid = async (p: KidProfileLite) => {
    setMsg(''); setBusy(true);
    try { await enter(p.id); markProfilePicked('kids'); router.replace('/kids/garden'); }
    catch (e) { if (e instanceof ApiError && e.code === 'pin_required') router.push('/kids'); else fail(e); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!form || !form.name.trim()) return;
    setBusy(true); setMsg('');
    try {
      if (form.id) await api.patch(`/me/profiles/${form.id}`, { name: form.name.trim(), avatar: form.avatar });
      else await api.post('/me/profiles', { name: form.name.trim(), avatar: form.avatar });
      setForm(null); state.reload();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const remove = (p: AdultProfile) => Alert.alert(t('prManage'), t('prDeleteConfirm', { name: p.name }), [
    { text: t('prCancel'), style: 'cancel' },
    { text: t('prDelete'), style: 'destructive', onPress: () => {
      void (async () => {
        try {
          await api.del(`/me/profiles/${p.id}`);
          if (p.current) { const owner = d.adults.find((a) => a.isOwner); if (owner) await adopt(await api.post<{ token: string; user: never }>(`/me/profiles/${owner.id}/switch`, {})); }
          state.reload();
        } catch (e) { fail(e); }
      })();
    } },
  ]);

  return (
    <SafeAreaView style={[screenStyle, dirStyle]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label={t('common.close')} onPress={leave}><Feather name={isRTL ? 'arrow-right' : 'arrow-left'} size={20} color={colors.text} /></IconButton>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }}>
        <Txt weight="extrabold" size={26} accessibilityRole="header" style={{ textAlign: 'center' }}>{manage ? t('prManage') : t('prWho')}</Txt>
        {msg ? <Txt color={colors.danger} accessibilityRole="alert" style={{ textAlign: 'center' }}>{msg}</Txt> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
          {d.adults.map((p) => (
            <View key={p.id} style={{ width: '50%', paddingHorizontal: 6 }}>
              <Tile emoji={profileEmoji(p.avatar)} name={p.name} current={p.current} disabled={busy}
                sub={manage ? t('prEdit') : p.isOwner ? t('prOwner') : undefined}
                onPress={() => (manage ? setForm({ id: p.id, name: p.name, avatar: p.avatar }) : void pickAdult(p))} />
              {manage && !p.isOwner ? (
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => remove(p)} style={{ alignSelf: 'center', paddingVertical: 4 }}>
                  <Txt size={12} color={colors.danger}>{t('prDelete')}</Txt>
                </Pressable>
              ) : null}
            </View>
          ))}
          {d.kids.map((p) => (
            <View key={p.id} style={{ width: '50%', paddingHorizontal: 6 }}>
              <Tile emoji={avatarEmoji(p.avatar)} name={p.name} badge={t('prKids')} disabled={busy || manage} onPress={() => { void pickKid(p); }} />
            </View>
          ))}
          <View style={{ width: '50%', paddingHorizontal: 6 }}>
            <Tile emoji="＋" name={t('prAdd')} disabled={busy} onPress={() => { setManage(true); setForm({ name: '', avatar: 'star' }); }} />
          </View>
        </View>

        {form ? (
          <View style={{ gap: 12, padding: 16, borderRadius: radius.panel, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border }}>
            <Txt weight="bold" size={17}>{form.id ? t('prEdit') : t('prAdd')}</Txt>
            <Field label={t('prName')} value={form.name} maxLength={30} autoFocus onChangeText={(v) => setForm({ ...form, name: v })} />
            <Txt size={13} color={colors.muted}>{t('prAvatar')}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {Object.entries(PROFILE_EMOJI).map(([k, e]) => (
                <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: form.avatar === k }} accessibilityLabel={k} onPress={() => setForm({ ...form, avatar: k })}
                  style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: form.avatar === k ? colors.gold : colors.border }}>
                  <Txt size={24} style={{ lineHeight: 30 }}>{e}</Txt>
                </Pressable>
              ))}
            </View>
            <Button label={t('prSave')} loading={busy} disabled={!form.name.trim()} onPress={() => { void save(); }} />
            <Button label={t('prCancel')} variant="ghost" onPress={() => setForm(null)} />
          </View>
        ) : null}

        <View style={{ gap: 10, marginTop: 4 }}>
          <Button label={manage ? t('prDone') : t('prManage')} variant="ghost" onPress={() => { setManage((v) => !v); setForm(null); setMsg(''); }} />
          {manage ? <Button label={t('prKidsManage')} variant="ghost" onPress={() => router.push('/kids')} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
