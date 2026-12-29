// Whether this browser draws the live 3D body, asked the same way as the body itself asks. Asked once.
let answer: boolean | null = null;

export function live3d(): boolean {
  if (answer !== null) return answer;
  try {
    const context = new URLSearchParams(window.location.search).get('3d') === '0' ? null : document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    answer = context !== null;
  } catch { answer = false; }
  return answer;
}
