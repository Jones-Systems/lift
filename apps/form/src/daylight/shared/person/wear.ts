// The people of the newer Daylight apps: the library's own, in training clothes from the Daylight colors, standing tall on a mat in better light.
import { lens } from '../../../movements/figure/athlete/space';
import { wardrobe } from '../../../movements/figure/body/cast';
import { cloth } from '../tokens';
import { openMatPerson } from './openMat';
import { keepPictures } from './pictures';

const hex = (color: string) => parseInt(color.slice(1), 16);
const top: Record<string, string> = { a: cloth.white, b: cloth.mist, c: cloth.leaf, d: cloth.butter, e: cloth.fern, f: cloth.sky };
const legs: Record<string, string> = { a: cloth.pine, b: cloth.moss, c: cloth.oat, d: cloth.pine, e: cloth.chalk, f: cloth.moss };

/** Runs once, before the first person is drawn. */
export function wearCalm() {
  lens.pitch = 0.2; lens.room = 1.1; keepPictures();
  Object.assign(wardrobe, {
    drawn: openMatPerson(),
    poise: 0.85, lamp: 1.12, mat: hex(cloth.mat), things: [cloth.steel, cloth.plate, cloth.pad, cloth.frame, cloth.wood, cloth.wall].map(hex),
    // Short sleeves and shorts, close to the body, so the joints and the muscles that work can be seen.
    dress: (p) => ({ ...p, wear: { ...p.wear, sleeve: 0.36, hem: 0.545, waist: 0.004, bulk: 0.1, years: p.wear.years * 0.7 }, paint: { ...p.paint, Top: hex(top[p.name]), Legs: hex(legs[p.name]), Shoe: hex(cloth.shoe), Sole: 0xffffff, Sock: 0xf7f6f1 } }),
  } satisfies typeof wardrobe);
}
