// Mejliss Kids, Jardin de la foi (étapes 5 et 6) : logique d'affichage pure (testée avec Node), identique à web/lib/garden.js.
// Les images sont celles du site (https://<site>/kids/jardin/<style>/…) : une mise à jour des décors ne demande pas de nouvelle application.

export type Garden = {
  style: 'enfantin' | 'realiste'; stage: number; thirsty: boolean; full: boolean;
  family: { id: string; name: string; avatar: string; stage: number; thirsty: boolean; me: boolean }[];
};
export const STAGES = 6;
export const THIRSTY_IMAGES = true; // images « plante assoiffée » livrées par ChatGPT le 01/12 (12 fichiers, deux styles)

const dir = (site: string, style: string) => `${site.replace(/\/+$/, '')}/kids/jardin/${style === 'realiste' ? 'realiste' : 'enfantin'}`;
export function plantUrl(site: string, style: string, stage: number, thirsty = false): string {
  const s = Math.min(STAGES, Math.max(1, Math.trunc(stage) || 1));
  return `${dir(site, style)}/${thirsty && THIRSTY_IMAGES ? 'plante-assoiffee' : 'plante-a'}-stade-${s}.webp`;
}
export const soilUrl = (site: string, style: string) => `${dir(site, style)}/emplacement-terre-alpha.webp`;
export const bgUrl = (site: string, style: string, portrait: boolean) => `${dir(site, style)}/jardin-fond-${portrait ? 'mobile' : 'large'}.webp`;

export type MsgKey = 'kgThirsty' | 'kgFull' | 'kgBloom' | 'kgGrow';
export function gardenMessage(g: Pick<Garden, 'thirsty' | 'full' | 'stage'>): MsgKey {
  if (g.thirsty) return 'kgThirsty';
  if (g.full) return 'kgFull';
  if (g.stage >= STAGES) return 'kgBloom';
  return 'kgGrow';
}

export const PER_PAGE = 12;
export type Slot = { index: number; x: number; y: number; h: number };
/** Emplacements des plantes du jardin de la famille (sans chevauchement, 12 par vue puis des pages). x, y (pied), h en %. */
export function gardenLayout(total: number, { portrait = false, page = 0 }: { portrait?: boolean; page?: number } = {}): { page: number; pages: number; slots: Slot[] } {
  const n = Math.max(1, Math.trunc(total) || 1);
  const pages = Math.ceil(n / PER_PAGE);
  const pg = Math.max(0, Math.min(pages - 1, Math.trunc(page) || 0));
  const begin = pg * PER_PAGE;
  const visible = Math.min(PER_PAGE, n - begin);
  let rows: number; let columns: number; let h: number; let ys: number[]; let xMin: number; let xMax: number;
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
  const slots: Slot[] = [];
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
