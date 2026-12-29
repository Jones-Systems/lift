// How the one 3D person is finished in each light. Same body, same movement: everyday clothes, or the muscles that work.
import type { Light, Skin } from '../theme';
import type { Look, Show } from '../muscle/looks';
import type { Shape } from '../muscle/surface';
import { LOOKS } from '../muscle/tokens';
import { ANSWER, BODY, CLOTHES, EFFORT, FLOOR, SKIN, STAGE, STEEL } from './tokens';

const [day, evening] = LOOKS;
/** Under clothes the body is softer and less muscled, so it could be anyone. */
const PERSON: Shape = { definition: 0.3, mass: -0.6, clothes: true }, BARE: Shape = { definition: 0.95, mass: 0 };
export const shapeOf = (skin: Skin) => skin === 'person' ? PERSON : BARE;
/** Muscles glow while they push. Quiet ones still carry their colour, or they would read as bare skin. */
export const showOf = (skin: Skin): Show => skin === 'person' ? PLAIN : GLOW;
const PLAIN: Show = { id: 'plain', name: 'Everyday', flat: true, solid: 1 }, GLOW: Show = { id: 'glow', name: 'Muscles', solid: 0.5, glow: true };
export function finish(light: Light, skin: Skin): Look {
  const at = light.night ? 'night' : light.id, base = light.night ? evening : day, warm = at === 'friendly';
  const e = EFFORT[at], lit = { main: [...e.main], help: [...e.help], halo: [...e.halo] } as Look['lit'], common = { ...base, id: `${at}-${skin}`, bg: [...STAGE[at]] as [string, string], shadow: warm ? FLOOR.friendly : base.shadow, shade: warm ? 0.3 : base.shade, lit };
  return skin === 'person'
    ? { ...common, lit: { ...lit, halo: [ANSWER[at], ANSWER[at]] }, body: SKIN[at], shorts: SKIN.eye, seam: 0, contrast: 0.42, shine: 0.05, dress: CLOTHES[at], prop: { steel: STEEL.person[at], flat: 0.1 } }
    : { ...common, body: BODY[at], prop: { steel: STEEL.muscle, flat: 0.1 } };
}
