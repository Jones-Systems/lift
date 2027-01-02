// Where the person stands on the screen, and where the words go. Every step has its own layout, and the one person goes from one to the
// next: close, full height beside the words, small in the corner, or away. All of it is shares of the room between the top line and the
// button, so it holds on any phone. With large words the person is small at the top, and the words have the rest.
import { mix } from '../../movements/figure/poses';
import { aimOf, type Beat } from './Actor';
import type { Lay } from './course';
import { k } from './tokens';

export type Room = { w: number; h: number; /** Where the words may begin. */ head: number; /** What the button needs. */ foot: number; roomy: boolean };
/** The middle of the person's box on the screen, how large it is drawn, how much of the person can be seen, and the round shape behind. */
export type Place = { x: number; y: number; s: number; o: number; cx: number; cy: number; r: number };
/** The box the person is drawn in. A little wider than the screen, so nothing is cut when they stand to one side. */
export const boxOf = (w: number) => ({ w: Math.round(w * k.boxWide), h: Math.round(w * k.boxWide * k.tall) });

/** On a small phone the one beside the words is smaller, and the paper under a close one comes up higher. */
export const cornerOf = (w: number) => (w < k.tight ? k.cornerSmall : k.corner), paperOf = ({ h, head, foot }: Room) => head + (h - head - foot) * (h < k.low ? k.sheetShort : k.sheetAt);
/** A person of `tall` pixels with their feet on a line. */
function stand(room: Room, x: number, floor: number, tall: number, o = 1): Place {
  const meter = boxOf(room.w).h / k.metersHigh, s = tall / (k.person * meter), middle = floor - k.aim * meter * s; return { x, y: middle, s, o, cx: x, cy: floor - tall * 0.52, r: Math.min(tall * k.disc, room.w * k.discMost) };
}
/** With large words: the line the person stands on, above the words. */
export const roomyFloorOf = (h: number) => h * (h < k.low ? k.roomyFloor : k.roomyLower);
export function placeOf(lay: Lay, beat: Beat, room: Room): Place {
  const { w, h, head, foot, roomy } = room, all = h - head - foot, floor = h - foot - k.toes, gone = (p: Place) => ({ ...p, o: 0 });
  if (roomy) { const p = stand(room, w / 2, roomyFloorOf(h), h * (h < k.low ? k.roomyTall : k.roomyTaller)); return lay === 'pair' ? { ...p, x: w * k.pairLeft, cx: w * k.pairLeft } : ['corner', 'words', 'time'].includes(lay) ? gone(p) : p; }
  const side = cornerOf(w), corner = stand(room, w - side / 2 - k.cornerIn, head + side * 0.94, side * 0.9), paper = paperOf(room);
  switch (lay) {
    case 'left': return stand(room, w * k.leftAt, floor, all * k.full);
    case 'right': return stand(room, w * k.rightAt, floor, all * k.full);
    case 'above': return stand(room, w / 2, floor, all * k.under);
    case 'pair': return { ...stand(room, w * k.pairLeft, head + all * k.pairFloor, all * k.pairTall), r: w * k.pairDisc };
    case 'stage': return stand(room, w / 2, paper - k.toes * 2, (paper - head) * k.onStage);
    case 'end': return stand(room, w * k.endAt, floor, all * k.full);
    case 'corner': return { ...corner, r: side / 2 };
    case 'words': case 'time': return gone(corner);
    case 'close': { const box = boxOf(w), s = ((beat.near?.by ?? 1) * all * k.near) / (k.person * (box.h / k.metersHigh)), at = aimOf(beat, box.w, box.h), y = paper * (beat.near?.at === 'ankle' || beat.near?.at === 'heel' ? k.closeFoot : k.closeHip); return { x: w / 2 - (at.x - box.w / 2) * s, y: y - (at.y - box.h / 2) * s, s, o: 1, cx: w / 2, cy: y, r: w * k.discMost }; }
  }
}
/** The second of two people who stand side by side. */
export const placeTwo = (beat: Beat, room: Room): Place => { const p = placeOf('pair', beat, room), x = room.w * k.pairRight; return { ...p, x, cx: x }; };
export const between = (a: Place, b: Place, t: number): Place => Object.fromEntries((Object.keys(a) as (keyof Place)[]).map((key) => [key, mix(a[key], b[key], t)])) as Place;
/** Where the words are. `sheet` has its own paper under it. */
export function wordsOf(lay: Lay, room: Room, gutter: number): { top: number; left: number; right: number; bottom: number; sheet?: boolean } {
  const { w, h, head, foot, roomy } = room;
  const full = { top: head, left: gutter, right: gutter, bottom: foot };
  if (roomy) return ['corner', 'words', 'time'].includes(lay) ? full : { ...full, top: roomyFloorOf(h) + k.toes };
  if (lay === 'left') return { ...full, left: w * k.leftWords, right: gutter - 4 }; if (lay === 'right') return { ...full, right: w * (1 - k.rightWords) }; if (lay === 'end') return { ...full, right: w * (1 - k.endWords) };
  return lay === 'close' || lay === 'stage' ? { ...full, top: paperOf(room), sheet: true } : full;
}
