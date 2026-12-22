'use client';
// Veille : champs communs aux réglages d'une chaîne et à l'ajout à la main d'une vidéo.
import { useState } from 'react';
import { useApp } from './Providers';
import { langName } from './Transcript';
import { BANDS } from '../lib/kids';

export const WATCH_LANGS = ['fr', 'ar', 'en', 'es', 'de', 'it', 'pt', 'nl', 'tr', 'ru', 'ur', 'id'];

const toggle = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** Valeurs d'une chaîne (réglages enregistrés, sinon valeurs prudentes : brouillon, adultes, sans attestation). */
export function fromSource(s) {
  return {
    autoAdd: !!s?.autoAdd, publication: s?.configured ? s.publication : 'draft',
    speakerFromChannel: s?.configured ? s.speakerFromChannel : true, speaker: s?.speaker || '',
    categoryId: s?.categoryId ? String(s.categoryId) : '', autoCategory: !!s?.autoCategory,
    audience: s?.audience || 'adult', kidsBands: s?.kidsBands || [], language: s?.language || 'fr',
    genQuiz: !!s?.genQuiz, genPractice: !!s?.genPractice, genPublication: s?.genPublication || 'draft',
    translateTo: s?.translateTo || [], access: s?.access || 'free', minMinutes: s?.minMinutes || 0, rightsConfirmed: !!s?.rightsConfirmed,
  };
}

/** Catégories proposées selon le public : adultes, Kids, ou les deux. */
export const catsFor = (cats, audience) => cats.filter((c) => c.isActive !== false
  && (audience === 'both' || (c.catalogueType === 'kids') === (audience === 'kids')));

export function CommonFields({ o, set, cats, auto = true }) {
  const { t, locale } = useApp();
  const audience = (a) => set({ audience: a, categoryId: catsFor(cats, a).some((c) => String(c.id) === o.categoryId) ? o.categoryId : '' });
  return (
    <>
      <div className="form-grid">
        <label>Publication
          <select value={o.publication} onChange={(e) => set({ publication: e.target.value })}>
            <option value="draft">Brouillon (je publie moi-même)</option>
            <option value="published">Publication directe</option>
          </select>
        </label>
        <label>Public
          <select value={o.audience} onChange={(e) => audience(e.target.value)}>
            <option value="adult">Adultes</option>
            <option value="kids">Enfants (Kids)</option>
            <option value="both">Adultes et enfants</option>
          </select>
        </label>
        <label>{t('category')}
          <select value={o.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">—</option>
            {catsFor(cats, o.audience).map((c) => <option key={c.id} value={c.id}>{c.catalogueType === 'kids' ? 'Kids · ' : ''}{c.fullName || c.name}</option>)}
          </select>
        </label>
        <label>{t('access')}
          <select value={o.access} onChange={(e) => set({ access: e.target.value })}>
            <option value="free">{t('free')}</option>
            <option value="premium">{t('premium')}</option>
          </select>
        </label>
        <label>Langue de la vidéo
          <select value={o.language} onChange={(e) => set({ language: e.target.value, translateTo: o.translateTo.filter((x) => x !== e.target.value) })}>
            {WATCH_LANGS.map((c) => <option key={c} value={c}>{langName(c, locale)}</option>)}
          </select>
        </label>
      </div>
      {o.audience !== 'adult' && (
        <fieldset className="langs">
          <legend>Tranches d'âge</legend>
          {BANDS.map((b) => <label key={b} className="check"><input type="checkbox" checked={o.kidsBands.includes(b)} onChange={() => set({ kidsBands: toggle(o.kidsBands, b) })} /> {b} ans</label>)}
          <p className="meta">Les vidéos Kids restent cachées aux enfants tant que vous ne les avez pas validées.</p>
        </fieldset>
      )}
      {auto && <label className="check"><input type="checkbox" checked={o.autoCategory} onChange={(e) => set({ autoCategory: e.target.checked })} /> Catégoriser automatiquement avec l'IA (appliqué à partir de 70 % de confiance)</label>}
      <label className="check rights"><input type="checkbox" checked={o.rightsConfirmed} onChange={(e) => set({ rightsConfirmed: e.target.checked })} /> {t('rightsConfirm')}</label>
      {o.rightsConfirmed ? (
        <>
        <fieldset className="langs">
          <legend>Après la transcription</legend>
          <label className="check"><input type="checkbox" checked={o.genQuiz} onChange={(e) => set({ genQuiz: e.target.checked })} /> Générer le quiz (IA)</label>
          {o.audience !== 'kids' && <label className="check"><input type="checkbox" checked={o.genPractice} onChange={(e) => set({ genPractice: e.target.checked })} /> Générer les actions « Passer à l'action » (IA)</label>}
          {(o.genQuiz || (o.genPractice && o.audience !== 'kids')) && (
            <label>Quiz et actions générés
              <select value={o.genPublication} onChange={(e) => set({ genPublication: e.target.value })}>
                <option value="draft">Je les valide avant publication</option>
                <option value="published">Publication automatique (sans relecture)</option>
              </select>
            </label>
          )}
        </fieldset>
        <fieldset className="langs">
          <legend>{t('translateTo')}</legend>
          {WATCH_LANGS.filter((c) => c !== o.language.split('-')[0]).map((c) => (
            <label key={c} className="check"><input type="checkbox" checked={o.translateTo.includes(c)} onChange={() => set({ translateTo: toggle(o.translateTo, c) })} /> {langName(c, locale)}</label>
          ))}
        </fieldset>
        </>
      ) : <p className="meta">Sans l'accord de l'auteur, la vidéo est ajoutée mais n'est ni transcrite ni traduite (donc ni quiz ni actions).</p>}
    </>
  );
}

export default function WatchSettingsForm({ source, cats, onSaved, onCancel }) {
  const { t, call } = useApp();
  const [o, setO] = useState(() => fromSource(source));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch) => setO((v) => ({ ...v, ...patch }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const body = { ...o, categoryId: o.categoryId ? Number(o.categoryId) : null, minMinutes: Number(o.minMinutes) || 0, translateTo: o.rightsConfirmed ? o.translateTo : [] };
    const r = await call(`/admin/watch/${source.id}/settings`, { method: 'PUT', body: JSON.stringify(body) });
    setBusy(false);
    if (r.ok) onSaved(body); else setErr(r.data?.error || t('errGeneric'));
  };
  return (
    <form className="form watch-add watch-settings" onSubmit={submit}>
      <label className="check"><input type="checkbox" checked={o.autoAdd} onChange={(e) => set({ autoAdd: e.target.checked })} /> <b>Ajouter automatiquement les nouvelles vidéos</b></label>
      <p className="meta">Concerne les vidéos repérées à partir de maintenant. Celles déjà en attente partent avec « Tout ajouter ».</p>
      <label className="check"><input type="checkbox" checked={o.speakerFromChannel} onChange={(e) => set({ speakerFromChannel: e.target.checked })} /> Intervenant = nom de la source ({source.label || 'nom connu après la première lecture'})</label>
      <div className="form-grid">
        {!o.speakerFromChannel && <label>{t('speaker')} (vide = aucun)<input value={o.speaker} maxLength={200} onChange={(e) => set({ speaker: e.target.value })} /></label>}
        <label>Durée minimale en minutes (0 = toutes)<input type="number" min="0" max="600" value={o.minMinutes} onChange={(e) => set({ minMinutes: e.target.value })} /></label>
      </div>
      <CommonFields o={o} set={set} cats={cats} />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="studio-tools">
        <button className="btn" disabled={busy}>Enregistrer les réglages</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  );
}
