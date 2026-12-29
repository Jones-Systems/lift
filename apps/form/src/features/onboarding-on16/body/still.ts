// Pictures of the same people, drawn by this folder's own renderer, for screens that cannot show live 3D. Each is named
// after what it shows, so a picture never shows something else than the words.
import type { PersonProps } from './contract';
import { loaded } from './load';

const STILLS: Record<string, readonly number[]> = {
  'one-rise-chair': [require('./stills/one-rise-chair-0.webp'), require('./stills/one-rise-chair-1.webp')],
  'one-reach': [require('./stills/one-reach-0.webp'), require('./stills/one-reach-1.webp'), require('./stills/one-reach-2.webp'), require('./stills/one-reach-3.webp')],
  'one-balance-counter': [require('./stills/one-balance-counter.webp')],
  'one-balance-wall': [require('./stills/one-balance-wall.webp')],
  'one-balance-rail': [require('./stills/one-balance-rail.webp')],
  'one-rise-easier-chair': [require('./stills/one-rise-easier-chair-0.webp'), require('./stills/one-rise-easier-chair-1.webp')],
  'one-reach-easier-chair': [require('./stills/one-reach-easier-chair-0.webp'), require('./stills/one-reach-easier-chair-1.webp'), require('./stills/one-reach-easier-chair-2.webp'), require('./stills/one-reach-easier-chair-3.webp')],
  'one-balance-easier-counter': [require('./stills/one-balance-easier-counter.webp')],
  'one-balance-easier-wall': [require('./stills/one-balance-easier-wall.webp')],
  'one-balance-easier-rail': [require('./stills/one-balance-easier-rail.webp')],
  'one-stand': [require('./stills/one-stand.webp')],
  'two-stand': [require('./stills/two-stand.webp')],
  'three-stand': [require('./stills/three-stand.webp')],
  'two-rise-chair': [require('./stills/two-rise-chair.webp')],
  'two-rise-cushion': [require('./stills/two-rise-cushion.webp')],
  'two-rise-bed': [require('./stills/two-rise-bed.webp')],
  'two-rise-box': [require('./stills/two-rise-box.webp')],
  'two-rise-easier-chair': [require('./stills/two-rise-easier-chair.webp')],
  'two-rise-easier-cushion': [require('./stills/two-rise-easier-cushion.webp')],
  'two-rise-easier-bed': [require('./stills/two-rise-easier-bed.webp')],
  'two-rise-easier-box': [require('./stills/two-rise-easier-box.webp')],
  'two-press-counter': [require('./stills/two-press-counter.webp')],
  'two-press-rail': [require('./stills/two-press-rail.webp')],
  'two-press-table': [require('./stills/two-press-table.webp')],
  'two-press-wall': [require('./stills/two-press-wall.webp')],
  'two-heel-counter': [require('./stills/two-heel-counter.webp')],
  'two-stand-easier-counter': [require('./stills/two-stand-easier-counter.webp')],
  'two-carry-easier-counter': [require('./stills/two-carry-easier-counter.webp')],
  'two-balance-counter': [require('./stills/two-balance-counter.webp')],
  'two-balance-easier-counter': [require('./stills/two-balance-easier-counter.webp')],
  'two-heel-rail': [require('./stills/two-heel-rail.webp')],
  'two-stand-easier-rail': [require('./stills/two-stand-easier-rail.webp')],
  'two-carry-easier-rail': [require('./stills/two-carry-easier-rail.webp')],
  'two-balance-rail': [require('./stills/two-balance-rail.webp')],
  'two-balance-easier-rail': [require('./stills/two-balance-easier-rail.webp')],
  'two-heel-wall': [require('./stills/two-heel-wall.webp')],
  'two-stand-easier-wall': [require('./stills/two-stand-easier-wall.webp')],
  'two-carry-easier-wall': [require('./stills/two-carry-easier-wall.webp')],
  'two-balance-wall': [require('./stills/two-balance-wall.webp')],
  'two-balance-easier-wall': [require('./stills/two-balance-easier-wall.webp')],
  'two-row': [require('./stills/two-row.webp')],
  'two-curl': [require('./stills/two-curl.webp')],
  'two-hinge': [require('./stills/two-hinge.webp')],
  'two-carry': [require('./stills/two-carry.webp')],
  'two-reach': [require('./stills/two-reach.webp')],
  'two-row-load': [require('./stills/two-row-load.webp')],
  'two-curl-load': [require('./stills/two-curl-load.webp')],
  'two-hinge-load': [require('./stills/two-hinge-load.webp')],
  'two-carry-load': [require('./stills/two-carry-load.webp')],
  'two-reach-load': [require('./stills/two-reach-load.webp')],
  'two-reach-low': [require('./stills/two-reach-low.webp')],
  'two-reach-easier-low-chair': [require('./stills/two-reach-easier-low-chair.webp')],
  'two-reach-easier-low-bed': [require('./stills/two-reach-easier-low-bed.webp')],
  'two-reach-easier-low-box': [require('./stills/two-reach-easier-low-box.webp')],
};
type Asked = Pick<PersonProps, 'move' | 'at' | 'easier' | 'load' | 'scene' | 'person'>;
/** What a picture of this would be called: the movement, its version, and what it stands on, sits on or touches. */
function nameOf({ move, easier, load, scene }: Asked): string {
  const { seat, support, low } = scene ?? {}, held = loaded(move, load), steady = support === 'table' ? 'counter' : support ?? 'counter';
  const parts = move === 'rise' ? [easier && 'easier', seat ?? 'chair'] : move === 'reach' ? easier ? ['easier', low && 'low', seat ?? 'chair'] : [low ? 'low' : held && 'load']
    : move === 'press' ? [easier ? 'wall' : support ?? 'counter'] : move === 'heel' ? [steady] : move === 'balance' ? [easier && 'easier', steady] : move === 'stand' ? easier ? ['easier', steady] : [] : move === 'carry' && easier ? ['easier', steady] : [held && 'load'];
  return [move, ...parts].filter(Boolean).join('-');
}
/** The picture that shows what was asked for, of this person or else of another. Without one, someone simply stands there. */
export function stillOf(asked: Asked): number {
  const name = nameOf(asked), first = asked.person ?? 'one', list = [first, 'two', 'one'].map((who) => STILLS[`${who}-${name}`]).find(Boolean) ?? STILLS[`${first}-stand`], at = asked.at ?? 1;
  // Rising has its start and the moment of leaving the seat; raising the arms has the heights the check-in asks about.
  return list[asked.move === 'reach' && list.length > 1 ? [0.32, 0.5, 0.76, 1].reduce((best, x, i, all) => Math.abs(x - at) < Math.abs(all[best] - at) ? i : best, 0) : at < 0.2 ? 0 : list.length - 1];
}
