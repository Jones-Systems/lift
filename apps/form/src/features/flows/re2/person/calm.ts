// The shape and the painted face of the 3D person in this flow. The body, its poses and the drawing code are the app's own.
// The clothes and the light are in tokens.ts.
import type { Shape } from '../../../../variants/d/body/surface';

export const SHAPE: Shape = { definition: 0.42, mass: -0.05 };

/** Natural head size, and a quiet face painted where the sculpt has its own eyes, brows and mouth. */
export function calmShader(source: string): string {
  return source.replace('*1.120,aExtra.w)', '*1.02,aExtra.w)').replace('if(vHead>.5&&p.z>.06){', `if(vHead>.5&&p.z>.06){
    vec2 e=vec2(abs(p.x),p.y)-vec2(.0329,1.5780); float lid=length(e/vec2(.0128,.0052))-1.; base=mix(base,vec3(.86,.83,.79),into(lid*.005)*.85);
    base=mix(base,uFace,into(lid*.005)*into((length(e/vec2(.0050,.0054))-1.)*.004));
    float b=max(abs(e.y-.0215+9.*(e.x-.002)*(e.x-.002))-.0020,abs(e.x-.001)-.0135); base=mix(base,mix(uHair,uSkin,.35),into(b)*.8);
    base=mix(base,uBlush,into((length(vec2(p.x,p.y-1.5035)/vec2(.0215,.0052))-1.)*.004)*.55); }
  if(false){`);
}
