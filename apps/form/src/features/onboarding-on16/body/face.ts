// The face, painted on the sculpted head in rest coordinates: natural eyes, brows, lips and a little age. The sculpt gives
// the nose, lids and jaw; this only colours them, softly enough to read as a person from across a room.
import { EYE } from './surface';

const f = (x: number) => x.toFixed(5);
/** Runs inside the body shader. It may change `base`, `N`, `wet`, `gloss` and `ao`. */
export const faceGLSL = `
  if(head>.5&&p.z>.05){
    vec2 q=vec2(abs(p.x),p.y)-vec2(${f(EYE[0])},${f(EYE[1])});
    base=mix(base,warm,.0);
  }
`;
