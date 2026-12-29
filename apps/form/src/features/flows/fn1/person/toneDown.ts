// The shared 3D body, drawn for grown-ups. The renderer paints a doll's face (dots for eyes, a drawn smile, rosy cheeks) on
// a head a little too big, with a raised cap of curls. This leaves the sculpted face as it is, gives the head its real size
// and crops the hair close with a soft hairline. It changes the shader text on this canvas only, so nothing shared is
// edited or copied. If the shared shader changes, a rule that no longer matches does nothing.
const RULES: readonly (readonly [RegExp, string])[] = [
  [/if\(vHead>\.5&&p\.z>\.06\)\{[\s\S]*?\n {2}base=mix\(base,uShorts/, 'base=mix(base,uShorts'],
  // The surface was raised by 17 mm wherever hair grows (hairAt in surface.ts). Most of that goes back down.
  [/vec3 at=mix\(aPos,.*?,aExtra\.w\);/, `vec3 at=aPos; if(aExtra.w>.5){ float line=1.5+.126*smoothstep(-.045,.07,aPos.z)+2.2*aPos.x*aPos.x*smoothstep(.02,.07,aPos.z)-aPos.y; at-=aNor*.014*smoothstep(0.,.018,-line); }`],
  [/float hairAt\(vec3 p\)\{[^}]*\}/, 'float hairAt(vec3 p){ return 1.5+.116*smoothstep(.0,.088,p.z)+1.2*p.x*p.x*smoothstep(.02,.07,p.z)-p.y; }'],
  [/into\(hairAt\(p\)\)/, '(1.-smoothstep(-.012,.004,hairAt(p)))'],
];

export const calmShader = (source: string): string => RULES.reduce((text, [find, put]) => text.replace(find, put), source);

/** Must run before the renderer builds its programs on this canvas. Asking a canvas again returns the same context. */
export function calmCanvas(canvas: HTMLCanvasElement): void {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser cannot draw 3D');
  const source = gl.shaderSource.bind(gl);
  gl.shaderSource = (shader: WebGLShader, text: string) => source(shader, calmShader(text));
}
