// The moment between the two experiences. Both are the same room, so nothing slides away or fades: a soft edge of light crosses
// the screen, and whatever it passes is lit the other way. The person half way through a squat keeps going, half in each light.
import type { Experience } from '../theme';

const { flushSync } = require('react-dom') as { flushSync: (f: () => void) => void };

const CSS = `
::view-transition{pointer-events:none}
::view-transition-group(root){animation:none}
::view-transition-image-pair(root){isolation:auto}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
::view-transition-old(root){z-index:1}
::view-transition-new(root){z-index:2;-webkit-mask-size:340% 100%;mask-size:340% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
html[data-cross=clinical]::view-transition-new(root){-webkit-mask-image:linear-gradient(100deg,#000 0 38%,rgba(0,0,0,.55) 42%,transparent 48%);mask-image:linear-gradient(100deg,#000 0 38%,rgba(0,0,0,.55) 42%,transparent 48%);animation:h1-cool 820ms cubic-bezier(.4,.1,.4,1) both}
html[data-cross=friendly]::view-transition-new(root){-webkit-mask-image:linear-gradient(80deg,transparent 50%,rgba(0,0,0,.55) 57%,#000 62% 100%);mask-image:linear-gradient(80deg,transparent 50%,rgba(0,0,0,.55) 57%,#000 62% 100%);animation:h1-warm 1050ms cubic-bezier(.35,.1,.35,1) both}
@keyframes h1-cool{from{-webkit-mask-position:66% 0;mask-position:66% 0}to{-webkit-mask-position:0 0;mask-position:0 0}}
@keyframes h1-warm{from{-webkit-mask-position:16% 0;mask-position:16% 0}to{-webkit-mask-position:100% 0;mask-position:100% 0}}
`;
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function crossLight(to: Experience, change: () => void): void {
  const page = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
  if (!page.startViewTransition || calm()) { change(); return; }
  if (!document.getElementById('h1-cross')) { const style = document.createElement('style'); style.id = 'h1-cross'; style.textContent = CSS; document.head.append(style); }
  document.documentElement.dataset.cross = to;
  page.startViewTransition(() => flushSync(change)).finished.finally(() => { delete document.documentElement.dataset.cross; });
}
