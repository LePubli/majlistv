// Logo selon le thème : bleu avec « Premium » (comme le site et la TV), doré sinon.
import { currentSkin } from './theme';

export const emblem = () => (currentSkin() === 'premium' ? require('../../assets/brand/emblem-bleu.png') : require('../../assets/brand/emblem.png'));
export const wordmark = () => (currentSkin() === 'premium' ? require('../../assets/brand/wordmark-bleu.png') : require('../../assets/brand/wordmark.png'));
