// Reads a set written the way people say it: "12 squats", "ten push ups with 15 lb", "calf raises 12 at 9:30".
import type { MoveId } from './moves';

export type Said = { move: MoveId | null; reps: number; weight: number; at: string | null };
const NUMBERS: Record<string, number> = { five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const NAMES: readonly [RegExp, MoveId][] = [[/squat/, 'squat'], [/cal(f|ves)/, 'calf'], [/push/, 'pushup'], [/lunge/, 'lunge']];
export function readSet(text: string): Said | null {
  let rest = text.toLowerCase().replace(/[a-z]+/g, (w) => (w in NUMBERS ? `${NUMBERS[w]}` : w));
  const take = (r: RegExp): RegExpExecArray | null => { const hit = r.exec(rest); if (hit) rest = rest.replace(hit[0], ' '); return hit; };
  const at = take(/(?:at\s+)?(\d{1,2}:\d{2})/), load = take(/(\d+)\s*(?:lbs?|pounds?)\b/), reps = Number(/\d+/.exec(rest)?.[0] ?? 0);
  if (reps < 1 || reps > 60) return null;
  return { move: NAMES.find(([r]) => r.test(rest))?.[1] ?? null, reps, weight: load ? Math.min(200, Number(load[1])) : 0, at: at?.[1] ?? null };
}
