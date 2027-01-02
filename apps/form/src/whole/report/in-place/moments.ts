// Ready-made moments for an address: `&step=point`, `&mark=start,shorter`, `&wrote=…`. Each goes through the same steps a person takes.
import type { Dispatch, SetStateAction } from 'react';
import { toggleSpot, type Cover, type Page, type Report } from '../report';
import type { asked } from './address';
import type { Panel } from './index';
import type { From } from './start';

type Steps = {
  /** Brings a mark out from under the tray. */ look: (part: Page['spots'][number]) => void; ask: ReturnType<typeof asked>; start: (from?: From) => Promise<Page> | undefined; hold: (before?: () => void, pauseFor?: number) => Promise<Page>; find: () => void; show: (panel: Panel) => void; change: (id: string, make: (p: Page) => Page) => void;
  setReport: Dispatch<SetStateAction<Report>>; setLow: (low: boolean) => void; check: () => void; send: () => Promise<void>; go: (name: string) => void; eye: (cover: Cover) => void; report: () => Report;
};
const wait = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
const SAID = 'I tapped this twice and nothing happened. I expected my workout to get shorter.';
export const MOMENTS = ['point', 'marked', 'whole', 'low', 'list', 'where', 'find', 'write', 'hurt', 'two', 'check', 'shown', 'sent', 'close'] as const;

export async function moment(now: () => Steps): Promise<void> {
  const { ask } = now(), step = ask.step ?? '', marking = (page: Page, codes: string[]) => { now().change(page.id, (p) => codes.reduce((was, code) => { const part = was.shot.parts.find((x) => x.code === code || x.label === code); return part ? toggleSpot(was, part) : was; }, p)); };
  await wait(900); if (step === 'elsewhere') { now().start('elsewhere'); return; } if (step === 'find') { now().find(); return; }
  const page = await now().start('here'); if (!page) return; await wait(60);
  if (step === 'point' || step === 'low' || step === 'list' || step === 'where') { if (ask.mark.length) marking(page, ask.mark); await wait(30); if (step === 'low') now().setLow(true); else if (step !== 'point') now().show(step); return; }
  if (step === 'whole') { now().change(page.id, (p) => ({ ...p, whole: true })); return; }
  if (step === 'shown') { const first = now().report().pages[0]?.covers.find((k) => !k.never); if (first) now().eye(first); return; }
  marking(page, ask.mark.length ? ask.mark : page.screen === 'today' ? ['start', 'shorter'] : [page.shot.parts.find((p) => p.kind === 'button' && !p.behind)?.label ?? '']); await wait(30); if (step === 'marked') { await wait(400); const last = now().report().pages[0]?.spots.at(-1); if (last) now().look(last); return; }
  const words = ask.words ?? (step === 'hurt' ? 'The timer was too long and now my knee hurts.' : SAID); now().setReport((r) => ({ ...r, words })); await wait(30);
  if (step === 'two') { now().find(); now().go('plan'); await wait(900); const second = await now().hold(undefined, 120), part = second.shot.parts.find((p) => p.code === 'start' || p.kind === 'button'); if (part) now().change(second.id, (p) => toggleSpot(p, part)); await wait(30); now().show('write'); return; }
  if (step === 'write' || step === 'hurt') { now().show('write'); return; } if (step === 'close') { now().show('close'); return; }
  now().check(); if (step !== 'sent') return; await wait(300); await now().send();
}
