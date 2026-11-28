'use client';
// « Qui regarde ? » : profils adultes et profils enfants côte à côte ; gérer (ajouter, renommer, changer l'avatar, supprimer).
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from './Providers';
import { AVATAR_EMOJI } from '../lib/kids';
import { profileEmoji, PROFILE_EMOJI } from '../lib/profiles';

const FLAG = 'pf_ok';
const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/');

function Face({ emoji, size = 88 }) {
  return <span className="pf-face" style={{ width: size, height: size, fontSize: size * 0.55 }} aria-hidden="true">{emoji}</span>;
}

export default function ProfilesClient() {
  const { t, user, kid, ready, call, login, enterKid } = useApp();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [d, setD] = useState(null);
  const [manage, setManage] = useState(false);
  const [form, setForm] = useState(null); // { id?, name, avatar }
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await call('/me/profiles');
    if (r.ok) setD(r.data); else setErr(r.data?.error || t('errGeneric'));
  }, [call, t]);
  useEffect(() => { if (ready && user && !kid) load(); }, [ready, user, kid, load]);
  useEffect(() => { if (ready && !user && !kid) router.replace('/login?next=/profils'); }, [ready, user, kid, router]);

  if (!ready) return <main className="page pf-page" />;
  if (kid) return <main className="page pf-page"><h1>{t('prWho')}</h1><p className="meta">{t('prKidMode')}</p></main>;
  if (!user || !d) return <main className="page pf-page">{err && <p className="error" role="alert">{err}</p>}</main>;

  const done = () => { try { sessionStorage.setItem(FLAG, '1'); } catch { /* stockage bloqué */ } };
  const pickAdult = async (p) => {
    setErr('');
    if (p.current) { done(); router.push(next); return; }
    setBusy(true);
    const r = await call(`/me/profiles/${p.id}/switch`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) { setErr(r.data?.error || t('errGeneric')); return; }
    login(r.data.token, r.data.user); done(); router.push(next);
  };
  const pickKid = async (p) => {
    setErr(''); setBusy(true);
    const r = await call(`/me/kids/profiles/${p.id}/enter`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) {
      if (r.data?.code === 'pin_required') { router.push('/kids'); return; } // le code parental se définit dans l'espace parent
      setErr(r.data?.code === 'subscription_required' ? t('kdNeedSub') : (r.data?.error || t('errGeneric'))); return;
    }
    done(); enterKid(r.data.token, r.data.profile); router.push('/kids');
  };
  const save = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const body = JSON.stringify({ name: form.name, avatar: form.avatar });
    const r = form.id ? await call(`/me/profiles/${form.id}`, { method: 'PATCH', body }) : await call('/me/profiles', { method: 'POST', body });
    setBusy(false);
    if (!r.ok) { setErr(r.data?.code === 'duplicate' ? t('prDuplicate') : (r.data?.error || t('errGeneric'))); return; }
    setForm(null); load();
  };
  const del = async (p) => {
    if (!window.confirm(t('prDeleteConfirm').replace('{name}', p.name))) return;
    const r = await call(`/me/profiles/${p.id}`, { method: 'DELETE' });
    if (!r.ok) { setErr(r.data?.error || t('errGeneric')); return; }
    if (p.current) { // on supprime le profil en cours : retour au profil principal
      const owner = d.adults.find((a) => a.isOwner);
      if (owner) { const s = await call(`/me/profiles/${owner.id}/switch`, { method: 'POST' }); if (s.ok) login(s.data.token, s.data.user); }
    }
    load();
  };

  return (
    <main className="page pf-page">
      <h1>{manage ? t('prManage') : t('prWho')}</h1>
      {err && <p className="error" role="alert">{err}</p>}
      <ul className="pf-grid">
        {d.adults.map((p) => (
          <li key={p.id}>
            <button type="button" className={`pf-tile${p.current ? ' pf-current' : ''}`} disabled={busy}
              onClick={() => (manage ? setForm({ id: p.id, name: p.name, avatar: p.avatar }) : pickAdult(p))} aria-current={p.current ? 'true' : undefined}>
              <Face emoji={profileEmoji(p.avatar)} />
              <b>{p.name}</b>
              {manage && <span className="meta small">{t('prEdit')}</span>}
              {!manage && p.isOwner && <span className="meta small">{t('prOwner')}</span>}
            </button>
            {manage && !p.isOwner && <button type="button" className="link pf-del" onClick={() => del(p)}>{t('prDelete')}</button>}
          </li>
        ))}
        {d.kids.map((p) => (
          <li key={p.id}>
            <button type="button" className="pf-tile pf-kid" disabled={busy || manage} onClick={() => pickKid(p)}>
              <Face emoji={AVATAR_EMOJI[p.avatar] || '🦁'} />
              <b>{p.name}</b>
              <span className="pf-badge">{t('prKids')}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="pf-tile pf-add" disabled={busy} onClick={() => { setManage(true); setForm({ name: '', avatar: 'star' }); }}>
            <Face emoji="＋" />
            <b>{t('prAdd')}</b>
          </button>
        </li>
      </ul>
      {form && (
        <form className="panel pf-form" onSubmit={save}>
          <h2 className="panel-title">{form.id ? t('prEdit') : t('prAdd')}</h2>
          <label className="fld"><span>{t('prName')}</span><input required maxLength={30} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></label>
          <fieldset className="pf-avatars">
            <legend>{t('prAvatar')}</legend>
            {Object.entries(PROFILE_EMOJI).map(([k, e]) => (
              <label key={k} className={form.avatar === k ? 'on' : undefined}>
                <input type="radio" name="pf-avatar" value={k} checked={form.avatar === k} onChange={() => setForm({ ...form, avatar: k })} />
                <span aria-hidden="true">{e}</span><span className="sr-only">{k}</span>
              </label>
            ))}
          </fieldset>
          <div className="panel-actions">
            <button className="btn" disabled={busy}>{t('prSave')}</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>{t('prCancel')}</button>
          </div>
        </form>
      )}
      <p className="pf-actions">
        <button type="button" className="btn ghost" onClick={() => { setManage((v) => !v); setForm(null); setErr(''); }} aria-expanded={manage}>{manage ? t('prDone') : t('prManage')}</button>
        {manage && <Link className="btn ghost" href="/kids">{t('prKidsManage')}</Link>}
      </p>
    </main>
  );
}
