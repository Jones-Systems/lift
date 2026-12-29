// The shape and the painted face of the 3D person in this flow. The body, its poses and the drawing code are the app's own.
// The clothes and the light are in tokens.ts.
import type { Shape } from '../../../../variants/d/body/surface';

export const SHAPE: Shape = { definition: 0.42, mass: -0.05 };

/** Natural head size, and a quiet face painted where the sculpt has its own eyes, brows and mouth. */
export function calmShader(source: string): string {
  return source.replace('*1.120,aExtra.w)', '*1.02,aExtra.w)').replace('if(vHead>.5&&p.z>.06){', `if(vHead>.5&&p.z>.06){
    vec2 e=vec2(abs(p.x),p.y)-vec2(.0329,1.5780); float lid=length(e/vec2(.0118,.0039))-1.; base=mix(base,vec3(.80,.73,.67),into(lid*.005)*.72);
    base=mix(base,uFace,into(lid*.005)*into((length((e+vec2(0.,-.0006))/vec2(.0060,.0062))-1.)*.004)*.9);
    float b=max(abs(e.y-.0232+14.*(e.x-.001)*(e.x-.001))-.0017,abs(e.x-.001)-.0138); base=mix(base,mix(uHair,uSkin,.35),into(b)*.55);
    base=mix(base,uBlush,into((length(vec2(p.x,p.y-1.5032-6.*p.x*p.x)/vec2(.0235,.0056))-1.)*.004)*.55); }
  if(false){`);
}
