// How the one 3D person is finished in each light. Same body, same movement: everyday clothes, or the muscles that work.
import type { Light, Skin } from '../theme';
import { LOOKS, type Look } from '../muscle/looks';

const [day, evening] = LOOKS;
/** The floor and air behind the figure, top then bottom. They match the stage each screen paints around it. */
export const AIR = { friendly: ['#fbeccb', '#f6dfae'], clinical: ['#f3f7fa', '#ccd9e4'], night: ['#2a3a49', '#18242f'] } as const;
const WORN = { friendly: { top: '#2f7f72', legs: '#2c4650', shoe: '#f4efe2', hair: '#4a3a33' }, clinical: { top: '#5f87a3', legs: '#2b4154', shoe: '#f2f6f9', hair: '#3d4148' }, night: { top: '#7fa9c5', legs: '#3b5468', shoe: '#dfe8ef', hair: '#2a2f36' } } as const;

export function finish(light: Light, skin: Skin): Look {
  const at = light.night ? 'night' : light.id, base = light.night ? evening : day, bg = [...AIR[at]] as [string, string];
  const warm = at === 'friendly', common = { ...base, id: `${at}-${skin}`, bg, shadow: warm ? '#5b4316' : base.shadow, shade: warm ? 0.3 : base.shade };
  return skin === 'person'
    ? { ...common, body: warm ? '#c98e6f' : '#c3957c', shorts: '#4b3a33', seam: 0, contrast: 0.42, shine: 0.05, dress: WORN[at], prop: { color: warm ? '#5d6a66' : '#5d7384', flat: 0.1 } }
    : { ...common, body: warm ? '#d9d2c6' : light.night ? '#8f9ba7' : '#c9d3db', prop: { color: '#5d7384', flat: 0.1 } };
}
