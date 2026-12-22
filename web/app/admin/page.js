'use client';
// Back-office : tableau de bord, gestion des utilisateurs, paramètres (clés d'API, Stripe, moteurs IA…).
// Tout passe par l'API (/admin/*) ; les clés secrètes ne sont jamais renvoyées par le serveur (seulement ••••xxxx).
import { SectionHeader, SettingsHub, themesFor, themeOf, sectionLabel, searchFields, SECTION_META } from '../../components/SettingsHub';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '../../components/Providers';
import ExtPacksPanel from '../../components/ExtPacksPanel'; // lot X1 : extensions (.zip), rangées dans Fonctions depuis le 25/11
import SalesAdmin from '../../components/SalesAdmin'; // étape C-2 : ventes à l'unité
import KidsAdmin from '../../components/KidsAdmin'; // Kids & familles : vue d'ensemble agrégée de l'espace enfant
import FinanceAdmin from '../../components/FinanceAdmin'; // revenus et abonnements : vue d'ensemble de l'argent encaissé
import { ICONS, Icon } from '../../components/ManageShell';
import { Page as BmPage, Metrics as BmMetrics, Panel as BmPanel, Cols as BmCols, Table as BmTable, Userpic as BmUserpic, Badge as BmBadge, Btn as BmBtn, Meta as BmMeta, SelectList as BmSelectList, Switch as BmSwitch, Hint as BmHint, Overline as BmOverline, Tabs as BmTabs, I as BmI, c as bmc } from '../../components/backoffice/Kit'; // thème Premium (maquette exacte)
import { MODULE_ADMIN_TABS } from '../../lib/modules'; // étape M3b : écrans d'administration fournis par les modules

// Audit 11/2026 (P2) : chaque écran d'administration est chargé à la demande, à l'ouverture de son onglet
// (avant : tous les écrans étaient téléchargés dès l'arrivée sur /admin).
const WatchAdmin = lazy(() => import('../../components/WatchAdmin'));
const AiAutoAdmin = lazy(() => import('../../components/AiAutoAdmin'));
const AdsAdmin = lazy(() => import('../../components/AdsAdmin'));
const ExperimentsAdmin = lazy(() => import('../../components/ExperimentsAdmin'));
const MenusAdmin = lazy(() => import('../../components/MenusAdmin'));
const HealthAdmin = lazy(() => import('../../components/HealthAdmin'));
const ErrorsAdmin = lazy(() => import('../../components/ErrorsAdmin'));
const AskAdmin = lazy(() => import('../../components/AskAdmin'));
const ReferralAdmin = lazy(() => import('../../components/ReferralAdmin'));
const PricingRegionsAdmin = lazy(() => import('../../components/PricingRegionsAdmin'));
const SeasonsAdmin = lazy(() => import('../../components/SeasonsAdmin'));
const FridayAdmin = lazy(() => import('../../components/FridayAdmin'));
const AthkarAdmin = lazy(() => import('../../components/AthkarAdmin'));
const RamadanAdmin = lazy(() => import('../../components/RamadanAdmin'));
const QuranAdmin = lazy(() => import('../../components/QuranAdmin'));
const LifecycleAdmin = lazy(() => import('../../components/LifecycleAdmin'));
const AppearanceAdmin = lazy(() => import('../../components/AppearanceAdmin'));
const ModulesAdmin = lazy(() => import('../../components/ModulesAdmin'));
const TextsAdmin = lazy(() => import('../../components/TextsAdmin'));
const PagesAdmin = lazy(() => import('../../components/PagesAdmin'));
const UsersViewPm = lazy(() => import('../../components/backoffice/UsersView')); // thème Premium : Utilisateurs de la maquette
const AdminDashboardPm = lazy(() => import('../../components/backoffice/AdminDashboard')); // thème Premium : Vue d'ensemble de la maquette
const CategoriesAdmin = lazy(() => import('../../components/CategoriesAdmin')); // nouveau catalogue, phase 2

const ROLE_LABEL = { user: 'Utilisateur', organizer: 'Organisateur', moderator: 'Modérateur', admin: 'Administrateur' };
const SUB_LABEL = { trialing: 'Essai', active: 'Abonné', past_due: 'Paiement en retard', canceled: 'Résilié', incomplete: 'Incomplet', unpaid: 'Impayé' };
const fmt = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
const LANG_NAMES = { fr: 'Français', en: 'Anglais', ar: 'Arabe', es: 'Espagnol', de: 'Allemand', it: 'Italien', pt: 'Portugais', tr: 'Turc', ur: 'Ourdou', id: 'Indonésien', ru: 'Russe', nl: 'Néerlandais', zh: 'Chinois', ja: 'Japonais', ko: 'Coréen', hi: 'Hindi', fa: 'Persan', bn: 'Bengali', ms: 'Malais', sw: 'Swahili' };

/* ---------------------------------------------------------------- Tableau de bord */
const money = (c, cur) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: (cur || 'eur').toUpperCase() }).format(c / 100);
const HEALTH_ICON = { ok: '●', warn: '▲', error: '✕', off: '○' };

// Pastille d'icône de la maquette (thème Premium seulement) ; `tone` : blue | green | amber | red.
function KpiIcon({ icon, tone }) {
  const { skin } = useApp();
  if (skin !== 'premium' || !icon) return null;
  return <span className={`bo-kpi-ico ${tone || 'green'}`} aria-hidden="true"><Icon d={ICONS[icon]} /></span>;
}
function Kpi({ value, label, hint, href, icon, tone }) {
  const body = (<><KpiIcon icon={icon} tone={tone} /><strong>{value}</strong><span>{label}</span>{hint && <small className="meta">{hint}</small>}</>);
  return href ? <Link className="admin-card kpi" href={href}>{body}</Link> : <div className="admin-card kpi">{body}</div>;
}
// Initiales dans un rond (thème Premium).
function Avatar({ name }) {
  const { skin } = useApp();
  if (skin !== 'premium') return null;
  const ini = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
  return <span className="bo-av" aria-hidden="true">{ini}</span>;
}

// « Actions rapides » de la maquette : seulement des écrans qui existent (thème Premium).
function QuickActions() {
  const { skin, feat } = useApp();
  if (skin !== 'premium') return null;
  const items = [
    ['/studio/new', 'Ajouter une vidéo', 'film'],
    ['/admin?tab=users', 'Gérer les utilisateurs', 'users'],
    ...(feat('watch') ? [['/admin?tab=watch', 'Voir la Veille', 'eye']] : []),
    ['/admin?tab=settings', 'Paramètres du site', 'gear'],
  ];
  return (
    <div className="bo-panel bo-quick">
      <h3 className="dash-h">Actions rapides</h3>
      <div className="bo-quick-grid">
        {items.map(([href, label, ic]) => <Link key={href} href={href}><span className="bo-kpi-ico blue"><Icon d={ICONS[ic]} /></span><b>{label}</b></Link>)}
      </div>
    </div>
  );
}

function Dashboard() {
  const { call } = useApp();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => call('/admin/dashboard').then((r) => (r.ok ? (setD(r.data), setErr(false)) : setErr(true))), [call]);
  useEffect(() => {
    load();
    const id = setInterval(load, 30000); // rafraîchi toutes les 30 s tant que l'onglet est ouvert
    return () => clearInterval(id);
  }, [load]);
  const reindex = async () => {
    if (!window.confirm("Vider l'index de recherche et le reconstruire ? (quelques minutes, la recherche simple prend le relais pendant ce temps)")) return;
    setBusy(true);
    await call('/admin/search/reindex', { method: 'POST' });
    setBusy(false);
    setTimeout(load, 4000);
  };
  if (err && !d) return <p className="error">Impossible de charger le tableau de bord.</p>;
  if (!d) return <p className="meta">Chargement…</p>;
  const { users, talks, subscribers: sb, todo, health, signups, failedTalks } = d;
  const searchOn = health.find((h) => h.key === 'search')?.state !== 'off';
  return (
    <section className="dash">
      <h3 className="dash-h">Abonnés</h3>
      <div className="admin-cards">
        <Kpi icon="check" tone="green" value={sb.paying} label="abonnés payants" hint={sb.pastDue ? `dont ${sb.pastDue} en retard de paiement` : null} href="/admin?tab=users" />
        <Kpi icon="pulse" tone="blue" value={sb.trialing} label="en période d'essai" />
        <Kpi icon="tag" tone="green" value={sb.mrr ? money(sb.mrr.amount, sb.mrr.currency) : '—'} label="revenu mensuel estimé" hint={sb.mrr ? 'abonnements payants, annuels ramenés au mois (hors essais)' : 'Stripe non configuré'} />
        <Kpi icon="bell" tone="amber" value={sb.cancelling} label="résiliations programmées" hint="actifs qui s'arrêtent à la fin de la période" />
        <Kpi icon="users" tone="green" value={users.total} label="comptes" hint={`+${users.week} cette semaine · +${users.month} ce mois`} href="/admin?tab=users" />
        <Kpi icon="heart" tone="blue" value={users.complimentary} label="accès offerts en cours" hint={users.suspended ? `${users.suspended} compte(s) suspendu(s)` : null} />
      </div>

      <h3 className="dash-h">Vidéos</h3>
      <div className="admin-cards">
        <Kpi icon="film" tone="green" value={talks.live} label="en ligne" href="/studio?filter=live" />
        <Kpi icon="layers" tone="blue" value={talks.processing} label="en traitement" href="/studio?filter=run" />
        <Kpi icon="shield" tone="red" value={talks.failed} label="en échec" href="/studio?filter=err" />
        <Kpi icon="doc" tone="amber" value={talks.draft + talks.scheduled} label="brouillons / planifiées" hint={talks.scheduled ? `dont ${talks.scheduled} planifiée(s)` : null} href="/studio?filter=draft" />
      </div>

      <div className="dash-cols">
        <div className="bo-panel">
          <h3 className="dash-h">À traiter</h3>
          {todo.length === 0 ? <p className="dash-ok">✓ Rien à signaler, tout fonctionne.</p> : (
            <ul className="dash-todo">
              {todo.map((t) => (
                <li key={t.key} className={`sev-${t.severity}`}>
                  <Link href={t.link}><b>{t.count}</b> {t.label}</Link>
                </li>
              ))}
            </ul>
          )}
          {failedTalks.length > 0 && (
            <ul className="dash-list">
              {failedTalks.map((t) => (
                <li key={t.id}><Link href={`/studio/${t.id}`}>{t.title}</Link><small className="meta">{t.videoStatus === 'failed' ? 'conversion en échec' : 'transcription en échec'} · {fmt(t.createdAt)}</small></li>
              ))}
            </ul>
          )}
        </div>
        <div className="bo-panel">
          <h3 className="dash-h">État des services</h3>
          <ul className="dash-health">
            {health.map((h) => (
              <li key={h.key} className={`hs-${h.state}`}>
                <span className="hs-dot" aria-hidden="true">{HEALTH_ICON[h.state]}</span>
                <span className="hs-name">{h.label}</span>
                <small className="meta">{h.message}</small>
              </li>
            ))}
          </ul>
          {searchOn && <button className="btn ghost" disabled={busy} onClick={reindex}>Réindexer la recherche</button>}
        </div>
      </div>

      <QuickActions />
      <h3 className="dash-h">Dernières inscriptions</h3>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Dernières inscriptions">
        <table className="admin-table">
          <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Abonnement</th><th>Inscrit le</th></tr></thead>
          <tbody>
            {signups.map((u) => (
              <tr key={u.id}>
                <td><span className="bo-who"><Avatar name={u.name} />{u.name}{u.disabledAt && <em className="adm-src"> (suspendu)</em>}</span></td>
                <td>{u.email}</td>
                <td>{ROLE_LABEL[u.role] || u.role}</td>
                <td>{u.subscription ? SUB_LABEL[u.subscription] || u.subscription : '—'}</td>
                <td>{fmt(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta">Le tableau se met à jour tout seul toutes les 30 secondes. Les clés et moteurs se règlent dans l'onglet Paramètres, sans redéploiement.</p>
    </section>
  );
}

/* ---------------------------------------------------------------- Paramètres */
function Field({ f, value, onChange, onClear, langs, dirty, onTest, testing }) {
  const fid = `fld-${f.key}`;
  const label = <label className="adm-label" htmlFor={fid}>{f.label}{f.source === 'env' && <em className="adm-src"> (variable d'environnement)</em>}{f.source === 'db' && <em className="adm-src"> (enregistré)</em>}</label>;
  let input;
  if (f.type === 'secret') {
    input = (
      <div className="adm-row">
        <input id={fid} type="password" autoComplete="new-password" value={value ?? ''} placeholder={f.isSet ? `défini ${f.hint} — saisir pour remplacer` : 'non renseigné'} onChange={(e) => onChange(e.target.value)} />
        {f.isSet && value !== null && <button type="button" className="link" onClick={onClear}>Effacer</button>}
      </div>
    );
  } else if (f.type === 'select') {
    input = <select id={fid} value={value ?? f.value} onChange={(e) => onChange(e.target.value)}>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
  } else if (f.type === 'bool') {
    input = <select id={fid} value={value ?? f.value} onChange={(e) => onChange(e.target.value)}><option value="true">Oui</option><option value="false">Non</option></select>;
  } else if (f.type === 'number') {
    input = <input id={fid} type="number" min={f.min ?? undefined} max={f.max ?? undefined} value={value ?? f.value} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.type === 'langs') {
    const cur = new Set((value ?? f.value).split(',').filter(Boolean));
    input = (
      <div className="langs adm-langs" role="group" aria-label={f.label}>
        {langs.map((l) => (
          <label key={l} className="check"><input type="checkbox" checked={cur.has(l)} onChange={(e) => { e.target.checked ? cur.add(l) : cur.delete(l); onChange([...cur].join(',')); }} /> {LANG_NAMES[l] || l} <small>({l})</small></label>
        ))}
      </div>
    );
  } else {
    input = <input id={fid} type={f.type === 'url' ? 'url' : 'text'} value={value ?? f.value} onChange={(e) => onChange(e.target.value)} placeholder={f.default || ''} />;
  }
  return (
    <div className="adm-field">
      {label}
      {input}
      {f.help && <p className="meta adm-help">{f.help}</p>}
      {f.test && (
        <div className="adm-row">
          <button type="button" className="btn ghost" disabled={testing || dirty} onClick={() => onTest(f.test)}>{testing ? 'Test…' : 'Tester la connexion'}</button>
          {dirty && <small className="meta">Enregistre d'abord pour tester.</small>}
        </div>
      )}
    </div>
  );
}

const SECTION_HELP = {
  cards: "Comportement et informations des vignettes (style plateforme de streaming) : agrandissement au survol, aperçu vidéo, et chaque information affichée ou non. Les changements s'appliquent à tout le site dès l'enregistrement.",
  home: "Bannière du haut de page et rangées de l'accueil. Les vidéos à afficher en bannière se choisissent dans leur fiche du Studio (« Mise en avant »).",
  general: "Nom du site, adresse publique et durée de l'aperçu gratuit des vidéos premium.",
  payment: 'Abonnements via Stripe : clé, webhook, prix et essai gratuit.',
  email: 'Envoi des e-mails (bienvenue, mot de passe oublié, rappels d\'essai…).',
  translation: 'Sous-titres traduits : choisis le moteur par défaut et, langue par langue, celui qui convient le mieux.',
  insights: 'Résumé et chapitres de chaque vidéo.',
  transcription: 'Transcription automatique des vidéos envoyées (Whisper, sur ton serveur).',
  external: 'Vidéos YouTube / Vimeo / Dailymotion : comment récupérer le texte, imports en masse.',
  search: 'Recherche rapide avec tolérance aux fautes (Meilisearch).',
};
const ENGINES = [['claude', 'Claude'], ['azure', 'Azure'], ['deepseek', 'DeepSeek']];
const ENGINE_KEY = { claude: 'anthropic_key', azure: 'azure_key', deepseek: 'deepseek_key' };
const ENGINE_NOTE = { claude: 'meilleure qualité', azure: 'gratuit jusqu\'à 2 M caractères/mois', deepseek: 'très économique' };
const LANG_KEYS = { claude: 'translate_claude_langs', azure: 'translate_azure_langs', deepseek: 'translate_deepseek_langs' };

// État de chaque section : ok (prête), warn (à compléter), off (non utilisée / non configurée).
function sectionStatus(id, val, set) {
  const has = (k) => set(k);
  switch (id) {
    case 'payment': {
      const n = ['stripe_secret_key', 'stripe_webhook_secret', 'stripe_price_monthly', 'stripe_price_yearly'].filter(has).length;
      return n === 4 ? ['ok', 'Prêt'] : n === 0 ? ['off', 'Non configuré'] : ['warn', `${n}/4 champs`];
    }
    case 'email': return has('smtp_host') && has('mail_from') ? ['ok', 'Prêt'] : has('smtp_host') ? ['warn', 'Expéditeur manquant'] : ['off', 'Aucun e-mail envoyé'];
    case 'translation': {
      const def = val('translate_provider');
      const used = new Set([def]);
      ENGINES.forEach(([e]) => { if (val(LANG_KEYS[e])) used.add(e); });
      const missing = [...used].filter((e) => !has(ENGINE_KEY[e]));
      return missing.length ? ['warn', `Clé manquante : ${missing.map((e) => ENGINES.find(([k]) => k === e)[1]).join(', ')}`] : ['ok', 'Prêt'];
    }
    case 'insights':
      if (val('insights_enabled') === 'false') return ['off', 'Désactivés'];
      return has('anthropic_key') || has('deepseek_key') ? ['ok', 'Prêt'] : ['warn', 'Aucune clé IA'];
    case 'search': return has('meili_url') && has('meili_key') ? ['ok', 'Meilisearch actif'] : ['off', 'Recherche simple'];
    default: return ['ok', ''];
  }
}

// Tableau « quel moteur pour quelle langue » : écrit les trois listes de langues (une langue = un seul moteur).
function EngineTable({ data, val, set, setVal }) {
  const def = val('translate_provider');
  const listOf = (e) => new Set((val(LANG_KEYS[e]) || '').split(',').filter(Boolean));
  const engineOf = (l) => ENGINES.find(([e]) => listOf(e).has(l))?.[0] || '';
  const change = (lang, engine) => {
    ENGINES.forEach(([e]) => {
      const cur = listOf(e); const had = cur.has(lang);
      if (e === engine) cur.add(lang); else cur.delete(lang);
      if (had !== cur.has(lang)) setVal(LANG_KEYS[e], [...cur].join(','));
    });
  };
  const name = (e) => ENGINES.find(([k]) => k === e)[1];
  return (
    <div className="engine-table">
      <h4 className="adm-sub">Quel moteur pour quelle langue ?</h4>
      <p className="meta">« Par défaut » utilise le moteur par défaut ({name(def)}). Choisis un autre moteur pour une langue qu'il traduit mieux ou moins cher.
        {' '}{ENGINES.map(([e, l]) => `${l} : ${ENGINE_NOTE[e]}`).join(' · ')}.</p>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Langue</th><th>Moteur</th><th>État</th></tr></thead>
          <tbody>
            {data.langs.map((l) => {
              const forced = engineOf(l); const eff = forced || def; const ok = set(ENGINE_KEY[eff]);
              return (
                <tr key={l}>
                  <td>{LANG_NAMES[l] || l} <small className="meta">({l})</small></td>
                  <td>
                    <select value={forced} aria-label={`Moteur pour ${LANG_NAMES[l] || l}`} onChange={(e) => change(l, e.target.value)}>
                      <option value="">Par défaut ({name(def)})</option>
                      {ENGINES.map(([e, lab]) => <option key={e} value={e}>{lab}</option>)}
                    </select>
                  </td>
                  <td className={ok ? 'adm-ok' : 'error'}>{ok ? `${name(eff)} prêt` : `Clé ${name(eff)} manquante`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}


// Image de la bannière personnalisée : réduite à 1920×820 dans le navigateur puis envoyée (JPEG).
function resizeBanner(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const W = 1920; const H = 820;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const k = Math.max(W / img.width, H / img.height);
      const w = img.width * k; const h = img.height * k;
      c.getContext('2d').drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad')); };
    img.src = url;
  });
}

function HeroImage() {
  const { call } = useApp();
  const [url, setUrl] = useState(undefined);
  const [msg, setMsg] = useState(null);
  const input = useRef(null);
  useEffect(() => { call('/admin/home/hero-image').then((r) => setUrl(r.ok ? r.data.imageUrl : null)); }, [call]);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setMsg({ ok: false, text: 'Image JPEG, PNG ou WebP attendue' }); return; }
    setMsg(null);
    try {
      const image = await resizeBanner(file);
      const r = await call('/admin/home/hero-image', { method: 'POST', body: JSON.stringify({ image }) });
      if (r.ok) { setUrl(r.data.imageUrl); setMsg({ ok: true, text: 'Image enregistrée' }); } else setMsg({ ok: false, text: r.data.error || 'Erreur' });
    } catch { setMsg({ ok: false, text: 'Image illisible' }); }
  };
  const remove = async () => {
    const r = await call('/admin/home/hero-image', { method: 'DELETE' });
    if (r.ok) { setUrl(null); setMsg({ ok: true, text: 'Image retirée' }); }
  };
  return (
    <div className="hero-image">
      <h4 className="adm-sub">Image de la bannière personnalisée</h4>
      <p className="meta">Utilisée quand « Bannière du haut de page » est sur <b>custom</b>. Format large conseillé (par exemple 1920 × 820) ; elle est recadrée au centre et réduite automatiquement. Elle s'enregistre tout de suite, sans le bouton « Enregistrer ».</p>
      <div className="hero-image-prev" style={url ? { backgroundImage: `url(${url})` } : undefined}>{url === null && <span className="meta">Aucune image</span>}</div>
      <div className="adm-row">
        <button type="button" className="btn ghost" onClick={() => input.current?.click()}>{url ? "Remplacer l'image" : 'Choisir une image'}</button>
        {url && <button type="button" className="link" onClick={remove}>Retirer</button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
      </div>
      {msg && <p className={msg.ok ? 'adm-ok' : 'error'} role="status">{msg.text}</p>}
    </div>
  );
}

// Le choix du thème du site (Classique, Nuit, Bleu, Premium) est passé dans Admin → Apparence le 24/11/2026.
function SkinMoved() {
  return <p className="meta set-help"><b>Thème du site :</b> son choix se fait maintenant dans <a href="/admin?tab=appearance">Admin → Apparence</a>, avec ses couleurs et ses polices.</p>;
}

function Settings() {
  const { call, skin } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState({});
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tests, setTests] = useState({});
  const [query, setQuery] = useState('');

  useEffect(() => { call('/admin/settings').then((r) => r.ok && setData(r.data)); }, [call]);
  const dirty = Object.keys(draft).length > 0;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  if (!data) return <p className="meta">Chargement…</p>;

  // Sans section dans l'adresse : accueil des paramètres (cartes par thèmes).
  const section = data.groups.some((g) => g.id === sp.get('section')) ? sp.get('section') : null;
  const goto = (id) => {
    if (dirty && !window.confirm('Des modifications ne sont pas enregistrées. Changer de section quand même ? (elles sont conservées tant que tu restes sur cette page)')) return;
    router.replace(id ? `/admin?tab=settings&section=${id}` : '/admin?tab=settings', { scroll: false });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };
  const byKey = Object.fromEntries(data.fields.map((f) => [f.key, f]));
  // Valeur courante (brouillon sinon valeur enregistrée) ; « set » = une valeur existe (ou une clé est déjà enregistrée).
  const val = (k) => (k in draft ? (draft[k] === null ? '' : draft[k]) : byKey[k].type === 'secret' || byKey[k].type === 'secret_text' ? '' : byKey[k].value);
  const set = (k) => {
    const f = byKey[k];
    if (f.type === 'secret' || f.type === 'secret_text') return k in draft ? Boolean(draft[k]) : f.isSet;
    return Boolean(val(k));
  };
  const setVal = (k, v) => { setMsg(null); setDraft((d) => ({ ...d, [k]: v })); };
  const secretVal = (k) => (k in draft ? (draft[k] === null ? '' : draft[k]) : '');

  const save = async (confirmStripeReset = false) => {
    setBusy(true); setMsg(null);
    const r = await call('/admin/settings', { method: 'PUT', body: JSON.stringify({ values: draft, ...(confirmStripeReset ? { confirmStripeReset: true } : {}) }) });
    setBusy(false);
    if (r.ok) { setData(r.data); setDraft({}); setMsg({ ok: true, text: 'Enregistré. Les services prennent les nouveaux réglages en moins de 10 secondes, sans redéploiement.' }); return; }
    if (r.status === 409 && r.data.code === 'stripe_reset') {
      if (window.confirm(r.data.error)) save(true);
      return;
    }
    setMsg({ ok: false, text: r.data.error || 'Échec de l\'enregistrement' });
  };
  const test = async (target) => {
    setTests((t) => ({ ...t, [target]: { loading: true } }));
    const r = await call('/admin/settings/test', { method: 'POST', body: JSON.stringify({ target }) });
    setTests((t) => ({ ...t, [target]: r.ok ? r.data : { ok: false, message: r.data.error || 'Erreur' } }));
  };

  const changedIn = (id) => data.fields.some((f) => f.group === id && f.key in draft);
  const dirtyCount = Object.keys(draft).length;
  const encryptionWarning = !data.encryption && <p className="error">SETTINGS_KEY n'est pas définie sur l'API : les clés ne peuvent pas être enregistrées. Ajoute cette variable (voir README) puis redéploie l'API.</p>;

  // Thème Premium : composition de la maquette (onglets par thème, liste des sections, détail et réglages de la section choisie).
  if (skin === 'premium') {
    const themes = themesFor(data.groups);
    const cur = section || themes[0]?.items[0]?.id;
    const curTheme = themes.find((t) => t.items.some((g) => g.id === cur)) || themes[0];
    const fieldsPm = data.fields.filter((f) => f.group === cur && !f.hidden && !(cur === 'translation' && Object.values(LANG_KEYS).includes(f.key)));
    const [stPm, stLabelPm] = sectionStatus(cur, val, set);
    const tonePm = { ok: 'green', warn: 'amber', error: 'red', off: 'blue' };
    const found = searchFields(data.fields, data.groups, query);
    const issues = data.groups.filter((g) => ['warn', 'error'].includes(sectionStatus(g.id, val, set)[0])).length;
    const curGroup = data.groups.find((g) => g.id === cur);
    return (
      <BmPage title="Paramètres généraux" sub="Configuration du site, des services, des e-mails et de la sécurité. Une valeur laissée vide revient à la variable d'environnement, puis à la valeur par défaut. Les clés ne sont jamais réaffichées en entier."
        actions={<BmBtn disabled={!dirty || busy} onClick={() => save()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</BmBtn>}>
        {encryptionWarning}
        {cur === 'general' && <SkinMoved />}
        <BmTabs names={themes.map((t) => [t.id, t.label])} value={curTheme?.id} onChange={(id) => goto(themes.find((t) => t.id === id)?.items[0]?.id)} />
        <BmMetrics cols="three" items={[
          { icon: 'settings', label: 'Sections de réglages', value: data.groups.length },
          { icon: 'alert', tone: issues ? 'amber' : 'green', label: 'À vérifier', value: issues },
          { icon: 'edit', tone: dirty ? 'amber' : 'green', label: 'Modifications non enregistrées', value: dirtyCount },
        ]} />
        <BmCols kind="two-main">
          <BmPanel title={curTheme?.label || 'Sections'} extra={`${curTheme?.items.length || 0}`}>
            <div className="bm-inline-tools"><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un réglage…" aria-label="Rechercher un réglage" /></div>
            {found.length > 0 && <div className="bm-config-list">{found.map((r) => <button key={r.key} type="button" onClick={() => { setQuery(''); goto(r.group); }}><span><b>{r.label}</b><small>{r.groupLabel}</small></span></button>)}</div>}
            <BmSelectList value={cur} onSelect={(id) => goto(id)}
              items={(curTheme?.items || []).map((g) => { const [st, lab] = sectionStatus(g.id, val, set); return { id: g.id, title: sectionLabel(g), sub: lab || (SECTION_META[g.id]?.[1] || ''), tail: <BmBadge tone={tonePm[st] || 'blue'}>{st === 'ok' ? 'OK' : st === 'warn' ? 'À vérifier' : st === 'error' ? 'Erreur' : 'Inactif'}</BmBadge> }; })} />
          </BmPanel>
          <BmPanel title={curGroup ? sectionLabel(curGroup) : 'Réglages'} extra={dirty ? `${dirtyCount} modification${dirtyCount > 1 ? 's' : ''}` : ''}>
            <div className="bm-form" style={{ padding: '0 18px 18px' }}>
              <p className="meta set-help">{SECTION_HELP[cur]}</p>
              {stLabelPm && stPm !== 'ok' && <p className={`set-state hs-${stPm}`} role="status"><span aria-hidden="true">{HEALTH_ICON[stPm]}</span> {stLabelPm}</p>}
              {cur === 'home' && <HeroImage />}
              {cur === 'translation' && <EngineTable data={data} val={val} set={set} setVal={setVal} />}
              <div className="set-fields">
                {fieldsPm.map((f) => (
                  <div key={f.key} className={f.type === 'langs' ? 'set-wide' : undefined}>
                    <Field f={f} langs={data.langs} dirty={dirty}
                      value={f.type === 'secret' ? secretVal(f.key) : draft[f.key]}
                      onChange={(v) => setVal(f.key, v)}
                      onClear={() => setVal(f.key, null)}
                      onTest={test} testing={Boolean(f.test && tests[f.test]?.loading)} />
                    {f.test && tests[f.test] && !tests[f.test].loading && <p className={tests[f.test].ok ? 'adm-ok' : 'error'}>{tests[f.test].message}</p>}
                  </div>
                ))}
                {!fieldsPm.length && <p className="meta">Cette section n'a pas de réglage à saisir ici.</p>}
              </div>
              <div className="adm-savebar">
                <BmBtn disabled={!dirty || busy} onClick={() => save()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</BmBtn>
                {dirty && <BmBtn primary={false} onClick={() => { setDraft({}); setMsg(null); }}>Annuler les modifications</BmBtn>}
                {msg && <span className={msg.ok ? 'adm-ok' : 'error'}>{msg.text}</span>}
              </div>
            </div>
          </BmPanel>
        </BmCols>
      </BmPage>
    );
  }

  // Accueil : cartes par thèmes, avec l'état de chaque section et une recherche.
  if (!section) {
    return (
      <section className="set-wrap">
        {encryptionWarning}
        <SettingsHub groups={data.groups} fields={data.fields} statusOf={(id) => sectionStatus(id, val, set)} changedIn={changedIn} onOpen={goto} query={query} onQuery={setQuery} dirtyCount={dirtyCount} />
      </section>
    );
  }

  const fields = data.fields.filter((f) => f.group === section && !f.hidden && !(section === 'translation' && Object.values(LANG_KEYS).includes(f.key)));
  const [state, stateLabel] = sectionStatus(section, val, set);
  return (
    <section className="set-wrap">
      {encryptionWarning}
      {section === 'general' && <SkinMoved />}
      <SectionHeader section={section} groups={data.groups} onOpen={goto} onBack={() => goto(null)} changedIn={changedIn} />
      <p className="meta set-help">{SECTION_HELP[section]} Une valeur laissée vide revient à la variable d'environnement, puis à la valeur par défaut. Les clés ne sont jamais réaffichées en entier.</p>
      {stateLabel && state !== 'ok' && <p className={`set-state hs-${state}`} role="status"><span aria-hidden="true">{HEALTH_ICON[state]}</span> {stateLabel}</p>}
      {section === 'home' && <HeroImage />}
      {section === 'translation' && <EngineTable data={data} val={val} set={set} setVal={setVal} />}
      <div className="set-fields">
        {fields.map((f) => (
          <div key={f.key} className={f.type === 'langs' ? 'set-wide' : undefined}>
            <Field f={f} langs={data.langs} dirty={dirty}
              value={f.type === 'secret' ? secretVal(f.key) : draft[f.key]}
              onChange={(v) => setVal(f.key, v)}
              onClear={() => setVal(f.key, null)}
              onTest={test} testing={Boolean(f.test && tests[f.test]?.loading)} />
            {f.test && tests[f.test] && !tests[f.test].loading && <p className={tests[f.test].ok ? 'adm-ok' : 'error'}>{tests[f.test].message}</p>}
          </div>
        ))}
        {!fields.length && <p className="meta">Cette section n'a pas de réglage à saisir ici.</p>}
      </div>
      <div className="adm-savebar">
        <button className="btn" disabled={!dirty || busy} onClick={() => save()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        {dirty && <button className="btn ghost" onClick={() => { setDraft({}); setMsg(null); }}>Annuler les modifications</button>}
        {dirty && <span className="meta">{dirtyCount} modification{dirtyCount > 1 ? 's' : ''} non enregistrée{dirtyCount > 1 ? 's' : ''}</span>}
        {msg && <span className={msg.ok ? 'adm-ok' : 'error'}>{msg.text}</span>}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Utilisateurs */
const ROLE_HELP = {
  user: 'Regarde les vidéos, garde ses favoris et sa progression. Les vidéos premium demandent un abonnement ou un accès offert.',
  organizer: "Comme un utilisateur, et accède au Studio : ajoute, modifie et publie ses propres vidéos. Ne voit pas le back-office.",
  moderator: "Comme un utilisateur, et accède à la Modération : relit les vidéos en attente, traite les signalements, valide les propositions d'action. Ne voit pas le back-office ni les paramètres.",
  admin: 'Accès total : back-office (utilisateurs, paramètres, catégories, pages légales) et toutes les vidéos du Studio.',
};
const FILTERS = [['all', 'Tous'], ['paying', 'Abonnés'], ['trialing', 'Essais'], ['offered', 'Accès offerts'], ['none', 'Sans abonnement'], ['suspended', 'Suspendus']];
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); };
const fmtDT = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

// Création : petite fenêtre (le mot de passe provisoire est affiché une seule fois).
function NewUser({ onClose, onDone }) {
  const { call } = useApp();
  const [f, setF] = useState({ name: '', email: '', role: 'user', locale: 'fr', password: '' });
  const [err, setErr] = useState('');
  const [secret, setSecret] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await call('/admin/users', { method: 'POST', body: JSON.stringify({ name: f.name, email: f.email, role: f.role, locale: f.locale, ...(f.password ? { password: f.password } : {}) }) });
    setBusy(false);
    if (!r.ok) { setErr(r.data.error || 'Erreur'); return; }
    if (r.data.temporaryPassword) setSecret(r.data); else onDone(r.data.user);
  };
  if (secret) {
    return (
      <div className="adm-modal"><div className="adm-dialog">
        <h3>Compte créé</h3>
        <p>Mot de passe provisoire (affiché une seule fois) : transmets-le à l'utilisateur.</p>
        <p><code className="adm-secret">{secret.temporaryPassword}</code></p>
        <div className="adm-row"><button className="btn ghost" onClick={() => navigator.clipboard?.writeText(secret.temporaryPassword)}>Copier</button><button className="btn" onClick={() => onDone(secret.user)}>Ouvrir la fiche</button></div>
      </div></div>
    );
  }
  return (
    <div className="adm-modal"><div className="adm-dialog">
      <h3>Nouvel utilisateur</h3>
      <form onSubmit={save} className="adm-form">
        <label>Nom<input required value={f.name} onChange={set('name')} maxLength={100} /></label>
        <label>E-mail<input required type="email" value={f.email} onChange={set('email')} /></label>
        <label>Rôle<select value={f.role} onChange={set('role')}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <p className="meta">{ROLE_HELP[f.role]}</p>
        <label>Langue<select value={f.locale} onChange={set('locale')}><option value="fr">Français</option><option value="en">English</option><option value="ar">العربية</option></select></label>
        <label>Mot de passe (vide = généré automatiquement)<input type="text" minLength={8} maxLength={72} value={f.password} onChange={set('password')} autoComplete="off" /></label>
        {err && <p className="error">{err}</p>}
        <div className="adm-row"><button className="btn" disabled={busy}>Créer</button><button type="button" className="btn ghost" onClick={onClose}>Fermer</button></div>
      </form>
    </div></div>
  );
}

// Fiche latérale d'un utilisateur : tout se règle ici, chaque bloc s'enregistre seul.
function UserSheet({ id, me, onClose, onChanged }) {
  const { call } = useApp();
  const [d, setD] = useState(null);
  const [id_, setId_] = useState({ name: '', email: '', locale: 'fr' });
  const [until, setUntil] = useState('');
  const [msg, setMsg] = useState(null);       // { ok, text }
  const [secret, setSecret] = useState(null);
  const [del, setDel] = useState(null);
  const [transferTo, setTransferTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState('standard');

  const load = useCallback(async () => {
    const r = await call(`/admin/users/${id}`);
    if (!r.ok) { setMsg({ ok: false, text: r.data.error || 'Introuvable' }); return; }
    setD(r.data);
    const u = r.data.user;
    setId_({ name: u.name, email: u.email, locale: u.locale || 'fr' });
    setUntil(u.premiumUntil ? u.premiumUntil.slice(0, 10) : '');
    setTier(u.premiumTier === 'learning' ? 'learning' : 'standard');
  }, [call, id]);
  useEffect(() => { setD(null); setMsg(null); setSecret(null); setDel(null); load(); }, [load]);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const patch = async (body, okText) => {
    setBusy(true); setMsg(null);
    const r = await call(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: r.data.error || 'Erreur' }); return false; }
    setMsg({ ok: true, text: okText || 'Enregistré' });
    await load(); onChanged();
    return true;
  };
  const toEnd = (day) => new Date(day + 'T23:59:59').toISOString();
  const setRole = (role) => {
    if (role === d.user.role) return;
    if (role === 'admin' && !window.confirm('Donner un accès administrateur complet à ce compte ?')) return;
    patch({ role }, 'Rôle modifié');
  };
  const resetLink = async () => {
    if (!window.confirm(`Envoyer un lien de réinitialisation à ${d.user.email} ?`)) return;
    setBusy(true);
    const r = await call(`/admin/users/${id}/reset-link`, { method: 'POST' });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: `Lien envoyé à ${r.data.email} (valable 1 h)` } : { ok: false, text: r.data.error || 'Erreur' });
    if (r.ok) load();
  };
  const reset2fa = async () => {
    if (!window.confirm(`Désactiver la double authentification de ${d.user.email} ? Son compte ne sera plus protégé que par son mot de passe et ses sessions ouvertes seront fermées. À faire seulement après avoir vérifié qui demande.`)) return;
    setBusy(true);
    const r = await call(`/admin/users/${id}/2fa/reset`, { method: 'POST' });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: 'Double authentification désactivée pour ce compte.' } : { ok: false, text: r.data.error || 'Erreur' });
    if (r.ok) load();
  };
  const tempPwd = async () => {
    if (!window.confirm('Générer un mot de passe provisoire ? Les sessions ouvertes de ce compte seront fermées.')) return;
    const r = await call(`/admin/users/${id}/password`, { method: 'POST', body: JSON.stringify({}) });
    if (r.ok) setSecret(r.data.temporaryPassword); else setMsg({ ok: false, text: r.data.error || 'Erreur' });
  };
  const remove = async (to) => {
    if (!to && !window.confirm(`Supprimer définitivement ${d.user.email} ? Ses favoris et sa progression seront effacés.`)) return;
    setBusy(true); setMsg(null);
    const r = await call(`/admin/users/${id}${to ? `?transferTo=${to}` : ''}`, { method: 'DELETE' });
    setBusy(false);
    if (r.ok) { onChanged(); onClose(); return; }
    if (r.status === 409 && r.data.code === 'has_talks') {
      const [c, a] = await Promise.all([call('/admin/users?role=organizer&limit=100'), call('/admin/users?role=admin&limit=100')]);
      const list = [...(c.data.users || []), ...(a.data.users || [])].filter((u) => u.id !== id && !u.disabledAt);
      setDel({ ...r.data, candidates: list }); setTransferTo(list[0]?.id || '');
    } else setMsg({ ok: false, text: r.data.error || 'Erreur' });
  };

  const u = d?.user;
  const self = u && u.id === me;
  const offered = u?.premiumUntil && new Date(u.premiumUntil) > new Date();
  const dirty = u && (id_.name !== u.name || id_.email !== u.email || id_.locale !== (u.locale || 'fr'));
  return (
    <div className="sheet-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="sheet" role="dialog" aria-label="Fiche utilisateur">
        <header className="sheet-head">
          <div>
            <h3>{u ? u.name : '…'}</h3>
            {u && <small className="meta">{u.email} · inscrit le {fmt(u.createdAt)}</small>}
          </div>
          <button className="link" onClick={onClose} aria-label="Fermer">✕</button>
        </header>
        {!u ? <p className="meta">{msg ? msg.text : 'Chargement…'}</p> : (
          <div className="sheet-body">
            {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="status">{msg.text}</p>}
            {u.disabledAt && <p className="sheet-warn">Compte suspendu depuis le {fmt(u.disabledAt)} : connexion impossible.</p>}

            <section className="sheet-sec">
              <h4>Identité</h4>
              <form className="adm-form" onSubmit={(e) => { e.preventDefault(); patch(id_, 'Identité enregistrée'); }}>
                <label>Nom<input required value={id_.name} maxLength={100} onChange={(e) => setId_({ ...id_, name: e.target.value })} /></label>
                <label>E-mail<input required type="email" value={id_.email} onChange={(e) => setId_({ ...id_, email: e.target.value })} /></label>
                <label>Langue<select value={id_.locale} onChange={(e) => setId_({ ...id_, locale: e.target.value })}><option value="fr">Français</option><option value="en">English</option><option value="ar">العربية</option></select></label>
                <div><button className="btn" disabled={busy || !dirty}>Enregistrer</button></div>
              </form>
            </section>

            <section className="sheet-sec">
              <h4>Rôle</h4>
              <div className="role-cards">
                {Object.entries(ROLE_LABEL).map(([k, v]) => (
                  <button key={k} type="button" disabled={busy || (self && k !== 'admin')} aria-pressed={u.role === k} className={u.role === k ? 'role-card on' : 'role-card'} onClick={() => setRole(k)}>
                    <strong>{v}</strong><small>{ROLE_HELP[k]}</small>
                  </button>
                ))}
              </div>
              {self && <p className="meta">Tu ne peux pas modifier ton propre rôle.</p>}
            </section>

            {u.role === 'organizer' && (
              <section className="sheet-sec">
                <h4>Publication</h4>
                <label className="rv-email"><input type="checkbox" checked={Boolean(u.trustedPublisher)} disabled={busy} onChange={(e) => patch({ trustedPublisher: e.target.checked }, e.target.checked ? 'Organisateur de confiance' : 'Relecture rétablie')} /> <span>Organisateur de confiance : ses vidéos sont publiées sans relecture (utile seulement quand « Relire les vidéos » est activé dans les Paramètres).</span></label>
              </section>
            )}

            <section className="sheet-sec">
              <h4>Abonnement et accès</h4>
              {d.subscriptions.length === 0 ? <p className="meta">Aucun abonnement Stripe.</p> : (
                <ul className="sheet-list">
                  {d.subscriptions.map((s) => (
                    <li key={s.id}>
                      <b>{SUB_LABEL[s.status] || s.status}</b> {s.interval === 'year' ? 'annuel' : s.interval === 'month' ? 'mensuel' : ''}
                      <small className="meta">
                        {s.trialEnd && s.status === 'trialing' ? ` · essai jusqu'au ${fmt(s.trialEnd)}` : ''}
                        {s.currentPeriodEnd ? ` · période jusqu'au ${fmt(s.currentPeriodEnd)}` : ''}
                        {s.cancelAtPeriodEnd ? ' · résiliation programmée' : ''}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
              <p className="meta">Les paiements, remboursements et résiliations se gèrent dans Stripe{u.stripeCustomerId ? ' (client lié)' : ''}.</p>
              <div className="gift">
                <b>Accès premium offert</b>
                <p className="meta">{offered ? `Actif jusqu'au ${fmt(u.premiumUntil)} · formule ${u.premiumTier === 'learning' ? 'Apprentissage' : 'classique'}.` : 'Aucun accès offert en cours.'} Donne l'accès aux vidéos premium sans abonnement.</p>
                <div className="adm-row">
                  <label className="fld"><span>Formule offerte</span>
                    <select value={tier} onChange={(e) => setTier(e.target.value)} aria-label="Formule offerte">
                      <option value="standard">Classique</option>
                      <option value="learning">Apprentissage (classique + quiz, révision, bilan…)</option>
                    </select>
                  </label>
                  {offered && tier !== (u.premiumTier || 'standard') && <button type="button" className="btn ghost" disabled={busy} onClick={() => patch({ premiumTier: tier }, 'Formule modifiée')}>Changer la formule</button>}
                </div>
                <div className="adm-row">
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => patch({ premiumUntil: addDays(30), premiumTier: tier }, 'Accès offert : 1 mois')}>+1 mois</button>
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => patch({ premiumUntil: addDays(90), premiumTier: tier }, 'Accès offert : 3 mois')}>+3 mois</button>
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => patch({ premiumUntil: addDays(365), premiumTier: tier }, 'Accès offert : 1 an')}>+1 an</button>
                  {u.premiumUntil && <button type="button" className="link" disabled={busy} onClick={() => patch({ premiumUntil: null, premiumTier: 'standard' }, 'Accès offert retiré')}>Retirer</button>}
                </div>
                <div className="adm-row">
                  <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} aria-label="Date de fin de l'accès offert" />
                  <button type="button" className="btn ghost" disabled={busy || !until} onClick={() => patch({ premiumUntil: toEnd(until), premiumTier: tier }, 'Date enregistrée')}>Fixer la date</button>
                </div>
              </div>
            </section>

            <section className="sheet-sec">
              <h4>Activité</h4>
              <div className="sheet-stats">
                <div><strong>{d.stats.favorites}</strong><small>favoris</small></div>
                <div><strong>{d.stats.watched}</strong><small>vidéos commencées</small></div>
                <div><strong>{d.stats.completed}</strong><small>terminées</small></div>
              </div>
              <p className="meta">Dernière lecture : {fmtDT(d.stats.lastWatchAt)}</p>
              {d.emails.length > 0 && <p className="meta">Derniers e-mails : {d.emails.map((m) => `${m.kind} (${m.status})`).join(', ')}</p>}
              {d.talks.length > 0 && (
                <>
                  <p className="meta">Vidéos de ce compte ({u.talksCount}) :</p>
                  <ul className="sheet-list">{d.talks.map((t) => <li key={t.id}><Link href={`/studio/${t.id}`}>{t.title}</Link><small className="meta">{t.publication === 'published' ? 'publiée' : t.publication === 'scheduled' ? 'planifiée' : 'brouillon'}</small></li>)}</ul>
                </>
              )}
            </section>

            <section className="sheet-sec">
              <h4>Sécurité</h4>
              <div className="adm-row">
                <button type="button" className="btn ghost" disabled={busy || Boolean(u.disabledAt)} onClick={resetLink}>Envoyer un lien de réinitialisation</button>
                <button type="button" className="btn ghost" disabled={busy} onClick={tempPwd}>Mot de passe provisoire</button>
              </div>
              <p className="meta">Double authentification : <strong>{u.twoFactor ? 'activée' : 'désactivée'}</strong></p>
              {u.twoFactor && <div className="adm-row"><button type="button" className="btn ghost" disabled={busy} onClick={reset2fa}>Réinitialiser la double authentification</button></div>}
              {secret && (
                <p><code className="adm-secret">{secret}</code> <button type="button" className="link" onClick={() => navigator.clipboard?.writeText(secret)}>Copier</button><br /><small className="meta">Affiché une seule fois. Les sessions ouvertes de ce compte ont été fermées.</small></p>
              )}
              {!self && (
                <div className="adm-row">
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => (u.disabledAt || window.confirm(`Suspendre ${u.email} ? La connexion sera immédiatement refusée.`)) && patch({ disabled: !u.disabledAt }, u.disabledAt ? 'Compte réactivé' : 'Compte suspendu')}>{u.disabledAt ? 'Réactiver le compte' : 'Suspendre le compte'}</button>
                </div>
              )}
            </section>

            {!self && (
              <section className="sheet-sec adm-danger">
                <h4>Zone dangereuse</h4>
                {!del && <button type="button" className="btn danger" disabled={busy} onClick={() => remove()}>Supprimer l'utilisateur</button>}
                {del && (
                  <div>
                    <p className="error">{del.error}</p>
                    {del.candidates.length ? (
                      <div className="adm-row">
                        <select value={transferTo} onChange={(e) => setTransferTo(e.target.value)}>{del.candidates.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.email})</option>)}</select>
                        <button type="button" className="btn danger" disabled={busy || !transferTo} onClick={() => remove(transferTo)}>Transférer puis supprimer</button>
                      </div>
                    ) : <p className="meta">Aucun organisateur ou admin disponible pour reprendre les vidéos : crée-en un d'abord.</p>}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function Users({ me }) {
  const { call, skin } = useApp();
  const [peek, setPeek] = useState(null);   // thème Premium : membre affiché dans le panneau « Détail du membre »
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ total: 0, users: [] });
  const [counts, setCounts] = useState(null);
  const [creating, setCreating] = useState(false);
  const [sel, setSel] = useState(() => new Set());   // membres cochés (changement de rôle en lot, 6.9)
  const [bulkRole, setBulkRole] = useState('organizer');
  const [bulkMsg, setBulkMsg] = useState(null);
  const open = sp.get('user');            // fiche ouverte (dans l'adresse : on peut la partager / recharger)
  const LIMIT = 25;
  const openSheet = (uid) => router.replace(uid ? `/admin?tab=users&user=${uid}` : '/admin?tab=users', { scroll: false });

  const load = useCallback(async () => {
    const p = new URLSearchParams({ limit: String(LIMIT), offset: String(page * LIMIT), sort });
    if (q) p.set('q', q);
    if (role) p.set('role', role);
    if (status && status !== 'all') p.set('status', status);
    const [r, c] = await Promise.all([call('/admin/users?' + p), call('/admin/users-counts')]);
    if (r.ok) setData(r.data);
    if (c.ok) setCounts(c.data);
  }, [call, q, role, status, sort, page]);
  useEffect(() => { const id = setTimeout(load, 250); return () => clearTimeout(id); }, [load]);

  const toggleOne = (id) => setSel((s0) => { const n = new Set(s0); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allShown = data.users.length > 0 && data.users.every((u) => sel.has(u.id));
  const toggleAll = () => setSel((s0) => { const n = new Set(s0); if (allShown) data.users.forEach((u) => n.delete(u.id)); else data.users.forEach((u) => n.add(u.id)); return n; });
  const applyRole = async () => {
    if (!window.confirm(`Passer ${sel.size} membre(s) en « ${ROLE_LABEL[bulkRole]} » ?`)) return;
    const r = await call('/admin/users/bulk-role', { method: 'POST', body: JSON.stringify({ ids: [...sel], role: bulkRole }) });
    if (!r.ok) { setBulkMsg({ ok: false, text: r.data?.error || 'Action impossible.' }); return; }
    const sk = r.data.skipped;
    setBulkMsg({ ok: true, text: `${r.data.updated} membre(s) modifié(s).${sk.length ? ` Ignorés : ${sk.map((x) => `${x.name} (${x.reason})`).join(' ; ')}.` : ''}` });
    setSel(new Set()); load();
  };
  const pages = Math.max(1, Math.ceil(data.total / LIMIT));
  const subLabel = (u) => (u.premiumUntil && new Date(u.premiumUntil) > new Date() ? `Offert${u.premiumTier === 'learning' ? ' (Apprentissage)' : ''} → ${fmt(u.premiumUntil)}` : (SUB_LABEL[u.subscriptionStatus] || '—'));
  if (skin === 'premium') {
    return (
      <section>
        <Suspense fallback={<p className="meta" role="status">Chargement…</p>}>
          <UsersViewPm counts={counts} data={data} filters={FILTERS} q={q} setQ={setQ} role={role} setRole={setRole} status={status} setStatus={setStatus}
            sort={sort} setSort={setSort} page={page} setPage={setPage} pages={pages} sel={sel} toggleOne={toggleOne} toggleAll={toggleAll} allShown={allShown}
            bulkRole={bulkRole} setBulkRole={setBulkRole} applyRole={applyRole} clearSel={() => setSel(new Set())} bulkMsg={bulkMsg}
            onCreate={() => setCreating(true)} onOpen={openSheet} subLabel={subLabel} peek={peek} setPeek={setPeek} />
        </Suspense>
        {creating && <NewUser onClose={() => setCreating(false)} onDone={(user) => { setCreating(false); load(); openSheet(user.id); }} />}
        {open && <UserSheet id={open} me={me} onClose={() => openSheet(null)} onChanged={load} />}
      </section>
    );
  }
  return (
    <section>
      {counts && (
        <div className="admin-cards bo-users-kpi">
          <Kpi icon="users" tone="green" value={counts.all} label="Utilisateurs" />
          <Kpi icon="check" tone="green" value={counts.paying} label="Abonnés actifs" />
          <Kpi icon="pulse" tone="blue" value={counts.trialing} label="En période d'essai" />
          <Kpi icon="shield" tone={counts.suspended ? 'amber' : 'blue'} value={counts.suspended} label="Comptes suspendus" />
        </div>
      )}
      <div className="adm-row adm-between">
        <div className="pills" role="group" aria-label="Filtrer par statut">
          {FILTERS.map(([k, label]) => (
            <button key={k} type="button" className={(status || 'all') === k ? 'pill on' : 'pill'} aria-pressed={(status || 'all') === k} onClick={() => { setStatus(k === 'all' ? '' : k); setPage(0); }}>
              {label}{counts ? ` (${counts[k]})` : ''}
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => setCreating(true)}>+ Ajouter</button>
      </div>
      <div className="adm-row users-bar">
        <input type="search" placeholder="Rechercher (nom, e-mail)…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(0); }} aria-label="Rôle">
          <option value="">Tous les rôles</option>
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }} aria-label="Tri">
          <option value="recent">Plus récents</option><option value="oldest">Plus anciens</option><option value="name">Nom (A → Z)</option><option value="activity">Dernière lecture</option>
        </select>
      </div>
      <p className="meta">{data.total} utilisateur(s) — clique sur une ligne pour ouvrir la fiche ; coche des lignes pour changer leur rôle en une fois.</p>
      {bulkMsg && <p className={bulkMsg.ok ? 'meta ok' : 'error'} role="status">{bulkMsg.text}</p>}
      {sel.size > 0 && (
        <div className="adm-bulk card" role="region" aria-label="Changement de rôle en lot">
          <strong>{sel.size} sélectionné(s)</strong>
          <select value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} aria-label="Nouveau rôle">
            {['user', 'organizer', 'moderator'].map((k) => <option key={k} value={k}>{ROLE_LABEL[k]}</option>)}
          </select>
          <button type="button" className="btn" onClick={applyRole}>Appliquer le rôle</button>
          <button type="button" className="btn ghost" onClick={() => setSel(new Set())}>Tout désélectionner</button>
          <small className="meta">Les administrateurs et ton propre compte sont ignorés ; on ne peut pas nommer d’administrateur en lot.</small>
        </div>
      )}
      <div className="adm-table-wrap">
        <table className="adm-table users-table">
          <thead><tr><th><input type="checkbox" checked={allShown} onChange={toggleAll} aria-label="Tout cocher" /></th><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Abonnement</th><th>Conf.</th><th>Dernière lecture</th><th>Inscrit</th></tr></thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id} className={`${u.disabledAt ? 'adm-off ' : ''}row-click${open === u.id ? ' sel' : ''}`} tabIndex={0} onClick={() => openSheet(u.id)} onKeyDown={(e) => e.key === 'Enter' && openSheet(u.id)}>
                <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(u.id)} onChange={() => toggleOne(u.id)} aria-label={`Cocher ${u.name}`} /></td>
                <td><span className="bo-who"><Avatar name={u.name} />{u.name}{u.disabledAt && <span className="chip failed"> suspendu</span>}</span></td>
                <td>{u.email}</td>
                <td><span className={`bo-badge ${u.role === 'user' ? 'gray' : u.role === 'admin' ? 'violet' : 'blue'}`}>{ROLE_LABEL[u.role]}</span></td>
                <td>{subLabel(u)}</td>
                <td>{u.talksCount}</td>
                <td>{fmt(u.lastWatchAt)}</td>
                <td>{fmt(u.createdAt)}</td>
              </tr>
            ))}
            {!data.users.length && <tr><td colSpan={8} className="meta">Aucun résultat.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="adm-row">
          <button className="btn ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>←</button>
          <span>{page + 1} / {pages}</span>
          <button className="btn ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>→</button>
        </div>
      )}
      {creating && <NewUser onClose={() => setCreating(false)} onDone={(user) => { setCreating(false); load(); openSheet(user.id); }} />}
      {open && <UserSheet id={open} me={me} onClose={() => openSheet(null)} onChanged={load} />}
    </section>
  );
}

/* ---------------------------------------------------------------- Pages légales */
// Étape D : chaque page suit le modèle à jour (fr / en / ar), rempli avec Admin → Paramètres → Informations légales,
// ou un texte personnalisé (« Personnaliser » part du modèle rempli). « Revenir au modèle » abandonne le texte personnalisé.
const LEGAL_LANG_LABEL = { fr: 'Français (fait foi)', en: 'English', ar: 'العربية' };
function LegalPages() {
  const { call, skin } = useApp();
  const [list, setList] = useState([]);
  const [d, setD] = useState(null);       // réponse de GET /admin/legal/:slug
  const [edit, setEdit] = useState(null); // { title, body, titleEn, bodyEn, titleAr, bodyAr } en mode personnalisé
  const [lang, setLang] = useState('fr');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [vers, setVers] = useState([]);       // historique des textes personnalisés de la page ouverte
  const [viewV, setViewV] = useState(null);   // ancienne version relue en entier
  const [consents, setConsents] = useState(null); // matrice de consentement
  useEffect(() => { call('/legal?lang=fr', {}, null).then((r) => r.ok && setList(r.data)); }, [call]);
  useEffect(() => { call('/admin/legal-consents').then((r) => r.ok && setConsents(r.data)); }, [call]);
  const open = async (slug) => {
    setMsg(null); setLang('fr'); setViewV(null);
    call(`/admin/legal/${slug}/versions`).then((v) => setVers(v.ok ? v.data : []));
    const r = await call('/admin/legal/' + slug);
    if (!r.ok) return;
    setD(r.data);
    const sv = r.data.saved;
    setEdit(r.data.custom && sv ? { title: sv.title, body: sv.body, titleEn: sv.titleEn, bodyEn: sv.bodyEn, titleAr: sv.titleAr, bodyAr: sv.bodyAr } : null);
  };
  const customize = () => {
    const tp = d.template;
    setEdit({ title: tp.fr.title, body: tp.fr.body, titleEn: tp.en?.title || '', bodyEn: tp.en?.body || '', titleAr: tp.ar?.title || '', bodyAr: tp.ar?.body || '' });
    setMsg({ ok: true, text: 'Texte du modèle copié : modifiez-le puis enregistrez. Tant que vous n’enregistrez pas, la page suit toujours le modèle.' });
  };
  const save = async () => {
    setBusy(true); setMsg(null);
    const r = await call('/admin/legal/' + d.slug, { method: 'PUT', body: JSON.stringify(edit) });
    setBusy(false);
    if (r.ok) { setMsg({ ok: true, text: 'Texte personnalisé enregistré. La page publique est à jour.' }); open(d.slug); }
    else setMsg({ ok: false, text: r.data.error || 'Erreur' });
  };
  const backToTemplate = async () => {
    if (!window.confirm('Revenir au modèle automatique ? Le texte personnalisé ne sera plus affiché.')) return;
    setBusy(true);
    const r = await call(`/admin/legal/${d.slug}/custom`, { method: 'DELETE' });
    setBusy(false);
    if (r.ok) { setMsg({ ok: true, text: 'La page suit de nouveau le modèle automatique.' }); open(d.slug); }
    else setMsg({ ok: false, text: r.data.error || 'Erreur' });
  };
  const readVersion = async (n) => { const r = await call(`/admin/legal/${d.slug}/versions/${n}`); if (r.ok) setViewV(r.data); };
  const restoreVersion = async (n) => {
    if (!window.confirm(`Remettre la version ${n} ? Elle devient la version affichée sur le site (une nouvelle version est ajoutée à l’historique).`)) return;
    setBusy(true);
    const r = await call(`/admin/legal/${d.slug}/versions/${n}/restore`, { method: 'POST' });
    setBusy(false);
    if (r.ok) { setMsg({ ok: true, text: `Version ${n} remise en place (version ${r.data.version}). La page publique est à jour.` }); open(d.slug); }
    else setMsg({ ok: false, text: r.data.error || 'Erreur' });
  };
  const k = { fr: ['title', 'body'], en: ['titleEn', 'bodyEn'], ar: ['titleAr', 'bodyAr'] }[lang];
  const shown = edit ? { title: edit[k[0]], body: edit[k[1]] } : d?.template?.[lang];
  const todo = shown ? (shown.body.match(/\[(à compléter|to be completed|يُستكمل) : [^\]]{2,120}\]/g) || []).length : 0;
  const detailEl = d && (
        <div className="adm-form">
          <p className={edit && d.custom ? 'adm-ok' : 'meta'}>
            {d.custom ? '✍️ Texte personnalisé (saisi à la main) : il ne suit plus les mises à jour du modèle.' : '🔄 Modèle automatique : la page se met à jour avec le site et les informations légales.'}
          </p>
          {d.missing.length > 0 && (
            <p className="error">Informations légales manquantes ({d.missing.length}) : {d.missing.map((m) => m.label).join(', ')}. Complétez-les dans <a className="link u" href="/admin?tab=settings&amp;section=legal">Paramètres → Informations légales</a>.</p>
          )}
          <div className="adm-row" role="tablist" aria-label="Langue">
            {['fr', 'en', 'ar'].map((l) => <button key={l} type="button" role="tab" aria-selected={lang === l} className={lang === l ? 'btn small' : 'btn ghost small'} onClick={() => setLang(l)}>{LEGAL_LANG_LABEL[l]}</button>)}
          </div>
          {edit ? (
            <>
              <label>Titre<input value={edit[k[0]]} dir={lang === 'ar' ? 'rtl' : undefined} onChange={(e) => setEdit({ ...edit, [k[0]]: e.target.value })} maxLength={120} /></label>
              <label>Texte<textarea rows={22} dir={lang === 'ar' ? 'rtl' : undefined} value={edit[k[1]]} onChange={(e) => setEdit({ ...edit, [k[1]]: e.target.value })} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14 }} /></label>
              <p className="meta small">Mise en forme : une ligne « ## Titre », une ligne « - élément » pour une liste, une ligne vide entre deux paragraphes. Anglais ou arabe vide : la page s’affiche en français.</p>
            </>
          ) : shown ? (
            <div className="legal-preview" dir={lang === 'ar' ? 'rtl' : undefined}>
              <h3>{shown.title}</h3>
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14, maxHeight: 460, overflow: 'auto' }}>{shown.body}</pre>
            </div>
          ) : null}
          {todo > 0 && <p className="error">{todo} passage(s) « à compléter » dans cette langue.</p>}
          <div className="adm-row">
            {edit ? <button className="btn" disabled={busy} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer le texte personnalisé'}</button>
              : d.hasTemplate && <button className="btn ghost" onClick={customize}>Personnaliser le texte</button>}
            {d.custom && d.hasTemplate && <button className="btn ghost" disabled={busy} onClick={backToTemplate}>Revenir au modèle automatique</button>}
            {edit && !d.custom && <button className="btn ghost" onClick={() => { setEdit(null); setMsg(null); }}>Annuler</button>}
            <a className="btn ghost" href={'/legal/' + d.slug} target="_blank" rel="noreferrer">Voir la page</a>
          </div>
          {msg && <p className={msg.ok ? 'adm-ok' : 'error'} role="status">{msg.text}</p>}
        </div>
      );
  const KIND_LABEL = { terms: 'Conditions générales', withdrawal_waiver: 'Renonciation au droit de rétractation', sale_terms: 'Conditions d’achat à l’unité', gift_terms: 'Conditions des cartes cadeaux' };
  const versionsEl = d && (
    <div style={{ padding: '0 14px 14px' }}>
      {vers.length === 0
        ? <p className="meta">{d.custom ? 'Aucune version enregistrée.' : 'Cette page suit le modèle automatique : elle n’a pas d’historique. Chaque texte personnalisé enregistré créera une version.'}</p>
        : (
          <ul className="legal-versions" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {vers.map((v, i) => (
              <li key={v.version} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ minWidth: 0, flex: '1 1 220px' }}>
                  <b>Version {v.version}</b>{i === 0 && d.custom ? ' · en ligne' : ''}{v.restoredFrom ? ` · remise de la version ${v.restoredFrom}` : ''}<br />
                  <small className="meta">{fmtDT(v.createdAt)}{v.author ? ` · ${v.author}` : ''} · FR{v.en ? ' · EN' : ''}{v.ar ? ' · AR' : ''}</small>
                </span>
                <span className="adm-row">
                  <button type="button" className="btn ghost small" onClick={() => readVersion(v.version)}>Lire</button>
                  {!(i === 0 && d.custom) && <button type="button" className="btn ghost small" disabled={busy} onClick={() => restoreVersion(v.version)}>Remettre cette version</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      {viewV && (
        <div className="legal-preview" style={{ marginTop: 12 }}>
          <p className="meta"><b>Version {viewV.version}</b> · {fmtDT(viewV.createdAt)} (français) <button type="button" className="btn ghost small" onClick={() => setViewV(null)}>Fermer</button></p>
          <h3>{viewV.title}</h3>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 14, maxHeight: 320, overflow: 'auto' }}>{viewV.body}</pre>
        </div>
      )}
    </div>
  );
  const consentsEl = consents && (
    consents.rows.length === 0
      ? <p className="meta" style={{ padding: '0 14px 14px' }}>Aucun consentement enregistré pour l’instant.</p>
      : (
        <div style={{ overflowX: 'auto', padding: '0 14px 14px' }}>
          <table className="bm-data-table" style={{ width: '100%' }}>
            <thead><tr><th>Type</th><th>Version</th><th>Acceptations (personnes)</th><th>Dernière</th></tr></thead>
            <tbody>{consents.rows.map((r) => (
              <tr key={r.kind + r.version}><td>{KIND_LABEL[r.kind] || r.kind}</td><td>{r.version}</td><td>{r.total} ({r.members})</td><td>{fmtDT(r.last)}</td></tr>
            ))}</tbody>
          </table>
          <p className="meta small">Chiffres tirés des preuves enregistrées au paiement (renonciation, achats à l’unité, cartes cadeaux). Aucune identité ni adresse IP n’est affichée ici ; le détail d’un membre est dans Utilisateurs → fiche du membre. Les conditions générales ne sont pas encore demandées à l’inscription : elles n’apparaissent donc pas tant que ce n’est pas le cas.</p>
        </div>
      )
  );
  if (skin === 'premium') {
    return (
      <BmPage title="Documents légaux & consentements" sub="Pages légales en français (version qui fait foi), anglais et arabe. Chaque page suit un modèle tenu à jour, personnalisable.">
        <BmMetrics cols="three" items={[
          { icon: 'file', label: 'Documents', value: list.length },
          { icon: 'check', label: 'Consentements enregistrés', value: consents ? consents.total : '—' },
          { icon: 'clock', label: d ? `Versions de « ${d.slug} »` : 'Versions', value: d ? vers.length : '—' },
        ]} />
        <BmCols kind="two-main">
          <BmPanel title="Documents" extra={`${list.length}`}>
            <BmSelectList empty="Aucun document." value={d?.slug} onSelect={open}
              items={list.map((p) => ({ id: p.slug, title: p.title, sub: `/legal/${p.slug}` }))} />
          </BmPanel>
          <BmPanel title={d ? 'Contrôle de publication' : 'Choisissez un document'}>
            <div className="bm-form" style={{ padding: '0 14px 14px' }}>{detailEl || <p style={{ color: 'var(--muted)' }}>Sélectionnez un document à gauche pour le relire, le personnaliser ou revenir au modèle.</p>}</div>
          </BmPanel>
        </BmCols>
        <BmCols kind="two-main">
          <BmPanel title="Historique des versions" extra={d ? `${vers.length}` : ''}>
            {d ? versionsEl : <p style={{ padding: '0 14px 14px', color: 'var(--muted)' }}>Choisissez un document pour voir son historique.</p>}
          </BmPanel>
          <BmPanel title="Matrice de consentement" extra={consents ? `${consents.total}` : ''}>{consentsEl}</BmPanel>
        </BmCols>
      </BmPage>
    );
  }
  return (
    <section>
      <p className="meta">Mentions légales, conditions de vente et d’utilisation, politique de confidentialité, en français (version qui fait foi), anglais et arabe. Par défaut, chaque page suit un modèle tenu à jour avec les fonctions du site et rempli avec <a className="link u" href="/admin?tab=settings&amp;section=legal">Paramètres → Informations légales</a>. À faire relire par un professionnel du droit avant le lancement.</p>
      <div className="adm-row">
        {list.map((p) => <button key={p.slug} className={d?.slug === p.slug ? 'btn' : 'btn ghost'} onClick={() => open(p.slug)}>{p.title}</button>)}
      </div>
      {detailEl}
      {d && <><h3>Historique des versions</h3>{versionsEl}</>}
      <h3>Matrice de consentement</h3>
      {consentsEl}
    </section>
  );
}

/* ---------------------------------------------------------------- Formats (étape B) */
// Le format dit « ce que c'est » (Vidéo, Cours, Récitation, Dessin animé…) ; la catégorie dit « de quoi ça parle ».
// Chaque format qui contient des contenus devient une rangée de la page Catalogue et un badge sur les vignettes.
const slugOf = (txt) => txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
function Formats() {
  const { call } = useApp();
  const [list, setList] = useState(null);
  const [add, setAdd] = useState({ nameFr: '', nameEn: '', nameAr: '' });
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => call('/formats/stats').then((r) => r.ok && setList(r.data)), [call]);
  useEffect(() => { load(); }, [load]);
  const done = (ok, text) => setMsg({ ok, text });
  const create = async (e) => {
    e.preventDefault();
    const slug = slugOf(add.nameFr);
    if (slug.length < 2) { done(false, 'Donnez un nom en français (lettres ou chiffres).'); return; }
    const r = await call('/formats', { method: 'POST', body: JSON.stringify({ slug, ...add }) });
    if (r.ok) { setAdd({ nameFr: '', nameEn: '', nameAr: '' }); done(true, `Format « ${r.data.nameFr} » ajouté.`); load(); } else done(false, r.data?.error || 'Erreur');
  };
  const save = async (e) => {
    e.preventDefault();
    const r = await call(`/formats/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ nameFr: editing.nameFr, nameEn: editing.nameEn, nameAr: editing.nameAr }) });
    if (r.ok) { setEditing(null); done(true, 'Format enregistré.'); load(); } else done(false, r.data?.error || 'Erreur');
  };
  const move = async (i, dir) => {
    const a = list[i]; const b = list[i + dir];
    if (!b) return;
    // On échange les positions des deux formats voisins (si elles sont égales, on les écarte).
    const pa = a.position === b.position ? a.position + dir : b.position;
    const r1 = await call(`/formats/${a.id}`, { method: 'PATCH', body: JSON.stringify({ position: pa }) });
    const r2 = await call(`/formats/${b.id}`, { method: 'PATCH', body: JSON.stringify({ position: a.position }) });
    if (r1.ok && r2.ok) load(); else done(false, 'Erreur');
  };
  const remove = async (f) => {
    if (!window.confirm(f.count > 0 ? `Supprimer « ${f.nameFr} » ? Ses ${f.count} contenu(s) resteront en ligne, mais sans format.` : `Supprimer le format « ${f.nameFr} » ?`)) return;
    const r = await call(`/formats/${f.id}`, { method: 'DELETE' });
    if (r.ok || r.status === 204) { done(true, `Format « ${f.nameFr} » supprimé.`); load(); } else done(false, r.data?.error || 'Erreur');
  };
  return (
    <section className="panel">
      <h2 className="panel-title">Formats</h2>
      <p className="meta">Le format dit ce qu'est le contenu (vidéo, cours, récitation, dessin animé…). Chaque format qui contient des contenus devient une rangée de la page Catalogue et un badge sur les vignettes. L'ordre ci-dessous est celui du Catalogue.</p>
      <form className="cat-add" onSubmit={create}>
        <input required maxLength={60} placeholder="Nom en français (ex. Documentaire)" value={add.nameFr} onChange={(e) => setAdd({ ...add, nameFr: e.target.value })} aria-label="Nom du format en français" />
        <input maxLength={60} placeholder="English name" value={add.nameEn} onChange={(e) => setAdd({ ...add, nameEn: e.target.value })} aria-label="Nom du format en anglais" />
        <input maxLength={60} dir="rtl" placeholder="الاسم بالعربية" value={add.nameAr} onChange={(e) => setAdd({ ...add, nameAr: e.target.value })} aria-label="Nom du format en arabe" />
        <button className="btn">+ Ajouter</button>
      </form>
      {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="status">{msg.text}</p>}
      {list === null && <p className="meta">…</p>}
      {list && (
        <ul className="cat-list">
          {list.map((f, i) => (
            <li key={f.id}>
              {editing?.id === f.id ? (
                <form className="cat-edit" onSubmit={save}>
                  <input autoFocus required maxLength={60} value={editing.nameFr} onChange={(e) => setEditing({ ...editing, nameFr: e.target.value })} aria-label="Nom en français" />
                  <input maxLength={60} value={editing.nameEn} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} aria-label="Nom en anglais" />
                  <input maxLength={60} dir="rtl" value={editing.nameAr} onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })} aria-label="Nom en arabe" />
                  <button className="btn">Enregistrer</button>
                  <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Annuler</button>
                </form>
              ) : (
                <>
                  <span className="cat-name"><b>{f.nameFr}</b><small className="meta">{f.nameEn || '—'} · {f.nameAr || '—'} · {f.count} contenu{f.count > 1 ? 's' : ''}</small></span>
                  <span className="cat-actions">
                    <button type="button" className="link u" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Monter ${f.nameFr}`}>↑</button>
                    <button type="button" className="link u" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Descendre ${f.nameFr}`}>↓</button>
                    <button type="button" className="link u" onClick={() => { setMsg(null); setEditing({ id: f.id, nameFr: f.nameFr, nameEn: f.nameEn, nameAr: f.nameAr }); }}>Renommer</button>
                    <button type="button" className="link u danger-link" onClick={() => remove(f)}>Supprimer</button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Intervenants */
// Présentation affichée sur la page publique de chaque chaîne (/chaines/…). Le nom vient des vidéos. Depuis l'étape C, l'édition courante se fait dans Studio → Chaînes (avec attribution du propriétaire) ; cet écran reste accessible par ?tab=speakers.
function Speakers() {
  const { call, skin } = useApp();
  const [pick, setPick] = useState(null);   // thème Premium : intervenant affiché dans « Profil de l'intervenant »
  const [list, setList] = useState(null);
  const [draft, setDraft] = useState({}); // slug → texte en cours
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => call('/admin/speakers').then((r) => r.ok && setList(r.data)), [call]);
  useEffect(() => { load(); }, [load]);
  const save = async (s) => {
    const r = await call(`/admin/speakers/${s.slug}`, { method: 'PUT', body: JSON.stringify({ bio: draft[s.slug] ?? s.bio }) });
    if (r.ok) { setMsg({ ok: true, text: `Présentation de « ${s.name} » enregistrée.` }); setDraft((d) => { const n = { ...d }; delete n[s.slug]; return n; }); load(); }
    else setMsg({ ok: false, text: r.data?.error || 'Erreur' });
  };
  if (skin === 'premium') {
    const all = list || [];
    const cur = all.find((x) => x.slug === pick) || all[0] || null;
    const val = cur ? (draft[cur.slug] ?? cur.bio ?? '') : '';
    return (
      <BmPage title="Intervenants" sub="Gérez les auteurs, conférenciers, voix et intervenants éditoriaux.">
        <BmMetrics cols="three" items={[
          { icon: 'users', label: 'Intervenants', value: list ? all.length : null },
          { icon: 'video', label: 'Vidéos rattachées', value: list ? all.reduce((a, x) => a + x.talks, 0) : null },
          { icon: 'check', tone: 'green', label: 'Avec présentation', value: list ? all.filter((x) => (x.bio || '').trim()).length : null },
        ]} />
        {msg && <p className={msg.ok ? '' : 'error'} role="status" style={{ color: msg.ok ? 'var(--green)' : undefined }}>{msg.text}</p>}
        <BmCols kind="speakers-layout">
          <BmPanel title="Annuaire des intervenants">
            <BmTable headers={['Intervenant', 'Vidéos', 'Présentation', 'Page publique']} empty="Aucun intervenant : renseignez le champ « Intervenant » dans vos vidéos."
              onRow={(i) => setPick(all[i].slug)}
              rows={all.map((x, i) => [
                <span key="n" className={bmc('table-user')} style={{ display: 'flex', gap: 10, alignItems: 'center' }}><BmUserpic name={x.name} i={i} /><b>{x.name}</b></span>,
                x.talks,
                <BmBadge key="b" tone={(x.bio || '').trim() ? 'green' : 'amber'}>{(x.bio || '').trim() ? 'Renseignée' : 'À rédiger'}</BmBadge>,
                <a key="a" href={`/chaines/${x.slug}`} target="_blank" rel="noreferrer" className={bmc('linkish')} onClick={(e) => e.stopPropagation()}>Voir la page →</a>,
              ])} />
          </BmPanel>
          <BmPanel title="Profil de l’intervenant">
            {cur ? (
              <div className={bmc('form')} style={{ padding: '4px 14px 14px' }}>
                <div className={bmc('person-head')}><BmUserpic name={cur.name} i={all.indexOf(cur)} /><h3>{cur.name}</h3><small>{cur.talks} vidéo{cur.talks > 1 ? 's' : ''}</small></div>
                <BmMeta items={[['Page publique', `/chaines/${cur.slug}`]]} />
                <label>Présentation
                  <textarea rows={6} maxLength={3000} value={val} placeholder="Présentation de l’intervenant…" onChange={(e) => setDraft({ ...draft, [cur.slug]: e.target.value })} />
                </label>
                <BmBtn disabled={val === (cur.bio || '')} onClick={() => save(cur)}>Enregistrer le profil</BmBtn>
              </div>
            ) : <p style={{ color: 'var(--muted)', padding: 14 }}>Aucun intervenant.</p>}
          </BmPanel>
        </BmCols>
      </BmPage>
    );
  }
  return (
    <section className="panel">
      <p className="meta">Chaque intervenant a sa page publique (<code>/chaines/nom</code>) avec sa présentation, ses vidéos et ses séries. Les noms viennent du champ « Intervenant » des vidéos : « Cheikh Hamza » et « cheikh hamza » forment une seule page. Une présentation courte (2 à 5 phrases) aide le référencement.</p>
      {msg && <p className={msg.ok ? 'ok-msg' : 'error'} role="status">{msg.text}</p>}
      {list && list.length === 0 && <p className="meta">Aucun intervenant : renseignez le champ « Intervenant » dans vos vidéos.</p>}
      <ul className="spk-admin">
        {(list || []).map((s) => {
          const val = draft[s.slug] ?? s.bio;
          return (
            <li key={s.slug}>
              <div className="spk-admin-head"><b>{s.name}</b><span className="meta">{s.talks} vidéo{s.talks > 1 ? 's' : ''} · <a href={`/chaines/${s.slug}`} target="_blank" rel="noreferrer">voir la page</a></span></div>
              <textarea rows={3} maxLength={3000} value={val} placeholder="Présentation de l’intervenant…" aria-label={`Présentation de ${s.name}`} onChange={(e) => setDraft({ ...draft, [s.slug]: e.target.value })} />
              <div className="panel-actions"><button className="btn" disabled={val === s.bio} onClick={() => save(s)}>Enregistrer</button></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------------- Journal des actions (étape 20) */
function AuditLog() {
  const { call } = useApp();
  const [days, setDays] = useState(30);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [d, setD] = useState(null);
  const LIMIT = 100;
  const qs = (extra = {}) => new URLSearchParams({ days, limit: LIMIT, offset: page * LIMIT, ...(role ? { role } : {}), ...(q.trim() ? { q: q.trim() } : {}), ...extra }).toString();
  useEffect(() => { let off = false; call(`/admin/audit?${qs()}`).then((r) => { if (!off && r.ok) setD(r.data); }); return () => { off = true; }; }, [call, days, role, q, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportCsv = async () => {
    const res = await fetch('/api/admin/audit?' + qs({ format: 'csv', offset: 0 }), { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } });
    if (!res.ok) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = 'journal-actions.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const { skin } = useApp();
  if (skin === 'premium') {
    const FIELDS = (
      <div className="bm-inline-tools">
        <label className="fld"><span>Période</span><select value={days} onChange={(e) => { setPage(0); setDays(Number(e.target.value)); }}>{[[1, '24 heures'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '1 an'], [730, '2 ans']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="fld"><span>Équipe</span><select value={role} onChange={(e) => { setPage(0); setRole(e.target.value); }}><option value="">Tous</option><option value="admin">Administrateurs</option><option value="moderator">Modérateurs</option></select></label>
        <label className="fld"><span>Recherche</span><input type="search" value={q} placeholder="Nom, action, identifiant…" onChange={(e) => { setPage(0); setQ(e.target.value); }} /></label>
      </div>
    );
    return (
      <BmPage title="Journal d’audit" sub="Qui a fait quoi : chaque modification faite par un administrateur ou un modérateur. Seuls les noms des champs modifiés sont conservés, jamais leurs valeurs."
        actions={<BmBtn primary={false} onClick={exportCsv}>Exporter (CSV)</BmBtn>}>
        <BmMetrics cols="three" items={d ? [
          { icon: 'clipboard', label: 'Actions sur la période', value: d.total },
          { icon: 'clock', label: 'Affichées', value: d.items.length, note: `page ${page + 1}` },
        ] : []} />
        <BmPanel title="Actions" extra={d ? `${d.total}` : ''}>
          {FIELDS}
          <BmTable empty="Aucune action sur cette période." headers={['Date', 'Qui', 'Action', 'Cible', 'Détail']}
            rows={(d?.items || []).map((r) => [
              fmtDT(r.at),
              <span key="w">{r.actorName}<br /><small>{ROLE_LABEL[r.actorRole] || r.actorRole}</small></span>,
              <code key="c">{r.method} {r.route}</code>,
              r.target,
              r.summary || (r.fields.length ? `Champs : ${r.fields.join(', ')}` : ''),
            ])} />
          {d && (
            <div className="bm-inline-tools" style={{ justifyContent: 'space-between' }}>
              <BmBtn primary={false} disabled={page === 0} onClick={() => setPage(page - 1)}>← Précédent</BmBtn>
              <span>{d.total} action(s) · page {page + 1}</span>
              <BmBtn primary={false} disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage(page + 1)}>Suivant →</BmBtn>
            </div>
          )}
        </BmPanel>
      </BmPage>
    );
  }
  return (
    <section>
      <p className="meta">Qui a fait quoi : chaque modification faite par un administrateur ou un modérateur. Seuls les noms des champs modifiés sont conservés, jamais leurs valeurs (mots de passe, clés…).</p>
      <div className="studio-tools">
        <label className="fld"><span>Période</span><select value={days} onChange={(e) => { setPage(0); setDays(Number(e.target.value)); }}>{[[1, '24 heures'], [7, '7 jours'], [30, '30 jours'], [90, '90 jours'], [365, '1 an'], [730, '2 ans']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="fld"><span>Équipe</span><select value={role} onChange={(e) => { setPage(0); setRole(e.target.value); }}><option value="">Tous</option><option value="admin">Administrateurs</option><option value="moderator">Modérateurs</option></select></label>
        <label className="fld"><span>Recherche</span><input type="search" value={q} placeholder="Nom, action, identifiant…" onChange={(e) => { setPage(0); setQ(e.target.value); }} /></label>
        <button type="button" className="btn ghost" onClick={exportCsv}>Exporter (CSV)</button>
      </div>
      {d && d.items.length === 0 && <p className="meta">Aucune action sur cette période.</p>}
      {d && d.items.length > 0 && (
        <div className="studio-table-wrap">
          <table className="studio-table">
            <thead><tr><th>Date</th><th>Qui</th><th>Action</th><th>Cible</th><th>Détail</th></tr></thead>
            <tbody>
              {d.items.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{fmtDT(r.at)}</td>
                  <td>{r.actorName}<br /><small className="muted">{ROLE_LABEL[r.actorRole] || r.actorRole}</small></td>
                  <td><code>{r.method} {r.route}</code></td>
                  <td className="muted">{r.target}</td>
                  <td>{r.summary || (r.fields.length ? `Champs : ${r.fields.join(', ')}` : '')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d && (
        <div className="panel-actions">
          <button type="button" className="btn ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>← Précédent</button>
          <span className="meta small">{d.total} action(s) · page {page + 1}</span>
          <button type="button" className="btn ghost" disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage(page + 1)}>Suivant →</button>
        </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Fonctions (étape A) */
// Un interrupteur par fonction du site. Une fonction coupée disparaît du menu et des pages, et l'API refuse ses routes ;
// les données ne sont jamais supprimées : on peut rallumer à tout moment.
function FeaturesAdmin() {
  const { call, skin } = useApp();
  const router = useRouter();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [sub, setSub] = useState('catalog');
  const [hist, setHist] = useState(null);
  useEffect(() => { call('/admin/features').then((r) => r.ok && setD(r.data)); }, [call]);
  useEffect(() => { if (sub === 'history') call('/admin/features/history').then((r) => r.ok && setHist(r.data.items)); }, [sub, call, d]);
  if (!d) return <p className="meta">Chargement…</p>;
  const byId = Object.fromEntries(d.features.map((x) => [x.id, x]));
  // Fonctions allumées qui comptent sur la fonction f (pour prévenir avant de la couper).
  const dependents = (f) => d.features.filter((x) => x.enabled && x.needs.some((n) => n.id === f.id));
  const flip = async (f) => {
    const deps = f.enabled ? dependents(f) : [];
    if (deps.length && !window.confirm(`Couper « ${f.label} » touche : ${deps.map((x) => x.label).join(', ')}. Continuer ?`)) return;
    if (f.id === 'maintenance' && !f.enabled && !window.confirm('Activer la maintenance ? Les visiteurs et les membres verront une page d\'attente. Vous gardez l\'accès en étant connecté comme administrateur.')) return;
    setBusy(f.id); setMsg('');
    const r = await call('/admin/features', { method: 'PUT', body: JSON.stringify({ values: { [f.id]: !f.enabled } }) });
    setBusy('');
    if (r.ok) { setD(r.data); router.refresh(); setMsg(`${f.label} : ${!f.enabled ? 'activée' : 'désactivée'}.`); } else setMsg(r.data?.error || 'Échec de l\'enregistrement');
  };
  const active = d.features.find((f) => f.id === 'maintenance')?.enabled;
  if (skin === 'premium') {
    const on = d.features.filter((f) => f.enabled).length;
    return (
      <BmPage title="Fonctions de la plateforme" sub="Chaque fonction se coupe ou se rallume ici, sans toucher au code. Les données sont conservées ; les changements sont immédiats et inscrits au journal.">
        <BmMetrics cols="three" items={[
          { icon: 'toggle', label: 'Fonctions disponibles', value: d.features.length },
          { icon: 'check', tone: 'green', label: 'Activées', value: on },
          { icon: 'clock', tone: 'amber', label: 'Désactivées', value: d.features.length - on },
        ]} />
        {msg && <p className="ft-msg" role="status" aria-live="polite">{msg}</p>}
        <BmTabs names={[['catalog', 'Catalogue'], ['ext', 'Extensions'], ['deps', 'Dépendances'], ['history', 'Historique']]} value={sub} onChange={setSub} />
        {sub === 'ext' && <ExtPacksPanel />}
        {sub === 'deps' && (
          <BmPanel title="Dépendances entre fonctions" extra={`${d.features.filter((x) => x.needs.length).length}`}>
            <div style={{ padding: '0 14px 14px', display: 'grid', gap: 10 }}>
              <BmHint>« Exige » : sans l’autre fonction, celle-ci ne fait plus rien. « Utilise » : elle marche encore, mais sans cette partie. Liste relevée dans le code, fonction par fonction.</BmHint>
              <BmTable headers={['Fonction', 'Dépend de', 'Lien', 'Effet si l’autre est coupée', 'État']} empty="Aucune dépendance."
                rows={d.features.flatMap((f) => f.needs.map((n) => {
                  const o = byId[n.id];
                  const off = f.enabled && o && !o.enabled;
                  return [<b key="a">{f.label}</b>, o ? o.label : n.id, <BmBadge key="k" tone={n.kind === 'requires' ? 'amber' : 'blue'}>{n.kind === 'requires' ? 'Exige' : 'Utilise'}</BmBadge>, n.why.replace(/ \([^)]*\.js\)\.?$/, '.'),
                    <BmBadge key="s" tone={off ? (n.kind === 'requires' ? 'red' : 'amber') : 'green'}>{off ? (n.kind === 'requires' ? 'Bloquée' : 'Partielle') : 'OK'}</BmBadge>];
                }))} />
            </div>
          </BmPanel>
        )}
        {sub === 'history' && (
          <BmPanel title="Historique des changements" extra={hist ? `${hist.length}` : ''}>
            <div style={{ padding: '0 14px 14px' }}>
              <BmTable headers={['Quand · qui', 'Changement']} empty={hist ? 'Aucun changement enregistré.' : 'Chargement…'}
                rows={(hist || []).map((h) => [<span key="w">{new Date(h.at).toLocaleString('fr-FR')}<br /><small>{(h.actorName || '').replace(/\s*<[^>]*>$/, '')}</small></span>, <span key="c" style={{ whiteSpace: 'normal' }}>{h.summary.replace(/^Fonctions : /, '')}</span>])} />
            </div>
          </BmPanel>
        )}
        {sub === 'catalog' && <BmCols kind="two-main">
          <BmPanel title="Catalogue des fonctionnalités" extra={`${d.features.length}`}>
            {d.groups.map((g) => {
              const list = d.features.filter((f) => f.group === g.id);
              if (!list.length) return null;
              return (
                <div key={g.id} style={{ padding: '4px 14px 10px' }}>
                  <BmOverline>{g.label.toUpperCase()}</BmOverline>
                  <div className={bmc('ax-feature-toggles')}>
                    {list.map((f) => (
                      <div key={f.id} className={bmc('ax-feature-toggle')}>
                        <span className={bmc('ax-icon')}><BmI name="layers" size={17} /></span>
                        <div><b>{f.label}</b><small>{f.hint}</small></div>
                        <BmSwitch on={f.enabled} disabled={busy === f.id} label={f.label} onChange={() => flip(f)} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </BmPanel>
          <BmPanel title="Dépendances & précautions">
            <div style={{ padding: '0 14px 14px', display: 'grid', gap: 10 }}>
              {active && <p className="ft-alert" role="alert">Mode maintenance actif : les visiteurs et les membres voient une page d’attente.</p>}
              <BmHint>Un changement de fonction doit être vérifié sur le site, l’application mobile et la télé. Couper une fonction ne supprime aucune donnée.</BmHint>
              <BmHint>Les modules (Admin → Modules) ont leur propre interrupteur ; certains sont liés à une fonction d’ici.</BmHint>
            </div>
          </BmPanel>
        </BmCols>}
      </BmPage>
    );
  }
  return (
    <section className="ft-admin">
      <p className="meta">Chaque fonction se coupe ou se rallume ici, sans toucher au code. Les données sont conservées. Les changements sont appliqués tout de suite et inscrits au journal des actions.</p>
      {active && <p className="ft-alert" role="alert">Mode maintenance actif : les visiteurs et les membres voient une page d'attente.</p>}
      <p className="ft-msg" role="status" aria-live="polite">{msg}</p>
      <div className="ft-grid">
        {d.groups.map((g) => {
          const list = d.features.filter((f) => f.group === g.id);
          if (!list.length) return null;
          return (
            <section key={g.id} className="ft-group" aria-labelledby={`ft-${g.id}`}>
              <h2 id={`ft-${g.id}`}>{g.label}</h2>
              {list.map((f) => (
                <div key={f.id} className="ft-row">
                  <div className="ft-text"><b id={`ft-l-${f.id}`}>{f.label}</b><span className="meta small">{f.hint}</span></div>
                  <button type="button" role="switch" aria-checked={f.enabled} aria-labelledby={`ft-l-${f.id}`} disabled={busy === f.id}
                    className={`ft-switch${f.enabled ? ' on' : ''}${f.alert ? ' warn' : ''}`} onClick={() => flip(f)}><span className="ft-knob" aria-hidden="true" /></button>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <ExtPacksPanel />
    </section>
  );
}

/* ---------------------------------------------------------------- Écran d'un module (étape M3b) */
// Chargé à la demande : le code de l'écran reste dans le dossier du module (web/modules/<id>/).
const lazyScreens = new Map();
function ModuleTab({ load }) {
  let Screen = lazyScreens.get(load);
  if (!Screen) { Screen = lazy(load); lazyScreens.set(load, Screen); }
  return <Suspense fallback={<p className="meta" role="status">Chargement…</p>}><Screen /></Suspense>;
}

// Écrans recomposés d'après la maquette (thème Premium) : ils dessinent eux-mêmes leur titre.
const PM_OWN_HEADING = ['dashboard', 'users', 'categories', 'speakers', 'watch', 'stats', 'finance', 'revenue', 'kids', 'quran', 'athkar', 'ramadan', 'seasons', 'friday', 'ads', 'experiments', 'gifts', 'sales', 'referral', 'regions', 'lifecycle', 'menus', 'pages', 'features', 'legal', 'modules', 'texts', 'appearance', 'health', 'errors', 'ask', 'audit', 'settings'];
const SUBTITLE = { dashboard: 'Pilotez la plateforme en temps réel', users: 'Membres, familles, organisateurs et abonnements' };

/* ---------------------------------------------------------------- Page */
export default function Admin() {
  const { user, ready, skin } = useApp();
  const params = useSearchParams();
  const tab = params.get('tab') || 'dashboard';
  if (!ready || !user) return null;
  if (user.role !== 'admin') return <main className="studio-page"><p>Cette page est réservée aux administrateurs.</p></main>;
  // Les sections se choisissent dans le menu latéral (Administration).
  const titles = { dashboard: 'Tableau de bord', users: 'Utilisateurs', settings: 'Paramètres', features: 'Fonctions', modules: 'Modules', appearance: 'Apparence', texts: 'Textes', pages: 'Pages', legal: 'Pages légales', categories: 'Catégories et formats', speakers: 'Intervenants', audit: "Journal des actions", watch: 'Veille', autogen: 'Quiz et actions', ads: 'Publicités', experiments: 'Tests A/B', menus: 'Menus', health: 'Santé du serveur', errors: 'Erreurs', referral: 'Parrainages', regions: 'Tarifs par pays', sales: 'Ventes à l\'unité', finance: 'Revenus & abonnements', kids: 'Kids & familles', seasons: 'Saisons', friday: 'Vendredi', athkar: 'Adhkar', ramadan: 'Circuit de Ramadan', quran: 'Coran', ask: 'Questions IA', lifecycle: 'E-mails de cycle de vie' };
  const moduleTab = MODULE_ADMIN_TABS.find((m) => m.tab === tab) || null; // écran fourni par un module (cartes cadeaux, rémunération, statistiques…)
  return (
    <main className="admin studio-page">
      {!(skin === 'premium' && PM_OWN_HEADING.includes(tab)) && <h1 className="studio-title">{moduleTab ? moduleTab.title : (skin === 'premium' && tab === 'dashboard') ? "Vue d'ensemble" : titles[tab] || titles.dashboard}</h1>}
      {skin === 'premium' && !PM_OWN_HEADING.includes(tab) && SUBTITLE[tab || 'dashboard'] && <p className="bo-sub">{SUBTITLE[tab || 'dashboard']}</p>}
      <Suspense fallback={<p className="meta" role="status">Chargement…</p>}>
        {(tab === 'dashboard' || (!titles[tab] && !moduleTab)) && (skin === 'premium' ? <AdminDashboardPm /> : <Dashboard />)}
        {tab === 'users' && <Users me={user.id} />}
        {tab === 'features' && <FeaturesAdmin />}
        {tab === 'modules' && <ModulesAdmin />}
        {tab === 'appearance' && <AppearanceAdmin />}
        {tab === 'texts' && <TextsAdmin />}
        {tab === 'pages' && <PagesAdmin />}
        {tab === 'settings' && <Settings />}
        {tab === 'legal' && <LegalPages />}
        {tab === 'categories' && (skin === 'premium'
          ? <Suspense fallback={<p className="meta">…</p>}><CategoriesAdmin formatsSlot={<Formats />} /></Suspense>
          : <><Suspense fallback={<p className="meta">…</p>}><CategoriesAdmin /></Suspense><Formats /></>)}
        {tab === 'speakers' && <Speakers />}
        {tab === 'audit' && <AuditLog />}
        {tab === 'watch' && <WatchAdmin />}
        {tab === 'autogen' && <AiAutoAdmin />}
        {tab === 'ads' && <AdsAdmin />}
        {tab === 'experiments' && <ExperimentsAdmin />}
        {tab === 'menus' && <MenusAdmin />}
        {tab === 'health' && <HealthAdmin />}
        {tab === 'errors' && <ErrorsAdmin />}
        {tab === 'ask' && <AskAdmin />}
        {tab === 'referral' && <ReferralAdmin />}
        {tab === 'seasons' && <SeasonsAdmin />}
        {tab === 'friday' && <FridayAdmin />}
        {tab === 'athkar' && <AthkarAdmin />}
        {tab === 'ramadan' && <RamadanAdmin />}
        {tab === 'quran' && <QuranAdmin />}
        {tab === 'regions' && <PricingRegionsAdmin />}
        {tab === 'sales' && <SalesAdmin />}
        {tab === 'finance' && <FinanceAdmin />}
        {tab === 'kids' && <KidsAdmin />}
        {tab === 'lifecycle' && <LifecycleAdmin />}
      </Suspense>
      {moduleTab && <ModuleTab key={moduleTab.tab} load={moduleTab.load} />}
    </main>
  );
}
