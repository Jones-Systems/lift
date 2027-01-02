// The one who leads. They stay on the floor from the first line to the last: they wait, move, hold, and turn to show the other side.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { clipFor } from '../../movements/figure/clips';
import { makeTurn } from '../../movements/figure/figure';
import { useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useShowing } from '../../whole/place';
import type { Mode } from './script';
import { time } from './tokens';

/** Where each way of standing stays in the loop. Never exactly on a still picture, which would stay behind the moving person. */
const REST = 0.012, PEAK = 0.497;
const pair = (a: string, b: string) => a !== b && a.replace(/-(left|right)$/, '') === b.replace(/-(left|right)$/, '');
/** Left and right are mirror images, and look the same only from straight ahead or behind. The turn goes through there. */
const toMiddle = (id: string) => { const a = ((clipFor(id).azimuth % 360) + 360) % 360, by = (to: number) => ((to - a + 540) % 360) - 180; return Math.abs(by(90)) <= Math.abs(by(270)) ? by(90) : by(270); };

/** `at` moves them by a clock of our own, 0 to 1 for each rep. `turnBy` shows them from a little further round. */
export function Lead({ id, mode, paused, at, turnBy = 0, peak = PEAK, muscles = mode === 'plays', label }: { id: string; mode: Mode; paused?: boolean; at?: () => number; turnBy?: number; /** Where in the loop they hold. */ peak?: number; /** Red main and blue helping muscles. On while they exercise, off while they wait or stand for an answer. */ muscles?: boolean; label: string }) {
  const { calm } = useLook(), showing = useShowing(), [shown, setShown] = useState(id), [turn] = useState(() => makeTurn(turnBy)), [seen] = useState(() => new Animated.Value(1));
  // Another movement fades over. The other side of the same one turns to face you, and on round to the other side.
  useEffect(() => {
    if (id === shown) return undefined;
    if (calm) { setShown(id); return undefined; }
    if (!pair(id, shown)) { const out = Animated.timing(seen, { toValue: 0, duration: time.fade, useNativeDriver: false }); out.start(({ finished }) => { if (finished) setShown(id); }); return () => out.stop(); }
    let frame = 0; const from = turn.value, to = toMiddle(shown), began = Date.now();
    const go = () => { const t = Math.min(1, (Date.now() - began) / time.turnOut); turn.set(from + (to - from) * Easing.in(Easing.quad)(t)); if (t < 1) frame = requestAnimationFrame(go); else { turn.limits = undefined; turn.value = toMiddle(id); setShown(id); } };
    frame = requestAnimationFrame(go); return () => cancelAnimationFrame(frame);
  }, [id, shown, calm, seen, turn]);
  useEffect(() => {
    if (id !== shown) return undefined;
    const fade = Animated.sequence([Animated.delay(calm ? 0 : time.wait), Animated.timing(seen, { toValue: 1, duration: calm ? 1 : time.fade, useNativeDriver: false })]); fade.start();
    let frame = 0; const from = turn.value, began = Date.now();
    const go = () => { const t = Math.min(1, (Date.now() - began) / time.turnIn); turn.set(from + (turnBy - from) * Easing.inOut(Easing.cubic)(t)); if (t < 1) frame = requestAnimationFrame(go); };
    if (calm) turn.set(turnBy); else if (from !== turnBy) frame = requestAnimationFrame(go);
    return () => { fade.stop(); cancelAnimationFrame(frame); };
  }, [shown, id, turnBy, calm, seen, turn]);
  return <Animated.View testID="lead" style={{ flex: 1, opacity: seen }}><Mind id={shown} mode={mode} still={paused || !showing} at={at} peak={peak} turn={turn} muscles={muscles} label={label} /></Animated.View>;
}
/** Carries the person through the movement, and brings them gently to where they should wait or hold. */
function Mind({ id, mode, still, at, peak, turn, muscles, label }: { muscles: boolean; id: string; mode: Mode; still: boolean; at?: () => number; peak: number; turn: ReturnType<typeof makeTurn>; label: string }) {
  const { calm } = useLook(), rests = mode === 'starts' ? REST : peak, [phase, setPhase] = useState(rests), now = useRef({ phase, at }); now.current.at = at;
  useEffect(() => {
    if (calm) { now.current.phase = rests; setPhase(rests); return undefined; }
    if (still) return undefined;
    let frame = 0, last = Date.now(); const long = clipFor(id).durationMs;
    const go = () => {
      const t = Date.now(), by = Math.min(0.05, (t - last) / long); last = t; let p = now.current.phase;
      if (mode === 'plays') p = now.current.at ? now.current.at() % 1 : (p + by) % 1;
      else { if (mode === 'starts' && p > 0.5) p = p + by >= 1 ? REST : p + by; else { const gap = rests - p; p = Math.abs(gap) <= by ? rests : p + Math.sign(gap) * by; } }
      if (p !== now.current.phase) { now.current.phase = p; setPhase(p); }
      if (mode === 'plays' || p !== rests) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go); return () => cancelAnimationFrame(frame);
  }, [id, mode, still, calm, rests]);
  return <View style={{ flex: 1 }}><Person id={id} playing={false} phase={phase} turn={turn} muscles={muscles} label={label} /></View>;
}
