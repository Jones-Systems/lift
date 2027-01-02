import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import { makeTurn, type Turn } from './figure/figure';

/** Degrees for each point a finger travels. About two thirds of the phone is a half turn. */
const perPoint = 0.75;
/** A finger or mouse that moved further than this was dragging, not tapping. */
const slack = 6;
/** A swipe is over within this many milliseconds, or still this fast when the finger lifts, and goes at least this far. */
const quick = 320, far = 36, fast = 0.9;

/** Where a press landed, from the top left corner of what was pressed. A browser's click names it differently. */
export function spotOf({ nativeEvent }: GestureResponderEvent): [x: number, y: number] {
  const click = nativeEvent as unknown as { offsetX?: number; offsetY?: number };
  return [nativeEvent.locationX ?? click.offsetX ?? 0, nativeEvent.locationY ?? click.offsetY ?? 0];
}

/** Turn a figure by dragging sideways, with a little glide after letting go. Up and down still scrolls the page. */
export function useTurn(calm: boolean, onDrag?: () => void, start = 0, /** A quick swipe, when it means something else than turning. 1 is on to the next. */ onSwipe?: (way: 1 | -1) => void) {
  const kept = useRef<Turn | null>(null);
  kept.current ??= makeTurn(start);
  const turn = kept.current;
  const run = useRef(0);
  const dragged = useRef(onDrag);
  dragged.current = onDrag;
  const swiped = useRef(onSwipe);
  swiped.current = onSwipe;
  const still = useRef(calm);
  still.current = calm;

  const actions = useMemo(() => {
    const stop = () => { cancelAnimationFrame(run.current); run.current = 0; };
    const glide = (way: number) => {
      stop();
      const from = turn.value;
      if (still.current) { turn.set(from + way); return; }
      let first = 0;
      const step = (now: number) => {
        first ||= now;
        const t = Math.min(1, (now - first) / 420);
        turn.set(from + way * (1 - (1 - t) ** 3));
        run.current = t < 1 ? requestAnimationFrame(step) : 0;
      };
      run.current = requestAnimationFrame(step);
    };
    let last = 0, travelled = false, began = 0, before = 0, down = { x: 0, y: 0 };
    const sideways = (_: unknown, g: { dx: number; dy: number }) => Math.abs(g.dx) > slack && Math.abs(g.dx) > Math.abs(g.dy) * 1.2;
    const release = (_: unknown, g: { vx: number; dx: number }) => {
      // Short and quick is a swipe. Slower than that turns the person.
      if (swiped.current && Math.abs(g.dx) > far && (Date.now() - began < quick || Math.abs(g.vx) > fast)) { turn.set(before); swiped.current(g.dx < 0 ? 1 : -1); return; }
      if (still.current) return;
      let speed = Math.max(-1.6, Math.min(1.6, g.vx)) * perPoint, seen = 0;
      const step = (now: number) => {
        const passed = seen ? Math.min(40, now - seen) : 16, was = turn.value;
        seen = now;
        turn.set(turn.value + speed * passed);
        speed *= Math.exp(-passed / 190);
        // A wall may have stopped it already.
        run.current = Math.abs(speed) > 0.012 && turn.value !== was ? requestAnimationFrame(step) : 0;
      };
      if (Math.abs(speed) > 0.03) run.current = requestAnimationFrame(step);
    };
    const pan = PanResponder.create({
      onMoveShouldSetPanResponder: sideways, onMoveShouldSetPanResponderCapture: sideways,
      onPanResponderGrant: (_, g) => { stop(); travelled = true; last = g.dx; began = Date.now(); before = turn.value; dragged.current?.(); },
      onPanResponderMove: (_, g) => { turn.set(turn.value + (g.dx - last) * perPoint); last = g.dx; },
      onPanResponderRelease: release, onPanResponderTerminate: release,
      onPanResponderTerminationRequest: () => false,
    });
    return {
      stop, handlers: pan.panHandlers,
      /** For anything tappable on the figure: a mouse still sends a click after a drag, and that is not a tap. */
      onPressIn: ({ nativeEvent: { pageX: x, pageY: y } }: GestureResponderEvent) => { travelled = false; down = { x, y }; },
      wasDrag: ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => travelled || Math.hypot(pageX - down.x, pageY - down.y) > slack,
      /** Turn to an angle by the shorter way round. */
      face: (goal: number) => glide(((goal - turn.value) % 360 + 540) % 360 - 180),
      /** An eighth of the way round, or back to the other side when a wall is in the way. */
      nudge(way = 1) {
        const [least, most] = turn.limits ?? [-Infinity, Infinity], next = turn.value + 45 * way;
        glide((next > most + 20 ? least : next < least - 20 ? most : next) - turn.value);
      },
    };
  }, [turn]);
  useEffect(() => actions.stop, [actions]);
  return { turn, ...actions };
}
