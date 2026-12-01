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
import KidPage from './KidPage';
import { KidIcon } from './KidTabs';
import { bgSrc } from '../lib/garden';

const TINTS = ['#FFD27A', '#A9D7FF', '#B9E6C4', '#F6C6DC', '#D9C8F5'];
const initial = (p) => (p.name || '?').slice(0, 1).toUpperCase();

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
  const [parents, setParents] = useState(null); // null = pas encore choisi ; false = « Qui joue ? » ; true = espace parents
  const [sel, setSel] = useState(null); // enfant dont les réglages sont ouverts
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
    setParents(true); setEdit(null); setSel(p.id);
    if (p.actions > 0) { setAct(p.id); setRm(null); } else { setRm(p.id); setAct(null); }
    setTimeout(() => document.getElementById(`kd-p-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  const savePendingEmail = async (on) => { setD((x) => ({ ...x, pendingEmail: on })); await call('/me/kids/pending-prefs', { method: 'PUT', body: JSON.stringify({ email: on }) }); };

  // Premier affichage : « Qui joue ? » s'il y a déjà un enfant, sinon directement l'espace parents (pour en créer un).
  const showParents = parents === null ? d.profiles.length === 0 : parents;
  const picked = d.profiles.find((p) => p.id === sel) || null;
  const toggle = (setter, cur, id) => { setter(cur === id ? null : id); };

  if (!showParents) return (
    <KidPage tabs={false} prayer={false}>
      <div className="kq-who">
        <img className="kq-bg" src={bgSrc('enfantin', false)} alt="" />
        <span className="kq-veil" aria-hidden="true" />
        <header className="kq-whohead">
          <b className="kq-brand">MEJLISS KIDS</b>
          <button type="button" className="kq-pbtn" onClick={() => setParents(true)}><KidIcon name="shield" size={20} /> {t('kqParents')}</button>
        </header>
        <h1>{t('kqWho')}</h1>
        {err && <p className="error" role="alert">{err}</p>}
        <ul className="kq-circles">
          {d.profiles.map((p, i) => (
            <li key={p.id}><button type="button" className="kq-circle" onClick={() => enter(p)}><span className="kq-c" style={{ background: TINTS[i % TINTS.length] }}>{initial(p)}</span><b>{p.name}</b><small>{bandLabel(p.band, t)}</small></button></li>
          ))}
          {!full && <li><button type="button" className="kq-circle" onClick={() => { setParents(true); setEdit('new'); }}><span className="kq-c kq-plus" aria-hidden="true">+</span><b>{t('kqAddShort')}</b></button></li>}
        </ul>
      </div>
    </KidPage>
  );

  return (
    <KidPage tabs={false} prayer={false}>
      <div className="kq-parents">
        <header className="kq-phead">
          <b className="kq-brand">MEJLISS KIDS</b>
          <h1>{t('kqParents')}</h1>
          <span className="kq-pact">
            {d.profiles.length > 0 && <button type="button" className="kq-ghost" onClick={() => setParents(false)}><KidIcon name="back" size={18} /> {t('kqBackWho')}</button>}
            <Link href="/" className="kq-ghost">{t('kqBackSite')}</Link>
          </span>
        </header>
        <div className="kq-pbody">
          <div className="kq-main">
            <h2 className="kq-h">{t('kqKids')}</h2>
            {err && <p className="error" role="alert">{err}</p>}
            {d.profiles.length === 0 && <p className="meta">{t('kdNoProfile')}</p>}
            <ul className="kq-kids">
              {d.profiles.map((p, i) => (
                <li key={p.id} id={`kd-p-${p.id}`} className="kq-kid">
                  <span className="kq-c kq-cs" style={{ background: TINTS[i % TINTS.length] }}>{initial(p)}</span>
                  <b>{p.name}</b><small>{bandLabel(p.band, t)}</small>
                  {(d.pending?.profiles || []).find((x) => x.id === p.id)?.total > 0 ? <span className="kq-badge">{t('kpCount').replace('{n}', d.pending.profiles.find((x) => x.id === p.id).total)}</span> : null}
                  <span className="kq-kidbtns">
                    <button type="button" className="btn" onClick={() => enter(p)}>{t('kqEnter')}</button>
                    <button type="button" className="btn ghost" aria-expanded={sel === p.id} onClick={() => { setSel(sel === p.id ? null : p.id); setCtrl(null); setAct(null); setRm(null); setEdit(null); setTimeout(() => document.getElementById('kq-set-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); }}>{t('kqSettings')}</button>
                  </span>
                </li>
              ))}
              {!full && edit !== 'new' && <li className="kq-kid kq-addcard"><button type="button" className="kq-addbtn" onClick={() => setEdit('new')}><span className="kq-c kq-plus" aria-hidden="true">+</span><b>{t('kdAdd')}</b></button></li>}
            </ul>
            {full && <p className="meta small">{t('kdLimitReached').replace('{n}', d.max).replace(/\{s\}/g, d.max > 1 ? 's' : '')}</p>}
            {!d.learning && <p className="meta small">{t('kdLimitUpgrade')}</p>}
            {edit === 'new' && <ProfileForm t={t} call={call} bands={d.bands} avatars={d.avatars} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />}
            {picked && (
              <section className="kq-set" aria-labelledby="kq-set-h">
                <h2 id="kq-set-h">{t('kqSettingsOf').replace('{name}', picked.name)}</h2>
                <p className="kq-tabs">
                  <button type="button" className={ctrl === picked.id ? 'on' : ''} aria-expanded={ctrl === picked.id} onClick={() => toggle(setCtrl, ctrl, picked.id)}>{t('kcOpen')}</button>
                  <button type="button" className={act === picked.id ? 'on' : ''} aria-expanded={act === picked.id} onClick={() => toggle(setAct, act, picked.id)}>{t('kaOpen')}</button>
                  {feat('ramadan') && <button type="button" className={rm === picked.id ? 'on' : ''} aria-expanded={rm === picked.id} onClick={() => toggle(setRm, rm, picked.id)}>{t('kzOpen')}</button>}
                  <button type="button" className={edit === picked.id ? 'on' : ''} onClick={() => setEdit(edit === picked.id ? null : picked.id)}>{t('kdEdit')}</button>
                  <button type="button" onClick={() => { del(picked); setSel(null); }}>{t('delete')}</button>
                </p>
                {edit === picked.id && <ProfileForm t={t} call={call} p={picked} bands={d.bands} avatars={d.avatars} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />}
                {ctrl === picked.id && <KidsControls profile={picked} onClose={() => setCtrl(null)} />}
                {act === picked.id && <KidActionsParent profile={picked} />}
                {rm === picked.id && <KidRamadanParent profile={picked} />}
              </section>
            )}
            <KidsReport hasProfiles={d.profiles.length > 0} />
          </div>
          <aside className="kq-side">
            {d.pending?.total > 0 && (
              <section className="kp-banner kq-todo" aria-labelledby="kp-t" role="status">
                <h2 id="kp-t"><KidIcon name="check" size={22} /> {t('kpTitle').replace('{n}', d.pending.total)}</h2>
                <ul>
                  {d.pending.profiles.map((p) => (
                    <li key={p.id}><span><b>{p.name}</b> · {t('kpCount').replace('{n}', p.total)}</span><button type="button" className="btn" onClick={() => openPending(p)}>{t('kpGo')}</button></li>
                  ))}
                </ul>
              </section>
            )}
            <PinForm t={t} call={call} hasPin={d.hasPin} onDone={load} />
            <label className="chk kp-pref"><input type="checkbox" role="switch" checked={d.pendingEmail !== false} onChange={(e) => savePendingEmail(e.target.checked)} /> {t('kpEmail')}</label>
          </aside>
        </div>
      </div>
    </KidPage>
  );
}
