// Long work done a little at a time, so the page keeps answering while the figure is being prepared.
export type Work<T> = Generator<void, T, void>;

/** How long one stretch of work may hold the page, in milliseconds. A single step may run a little over. */
const STRETCH_MS = 8;
let waiting = 0;
/** Someone is looking at an empty place where the figure belongs, so work goes on without waiting for an idle moment. */
export function hurry(): () => void { waiting += 1; let on = true; return () => { if (on) { on = false; waiting -= 1; } }; }
const breathe = (): Promise<void> => new Promise((go) => {
  const idle = (window as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => number }).requestIdleCallback;
  if (waiting || !idle) window.setTimeout(go, 0); else idle(() => go(), { timeout: 200 });
});

export async function inSlices<T>(work: Work<T>): Promise<T> {
  for (;;) {
    await breathe();
    const from = performance.now(); do { const step = work.next(); if (step.done) return step.value; } while (performance.now() - from < STRETCH_MS);
  }
}
/** The same work in one go. */
export function atOnce<T>(work: Work<T>): T { for (;;) { const step = work.next(); if (step.done) return step.value; } }
