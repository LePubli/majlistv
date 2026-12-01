// Jeux en famille (Kids, étape 9) : types de l'API et construction du paquet de cartes (identique au site, web/lib/games.js).
// Une carte « simple » a un recto (action, affirmation, indices…) et un verso caché jusqu'à « Voir la réponse » (réponse, explication).
// Les scènes d'une même histoire (histoire en désordre) forment UNE carte : recto = scènes mélangées, verso = bon ordre.
export type GameCard = { id: string; group: string | null; fields: Record<string, unknown> };
export type GameHead = { id: string; lang: string; fallback: boolean; title: string; players: string; duration: string; materials: string[]; rules: string[]; cards?: number; played?: boolean };
export type GameFull = Omit<GameHead, 'cards'> & { cards: GameCard[] };
export type DeckLine = { k: string; v: string };
export type DeckUnit = { id: string; title: string; front: DeckLine[]; back: DeckLine[] };

const BACK = ['reponse', 'explication', 'solution_ordre'];
const SKIP = ['titre_histoire'];
const text = (v: unknown): string => (Array.isArray(v) ? v.map(String).join(' · ') : v == null ? '' : String(v));

/** Mélange déterministe (graine = texte) pour que l'ordre des scènes ne change pas à chaque affichage. */
export function seeded<T>(a: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

export function buildDeck(cards: GameCard[]): DeckUnit[] {
  const units: DeckUnit[] = [];
  const seen = new Set<string>();
  for (const c of cards) {
    if (c.group) {
      if (seen.has(c.group)) continue;
      seen.add(c.group);
      const scenes = cards.filter((x) => x.group === c.group);
      const title = text(scenes[0].fields.titre_histoire);
      const shuffled = seeded(scenes, c.group);
      const sorted = [...scenes].sort((a, b) => Number(a.fields.solution_ordre) - Number(b.fields.solution_ordre));
      units.push({
        id: c.group, title,
        front: shuffled.map((s, i) => ({ k: String.fromCharCode(65 + i), v: text(s.fields.scene) })),
        back: sorted.map((s, i) => ({ k: String(i + 1), v: `${String.fromCharCode(65 + shuffled.indexOf(s))} : ${text(s.fields.scene)}` })),
      });
      continue;
    }
    const front: DeckLine[] = [], back: DeckLine[] = [];
    for (const [k, v] of Object.entries(c.fields)) {
      if (SKIP.includes(k) || text(v) === '') continue;
      (BACK.includes(k) ? back : front).push({ k, v: text(v) });
    }
    units.push({ id: c.id, title: '', front, back });
  }
  return units;
}
