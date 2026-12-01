// Mejliss Kids : illustration d'entrée d'une rubrique (livraison ChatGPT du 01/12). Style choisi par le serveur selon l'âge (enfantin ou réaliste).
// L'image est décorative (alt vide) : le titre de la rubrique reste le texte lu par les lecteurs d'écran.
const NAMES = ['quiz', 'defis_du_mois', 'jeux_en_famille', 'grand_voyage'];
export default function KidEntryArt({ art, name }) {
  if (!NAMES.includes(name) || (art !== 'enfantin' && art !== 'realiste')) return null;
  return <img className="kd-entry" src={`/kids/img/${art}/entree-${name}.webp`} alt="" loading="lazy" decoding="async" />;
}
