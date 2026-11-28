// Au lancement de l'appli, ouvre « Qui regarde ? » si le compte a plus d'un profil (adulte ou enfant). Un compte à profil unique ne voit rien.
// Une fois par lancement (mémoire seulement) ; se remet à zéro à la déconnexion.
import { useEffect } from 'react';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useKid } from '@/lib/kidSession';
import { needsPicker, type ProfilesState } from '@/lib/profiles';

let checkedFor: string | null = null;
export const markProfilePicked = (accountKey: string | null) => { checkedFor = accountKey; };

export function ProfileGate({ to = '/profiles' }: { to?: string }) {
  const { ready, user, api } = useSession();
  const { kid } = useKid();
  useEffect(() => {
    if (!user) { checkedFor = null; return undefined; }
    if (!ready || kid || checkedFor) return undefined;
    checkedFor = 'pending'; // une seule vérification à la fois
    let alive = true;
    api.get<ProfilesState>('/me/profiles').then((d) => {
      if (!alive) return;
      checkedFor = d.current;
      if (needsPicker(d)) router.replace(to as never);
    }).catch(() => { if (alive) checkedFor = null; }); // réseau absent : on réessaiera
    return () => { alive = false; if (checkedFor === 'pending') checkedFor = null; };
  }, [ready, user, kid, api, to]);
  return null;
}
