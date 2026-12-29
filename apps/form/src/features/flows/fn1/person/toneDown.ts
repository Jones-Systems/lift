// The shared 3D body, drawn for grown-ups. The renderer paints a doll's face (dots for eyes, a drawn smile, rosy cheeks) on
// a head a little too big. This leaves the sculpted face as it is, gives the head its real size and drops the mat. It
// changes the shader text on this canvas only, so nothing shared is edited or copied.
const FACE = /if\(vHead>\.5&&p\.z>\.06\)\{[\s\S]*?\n {2}base=mix\(base,uShorts/;

export function calmShader(source: string): string {
  return source.replace(FACE, 'base=mix(base,uShorts').replaceAll('1.120', '1.000');
}

/** Must run before the renderer builds its programs on this canvas. Asking a canvas again returns the same context. */
export function calmCanvas(canvas: HTMLCanvasElement): void {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser cannot draw 3D');
  const source = gl.shaderSource.bind(gl);
  gl.shaderSource = (shader: WebGLShader, text: string) => source(shader, calmShader(text));
}
