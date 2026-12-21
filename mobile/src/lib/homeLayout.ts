// Agencement de l'accueil « Premium », identique au site (web/components/premium/PmHomeSections.js). Fonctions pures (testées).

/** Une rangée sur deux (la 2e, la 4e…) est en affiches verticales 2:3, les autres en vignettes 16:9. */
export const isTallRow = (index: number): boolean => index % 2 === 1;

export type Insert = 'spot1' | 'shorts' | 'spot2';
export type FeedItem<T> = { kind: 'row'; row: T; index: number } | { kind: 'insert'; insert: Insert };

/** Rangées avec, après la 4e, la 7e puis la 10e : 1re sélection, Shorts, 2e sélection. Ce qui n'a pas trouvé place suit à la fin. */
export function homeFeed<T>(rows: T[], inserts: Insert[]): FeedItem<T>[] {
  const out: FeedItem<T>[] = [];
  let used = 0;
  rows.forEach((row, index) => {
    out.push({ kind: 'row', row, index });
    if (index >= 3 && (index - 3) % 3 === 0 && used < inserts.length) out.push({ kind: 'insert', insert: inserts[used++] });
  });
  while (used < inserts.length) out.push({ kind: 'insert', insert: inserts[used++] });
  return out;
}

/** Largeurs des vignettes sur téléphone et tablette, aux proportions du site (390 px : 258 en 16:9, 150 en 2:3). */
export const premiumWideWidth = (screen: number): number => Math.round(Math.min(312, Math.max(200, screen * 0.66)));
export const premiumTallWidth = (screen: number): number => Math.round(Math.min(205, Math.max(120, screen * 0.385)));
