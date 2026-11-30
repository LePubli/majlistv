// Mejliss Kids, Jardin de la foi (étapes 5 et 6) : logique d'affichage pure, partagée avec les tests.
// Décors : web/public/kids/jardin/<style>/ (livraison V13 de ChatGPT). Plante : toile 1024×1024, pied à (50 %, 90 %).

export const STAGES = 6;
export const STYLES = ['enfantin', 'realiste'];
const base = (style) => `/kids/jardin/${STYLES.includes(style) ? style : 'enfantin'}`;

// Images d'une plante « assoiffée » : pas encore livrées (demandées à ChatGPT). Tant qu'elles manquent, la plante du stade atteint
// est affichée un peu ternie (filtre CSS). Mettre à true quand les fichiers plante-assoiffee-stade-N.webp sont dans le dossier.
export const THIRSTY_IMAGES = false;

export function plantSrc(style, stage, thirsty = false) {
  const s = Math.min(STAGES, Math.max(1, Number(stage) || 1));
  return `${base(style)}/${thirsty && THIRSTY_IMAGES ? 'plante-assoiffee' : 'plante-a'}-stade-${s}.webp`;
}
export const soilSrc = (style) => `${base(style)}/emplacement-terre-alpha.webp`;
export const bgSrc = (style, portrait) => `${base(style)}/jardin-fond-${portrait ? 'mobile' : 'large'}.webp`;

/** Message montré à l'enfant (clé de texte) : soif, plafond du jour, pleine floraison ou croissance. Jamais de chiffre de points. */
export function gardenMessage(g) {
  if (!g) return null;
  if (g.thirsty) return 'kgThirsty';
  if (g.full) return 'kgFull';
  if (g.stage >= STAGES) return 'kgBloom';
  return 'kgGrow';
}

/**
 * Emplacements des plantes du jardin de la famille, sans chevauchement (repris du démonstrateur V13 de ChatGPT) :
 * 12 plantes au plus par vue, puis des pages. Positions en pourcentages : x = centre, y = pied, h = hauteur de la toile
 * (en % de la hauteur de la scène). L'ordre suit la liste reçue du serveur (ordre de création des profils, stable).
 */
export const PER_PAGE = 12;
export function gardenLayout(total, { portrait = false, page = 0 } = {}) {
  const n = Math.max(1, Math.trunc(total) || 1);
  const pages = Math.ceil(n / PER_PAGE);
  const pg = Math.max(0, Math.min(pages - 1, Math.trunc(page) || 0));
  const begin = pg * PER_PAGE;
  const visible = Math.min(PER_PAGE, n - begin);
  let rows; let columns; let h; let ys; let xMin; let xMax;
  if (portrait) {
    if (visible === 1) { rows = 1; columns = 1; h = 33; ys = [74]; xMin = xMax = 50; }
    else if (visible === 2) { rows = 1; columns = 2; h = 24; ys = [74]; xMin = 28; xMax = 72; }
    else if (visible <= 4) { rows = 2; columns = 2; h = 19; ys = [54, 80]; xMin = 29; xMax = 71; }
    else if (visible <= 6) { rows = 2; columns = 3; h = 15; ys = [54, 80]; xMin = 21; xMax = 79; }
    else { rows = 4; columns = 3; h = 10.5; ys = [44, 57, 70, 83]; xMin = 21; xMax = 79; }
  } else if (visible === 1) { rows = 1; columns = 1; h = 39; ys = [82]; xMin = xMax = 50; }
  else if (visible <= 3) { rows = 1; columns = visible; h = 27; ys = [82]; xMin = visible === 2 ? 33 : 26; xMax = visible === 2 ? 67 : 74; }
  else if (visible <= 6) { rows = 2; columns = 3; h = 21; ys = [60, 86]; xMin = 30; xMax = 70; }
  else { rows = 3; columns = 4; h = 14; ys = [56, 71, 87]; xMin = 26; xMax = 74; }
  const slots = [];
  let taken = 0;
  for (let r = 0; r < rows; r += 1) {
    const cols = Math.min(columns, Math.ceil((visible - taken) / (rows - r)));
    for (let c = 0; c < cols; c += 1) {
      slots.push({ index: begin + taken, x: cols === 1 ? 50 : xMin + ((xMax - xMin) * c) / (cols - 1), y: ys[r], h });
      taken += 1;
    }
  }
  return { page: pg, pages, slots };
}

/** Deux boîtes de plantes se chevauchent-elles ? (largeur = hauteur, en % ; la scène a le rapport largeur / hauteur « ratio »). */
export function overlaps(a, b, ratio) {
  const wa = a.h / ratio; const wb = b.h / ratio;
  const ax = [a.x - wa / 2, a.x + wa / 2]; const bx = [b.x - wb / 2, b.x + wb / 2];
  const ay = [a.y - a.h * 0.9, a.y + a.h * 0.1]; const by = [b.y - b.h * 0.9, b.y + b.h * 0.1];
  return ax[0] < bx[1] && bx[0] < ax[1] && ay[0] < by[1] && by[0] < ay[1];
}
