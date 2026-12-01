'use client';
// Mejliss Kids, côté parent : qui regarde ? (choix du profil), création et gestion des profils, code parental.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from './Providers';
import { AVATAR_EMOJI, BANDS, bandLabel } from '../lib/kids';
import KidsControls from './KidsControls';
import { KidActionsParent } from './KidsActions';
import { KidRamadanParent } from './KidsRamadan';
import KidsReport from './KidsReport';
import KidsBanner from './KidsBanner';
import KidPage from './KidPage';

function Avatar({ a, size = 56 }) { return <span className="kd-avatar" style={{ fontSize: size * 0.7, width: size, height: size }} aria-hidden="true">{AVATAR_EMOJI[a] || '🦁'}</span>; }

function PinForm({ t, call, hasPin, onDone }) {
  const [cur, setCur] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const save = async (e) => {
    e.preventDefault(); setMsg(null);
    const r = await call('/me/kids/pin', { method: 'PUT', body: JSON.stringify({ code, ...(hasPin ? { current: cur } : {}) }) });
    if (!r.ok) { setMsg({ ok: false, text: r.data?.code === 'bad_pin' ? t('kdPinBad') : r.data?.code === 'locked' ? r.data.error : (r.data?.error || t('errGeneric')) }); return; }
    setCur(''); setCode(''); setMsg({ ok: true, text: t('kdPinSaved') }); onDone();
  };
  return (
    <form className="panel kd-form" onSubmit={save}>
      <h2 className="panel-title">{t('kdPinTitle')}</h2>
      <p className="meta small">{hasPin ? t('kdPinHelp') : t('kdPinFirst')}</p>
      {hasPin && <label className="fld"><span>{t('kdPinCur')}</span><input type="password" inputMode="numeric" autoComplete="off" pattern="\d{4,6}" maxLength={6} required value={cur} onChange={(e) => setCur(e.target.value)} /></label>}
      <label className="fld"><span>{hasPin ? t('kdPinNew') : t('kdPinTitle')}</span><input type="password" inputMode="numeric" autoComplete="new-password" pattern="\d{4}" minLength={4} maxLength={4} required value={code} onChange={(e) => setCode(e.target.value)} /></label>
      {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="status">{msg.text}</p>}
      <div className="panel-actions"><button className="btn">{t('kdPinSave')}</button></div>
    </form>
  );
}

function ProfileForm({ t, call, p, bands, avatars, onDone, onCancel }) {
  const [f, setF] = useState({ name: p?.name || '', avatar: p?.avatar || avatars[0], band: p?.band || '3-5' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const r = await call(p ? `/me/kids/profiles/${p.id}` : '/me/kids/profiles', { method: p ? 'PATCH' : 'POST', body: JSON.stringify(f) });
    if (!r.ok) { setErr(r.data?.code === 'duplicate' ? t('kdDuplicate') : r.data?.code === 'limit' ? t('kdLimitReached').replace('{n}', r.data.max).replace(/\{s\}/g, r.data.max > 1 ? 's' : '') : (r.data?.error || t('errGeneric'))); return; }
    onDone();
  };
  return (
    <form className="panel kd-form" onSubmit={submit}>
      <label className="fld"><span>{t('kdName')}</span><input required maxLength={30} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></label>
      <fieldset className="kd-pick"><legend>{t('kdAvatar')}</legend>
        {avatars.map((a) => <button key={a} type="button" className={f.avatar === a ? 'kd-opt on' : 'kd-opt'} aria-pressed={f.avatar === a} onClick={() => setF({ ...f, avatar: a })}><Avatar a={a} size={44} /></button>)}
      </fieldset>
      <fieldset className="kd-pick"><legend>{t('kdBand')}</legend>
        {bands.map((b) => <button key={b} type="button" className={f.band === b ? 'pill on' : 'pill'} aria-pressed={f.band === b} onClick={() => setF({ ...f, band: b })}>{bandLabel(b, t)}</button>)}
      </fieldset>
      <p className="meta small">{t('kdBandsHelp')}</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="panel-actions"><button className="btn">{p ? t('save') : t('kdCreate')}</button>{onCancel && <button type="button" className="btn ghost" onClick={onCancel}>{t('kdCancel')}</button>}</div>
    </form>
  );
}

export default function KidsParent() {
  const { t, call, user, ready, enterKid, feat } = useApp();
  const [d, setD] = useState(null);
  const [state, setState] = useState('loading'); // loading | ok | off
  const [manage, setManage] = useState(false);
  const [edit, setEdit] = useState(null); // profil en cours de modification, ou 'new'
  const [ctrl, setCtrl] = useState(null); // profil dont on règle le contrôle parental
  const [act, setAct] = useState(null); // profil dont on gère les petites actions
  const [rm, setRm] = useState(null); // profil dont on suit le circuit de Ramadan (45F2)
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const r = await call('/me/kids');
    if (r.ok) { setD(r.data); setState('ok'); } else setState(r.status === 404 ? 'off' : 'error');
  }, [call]);
  useEffect(() => { if (user) load(); }, [user, load]);
  // Étape B5 : le bandeau « en attente » se met à jour après chaque validation.
  useEffect(() => { const f = () => load(); window.addEventListener('kids:pending-refresh', f); return () => window.removeEventListener('kids:pending-refresh', f); }, [load]);

  if (!ready) return null;
  if (!user) return (
    <KidPage tabs={false}><h1>{t('kdTitle')}</h1><p>{t('kdNeedLogin')}</p>
      <p><Link className="btn" href="/login?next=/kids">{t('login')}</Link> <Link className="btn ghost" href="/register?next=/kids">{t('register')}</Link></p></KidPage>
  );
  if (state === 'loading') return <KidPage tabs={false} />;
  if (state === 'off' || state === 'error') return <KidPage tabs={false}><h1>{t('kdTitle')}</h1><p>{t('kdUnavailable')}</p></KidPage>;
  if (!d.allowed) return (
    <KidPage tabs={false}><h1>{t('kdTitle')}</h1><p>{t('kdNeedSub')}</p><p><Link className="btn" href="/pricing?from=/kids">{t('pricing')}</Link></p></KidPage>
  );

  const enter = async (p) => {
    setErr('');
    const r = await call(`/me/kids/profiles/${p.id}/enter`, { method: 'POST' });
    if (!r.ok) { if (r.data?.code === 'pin_required') { setManage(true); setErr(t('kdPinFirst')); } else setErr(r.data?.error || t('errGeneric')); return; }
    enterKid(r.data.token, r.data.profile);
  };
  const del = async (p) => { if (window.confirm(t('kdDeleteConfirm').replace('{name}', p.name))) { await call(`/me/kids/profiles/${p.id}`, { method: 'DELETE' }); load(); } };
  const full = d.profiles.length >= d.max; // d.max vaut 1000 quand il n'y a pas de plafond
  // Étape B5 : ouvre la validation de l'enfant (petites actions, sinon circuit de Ramadan) et y amène la page.
  const openPending = (p) => {
    setManage(true); setEdit(null);
    if (p.actions > 0) { setAct(p.id); setRm(null); } else { setRm(p.id); setAct(null); }
    setTimeout(() => document.getElementById(`kd-p-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  const savePendingEmail = async (on) => { setD((x) => ({ ...x, pendingEmail: on })); await call('/me/kids/pending-prefs', { method: 'PUT', body: JSON.stringify({ email: on }) }); };

  return (
    <KidPage tabs={false}>
      <KidsBanner variant="full" />
      <h1>{t('kdWho')}</h1>
      {d.pending?.total > 0 && (
        <section className="kp-banner" aria-labelledby="kp-t" role="status">
          <h2 id="kp-t">{t('kpTitle').replace('{n}', d.pending.total)}</h2>
          <ul>
            {d.pending.profiles.map((p) => (
              <li key={p.id}>
                <Avatar a={p.avatar} size={32} /><span><b>{p.name}</b> · {t('kpCount').replace('{n}', p.total)}</span>
                <button type="button" className="btn" onClick={() => openPending(p)}>{t('kpGo')}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      {d.profiles.length === 0 && !manage && <p className="meta">{t('kdNoProfile')}</p>}
      <ul className="kd-profiles">
        {d.profiles.map((p) => (
          <li key={p.id}><button type="button" className="kd-profile" onClick={() => enter(p)}><Avatar a={p.avatar} size={88} /><b>{p.name}</b><span className="meta small">{bandLabel(p.band, t)}</span></button></li>
        ))}
      </ul>
      <p><button type="button" className="btn ghost" onClick={() => { setManage((v) => !v); setEdit(null); }} aria-expanded={manage}>{t('kdManage')}</button></p>
      {manage && (
        <section className="kd-manage" aria-label={t('kdManage')}>
          <PinForm t={t} call={call} hasPin={d.hasPin} onDone={load} />
          <label className="chk kp-pref"><input type="checkbox" role="switch" checked={d.pendingEmail !== false} onChange={(e) => savePendingEmail(e.target.checked)} /> {t('kpEmail')}</label>
          <div className="panel">
            <h2 className="panel-title">{t('kdProfiles')} ({d.max >= 1000 ? d.profiles.length : `${d.profiles.length}/${d.max}`})</h2>
            {!d.learning && <p className="meta small">{t('kdLimitUpgrade')}</p>}
            <ul className="kd-list">
              {d.profiles.map((p) => (
                <li key={p.id} id={`kd-p-${p.id}`}>
                  {edit === p.id ? <ProfileForm t={t} call={call} p={p} bands={d.bands} avatars={d.avatars} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} /> : (
                    <div className="kd-row"><Avatar a={p.avatar} size={40} /><span><b>{p.name}</b> · {bandLabel(p.band, t)}</span>
                      <button type="button" className="link u small" onClick={() => setCtrl(ctrl === p.id ? null : p.id)} aria-expanded={ctrl === p.id}>{t('kcOpen')}</button>
                      <button type="button" className="link u small" onClick={() => setAct(act === p.id ? null : p.id)} aria-expanded={act === p.id}>{t('kaOpen')}</button>
                      {feat('ramadan') && <button type="button" className="link u small" onClick={() => setRm(rm === p.id ? null : p.id)} aria-expanded={rm === p.id}>{t('kzOpen')}</button>}
                      <button type="button" className="link u small" onClick={() => setEdit(p.id)}>{t('kdEdit')}</button>
                      <button type="button" className="link u small" onClick={() => del(p)}>{t('delete')}</button></div>
                  )}
                  {ctrl === p.id && <KidsControls profile={p} onClose={() => setCtrl(null)} />}
                  {act === p.id && <KidActionsParent profile={p} />}
                  {rm === p.id && <KidRamadanParent profile={p} />}
                </li>
              ))}
            </ul>
            {edit === 'new' ? <ProfileForm t={t} call={call} bands={d.bands} avatars={d.avatars} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />
              : <button type="button" className="btn" disabled={full} onClick={() => setEdit('new')}>{t('kdAdd')}</button>}
            {full && <p className="meta small">{t('kdLimitReached').replace('{n}', d.max).replace(/\{s\}/g, d.max > 1 ? 's' : '')}</p>}
          </div>
        </section>
      )}
      <KidsReport hasProfiles={d.profiles.length > 0} />
    </KidPage>
  );
}
