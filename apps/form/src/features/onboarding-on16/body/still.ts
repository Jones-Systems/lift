// Pictures of the same person, drawn by this folder's own renderer, for screens that cannot show live 3D.
import type { PersonMove, Scene } from './contract';

const STILLS: Record<string, readonly number[]> = {
  stand: [require('./stills/stand.webp')], 'stand+': [require('./stills/stand-easier.webp')],
  rise: [require('./stills/rise-0.webp'), require('./stills/rise-1.webp')],
  'rise+': [require('./stills/rise-easier-0.webp'), require('./stills/rise-easier-1.webp')],
  balance: [require('./stills/balance.webp')],
  'balance+': [require('./stills/balance-easier.webp')],
  reach: [require('./stills/reach-0.webp'), require('./stills/reach-1.webp')],
  'reach+': [require('./stills/reach-easier-0.webp'), require('./stills/reach-easier-1.webp')],
  hinge: [require('./stills/hinge.webp')], press: [require('./stills/press.webp')], 'press+': [require('./stills/press-easier.webp')], row: [require('./stills/row.webp')],
  heel: [require('./stills/heel.webp')], carry: [require('./stills/carry.webp')], curl: [require('./stills/curl.webp')],
};
/** The picture closest to what was asked for. A movement that would repeat shows its far end. */
export function stillOf(move: PersonMove, easier = false, at = 1, load?: boolean, scene: Scene = {}): number {
  void load; void scene;
  const list = STILLS[easier ? `${move}+` : move] ?? STILLS[move]; return list[at < 0.5 ? 0 : list.length - 1];
}
