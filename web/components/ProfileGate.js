'use client';
// Au début d'une session, ouvre « Qui regarde ? » si le compte a plus d'un profil (adulte ou enfant). Un compte à profil unique ne voit rien.
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from './Providers';
import { gateApplies, needsPicker } from '../lib/profiles';

const FLAG = 'pf_ok';

export default function ProfileGate() {
  const { user, kid, ready, call } = useApp();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!ready || !user || kid || !gateApplies(path)) return undefined;
    let done = false;
    try { done = sessionStorage.getItem(FLAG) === '1'; } catch { done = false; }
    if (done) return undefined;
    let dead = false;
    call('/me/profiles').then((r) => {
      if (dead || !r.ok) return;
      if (needsPicker(r.data)) router.replace(`/profils?next=${encodeURIComponent(path)}`);
      else { try { sessionStorage.setItem(FLAG, '1'); } catch { /* stockage bloqué : on revérifiera */ } }
    });
    return () => { dead = true; };
  }, [ready, user, kid, path, call, router]);
  return null;
}
