// Jeux en famille (Kids, étape 9) : construction du paquet de cartes (identique à mobile/src/lib/games.ts, testée côté mobile).
const BACK = ['reponse', 'explication', 'solution_ordre'];
const SKIP = ['titre_histoire'];
const text = (v) => (Array.isArray(v) ? v.map(String).join(' · ') : v == null ? '' : String(v));

// Mélange déterministe (graine = texte) pour que l'ordre des scènes ne change pas à chaque affichage.
export function seeded(a, seed) {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

export function buildDeck(cards) {
  const units = [];
  const seen = new Set();
  for (const c of cards) {
    if (c.group) {
      if (seen.has(c.group)) continue;
      seen.add(c.group);
      const scenes = cards.filter((x) => x.group === c.group);
      const shuffled = seeded(scenes, c.group);
      const sorted = [...scenes].sort((a, b) => Number(a.fields.solution_ordre) - Number(b.fields.solution_ordre));
      units.push({
        id: c.group, title: text(scenes[0].fields.titre_histoire),
        front: shuffled.map((s, i) => ({ k: String.fromCharCode(65 + i), v: text(s.fields.scene) })),
        back: sorted.map((s, i) => ({ k: String(i + 1), v: `${String.fromCharCode(65 + shuffled.indexOf(s))} : ${text(s.fields.scene)}` })),
      });
      continue;
    }
    const front = [], back = [];
    for (const [k, v] of Object.entries(c.fields)) {
      if (SKIP.includes(k) || text(v) === '') continue;
      (BACK.includes(k) ? back : front).push({ k, v: text(v) });
    }
    units.push({ id: c.id, title: '', front, back });
  }
  return units;
}
