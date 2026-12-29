// Whether this browser can draw the live body. Where it cannot, a picture stands there, and the tape is drawn on the picture.
let known: boolean | null = null;
export function liveBody(): boolean {
  if (known !== null) return known;
  try {
    if (new URLSearchParams(window.location.search).get('3d') === '0') return (known = false);
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return (known = !!gl);
  } catch { return (known = false); }
}
