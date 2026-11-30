// « Qui regarde ? » sur la télé : profils adultes et enfants au même endroit, choisis à la télécommande.
// Ajouter, renommer ou supprimer un profil se fait sur le téléphone ou le site (saisie au clavier).
import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { useAsync } from '@/lib/useAsync';
import { ApiError } from '@/lib/api';
import { avatarEmoji } from '@/lib/kids';
import { profileEmoji, type AdultProfile, type KidProfileLite, type ProfilesState } from '@/lib/profiles';
import { markProfilePicked } from '@/components/ProfileGate';
import { tvc, useTv } from '@/lib/tvTheme';
import { Loading, Txt } from '@/components/ui';
import { TvButton } from '@/components/tv/TvButton';
import { Focusable } from '@/components/tv/Focusable';

function Face({ emoji, name, sub, badge, first, current, disabled, onPress }: { emoji: string; name: string; sub?: string; badge?: string; first?: boolean; current?: boolean; disabled?: boolean; onPress: () => void }) {
  const { u } = useTv();
  return (
    <Focusable first={first} ring={false} scale={1.08} radius={u(130)} disabled={disabled} accessibilityRole="button" accessibilityLabel={name} onPress={onPress}>
      {(on) => (
        <View style={{ alignItems: 'center', gap: u(18), width: u(240) }}>
          <View style={{ width: u(200), height: u(200), borderRadius: u(100), alignItems: 'center', justifyContent: 'center', backgroundColor: tvc.panel,
            borderWidth: u(8), borderColor: on ? tvc.text : current ? tvc.accent : 'transparent' }}>
            <Txt size={u(100)} style={{ lineHeight: u(120) }}>{emoji}</Txt>
          </View>
          <Txt weight="extrabold" size={u(34)} color={on ? tvc.text : tvc.text2} numberOfLines={1}>{name}</Txt>
          {badge ? <View style={{ paddingHorizontal: u(16), paddingVertical: u(2), borderRadius: 999, backgroundColor: tvc.accent, marginTop: -u(6) }}><Txt weight="bold" size={u(20)}>{badge}</Txt></View> : null}
          {sub ? <Txt size={u(20)} color={tvc.muted} style={{ marginTop: -u(6) }}>{sub}</Txt> : null}
        </View>
      )}
    </Focusable>
  );
}

export default function TvProfiles() {
  const { t, user, api, adopt, dirStyle } = useSession();
  const { u } = useTv();
  const { kid, enter } = useKid();
  const st = useAsync(async () => (user ? await api.get<ProfilesState>('/me/profiles') : null), [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (kid) return <Redirect href="/tv/kids/garden" />;
  if (!user) return <Redirect href="/tv/account" />;
  const d = st.data;

  const pickAdult = async (p: AdultProfile) => {
    setMsg('');
    if (!p.current) {
      setBusy(true);
      try { await adopt(await api.post<{ token: string; user: never }>(`/me/profiles/${p.id}/switch`, {})); } catch (e) { setMsg(e instanceof ApiError ? e.message : t('common.error')); setBusy(false); return; }
      setBusy(false);
    }
    markProfilePicked(p.id);
    router.replace('/tv');
  };
  const pickKid = async (p: KidProfileLite) => {
    setMsg(''); setBusy(true);
    try { await enter(p.id); markProfilePicked('kids'); router.replace('/tv/kids/garden'); }
    catch (e) { if (e instanceof ApiError && e.code === 'pin_required') router.replace('/tv/kids'); else setMsg(e instanceof ApiError ? e.message : t('common.error')); }
    finally { setBusy(false); }
  };

  return (
    <View style={[{ flex: 1, backgroundColor: tvc.bg }, dirStyle]}>
      {st.loading && !d ? <Loading /> : !d ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: u(30) }}>
          <Txt size={u(30)} color={tvc.text2}>{t('common.error')}</Txt>
          <TvButton first label={t('common.retry')} icon="refresh-cw" onPress={st.reload} />
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', paddingTop: u(150), gap: u(60) }}>
          <Txt weight="extrabold" size={u(68)} accessibilityRole="header">{t('prWho')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: u(56), paddingHorizontal: u(96) }}>
            {d.adults.map((p, i) => (
              <Face key={p.id} first={i === 0} emoji={profileEmoji(p.avatar)} name={p.name} current={p.current} disabled={busy} sub={p.isOwner ? t('prOwner') : undefined} onPress={() => { void pickAdult(p); }} />
            ))}
            {d.kids.map((p) => (
              <Face key={p.id} emoji={avatarEmoji(p.avatar)} name={p.name} badge={t('prKids')} disabled={busy} onPress={() => { void pickKid(p); }} />
            ))}
          </View>
          {msg ? <Txt size={u(24)} color="#FF8A8A">{msg}</Txt> : null}
        </View>
      )}
      <View style={{ position: 'absolute', bottom: u(54), start: u(96), end: u(96), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: u(30) }}>
        <TvButton label={t('tv.backToTv')} icon="arrow-left" onPress={() => router.replace('/tv')} />
        <Txt size={u(20)} color={tvc.muted} style={{ flex: 1, textAlign: 'right', lineHeight: u(28) }}>{t('tv.profilesManage')}</Txt>
      </View>
    </View>
  );
}
