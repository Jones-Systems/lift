// The day's movements as thick bands of colour, each lying over the one before with big round shoulders. A tapped band
// opens in place: the page makes room at once and every band below slides there with its own weight, so only transforms move.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { EXERCISES } from '../core/library';
import { itemSummary, type PlanItem, type PlannedWorkout } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Flood, Glyph, Mover, Round, springOf, Squash, Txt, useCalm } from './kit';
import { PlanBody } from './PlanBody';
import { SHOULDER, usePlanPage } from './PlanPage';
import { c, fade, hueOf, radius, share, sp, spring, time, type Hue } from './tokens';

const HEAD = sp[96];
const SMALL = sp[72];
/** The figure's size in its row while the row also holds the edit buttons. */
const SLIM = sp[48];
/** Extra colour under every band, so a neighbour that overshoots never shows a gap. */
const SKIRT = sp[160];
/** A closed band's words keep their place until the bands below have slid over them. */
const LINGER_MS = 700;
/** Room for the note that a movement was added, which sits over the foot of the page. */
const NOTICE = sp[76];

type Heights = Record<string, number>;

/** `end` is the white band that closes the stack and carries what follows it. */
export function Bands({ app, workout, editing, open, onOpen, end }: {
  app: FormApp; workout: PlannedWorkout; editing: boolean; open: string | null; onOpen: (key: string | null) => void; end: ReactNode;
}) {
  const page = usePlanPage();
  const calm = useCalm();
  const [heads, setHeads] = useState<Heights>({});
  const [bodies, setBodies] = useState<Heights>({});
  const note = (set: typeof setHeads) => (key: string, height: number) => set((now) => (Math.abs((now[key] ?? 0) - height) < 1 ? now : { ...now, [key]: height }));
  const { items } = workout;
  const room = (key: string) => (key === open ? bodies[key] ?? 0 : 0);
  const tops: number[] = [];
  let foot = 0;
  for (const item of items) { tops.push(foot); foot += (heads[item.key] ?? HEAD) + room(item.key); }
  /** What a slide answers to: order and room. A name that wraps differently just settles. */
  const cause = `${items.map((item) => item.key).join()}|${open}|${open ? room(open) : 0}`;

  const marks = [...items.map((item, n) => ({ y: tops[n], hue: hueOf(item.exerciseId) })), { y: foot, hue: null }];
  useLayoutEffect(() => { page.setBands(marks); });

  const brought = useRef<string | null>(null);
  const ready = open !== null && room(open) > 0;
  const openTop = tops[items.findIndex((item) => item.key === open)] ?? 0;
  useLayoutEffect(() => {
    if (!ready) { brought.current = null; return; }
    if (brought.current === open) return;
    brought.current = open;
    page.bring(openTop);
  }, [ready, open, openTop, page]);

  // A band that folds away leaves its room at the foot of the page until the bands below have slid up and the scroll has eased back.
  const tall = useRef(0);
  const [held, hold] = useState(0);
  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => hold(0), LINGER_MS);
    return () => clearTimeout(timer);
  }, [held]);
  const press = (key: string) => {
    if (open && !calm) hold(tall.current);
    if (key === open) page.fold(room(key));
    onOpen(key === open ? null : key);
  };

  /** Bands that join a stack already on the page swing in from the side instead of rising with it. */
  const settled = useRef(false);
  useEffect(() => { settled.current = true; }, []);
  const lastKey = items[items.length - 1].key;
  const lastTop = tops[items.length - 1];
  const known = useRef<readonly PlanItem[]>(items);
  useLayoutEffect(() => {
    if (!known.current.some((item) => item.key === lastKey)) page.show(lastTop, HEAD + NOTICE);
    known.current = items;
  }, [items, lastKey, lastTop, page]);

  return (
    <View style={[s.stack, { minHeight: held }]} onLayout={(e) => { tall.current = e.nativeEvent.layout.height; }}>
      {items.map((item, n) => (
        <Band key={item.key} joins={settled.current} app={app} item={item} index={n} count={items.length} workoutId={workout.id} editing={editing} open={item.key === open}
          top={tops[n]} cause={cause} room={room(item.key)} head={heads[item.key] ?? HEAD} body={bodies[item.key] ?? 0}
          twin={n > 0 && hueOf(items[n - 1].exerciseId) === hueOf(item.exerciseId)}
          onHead={(height) => note(setHeads)(item.key, height)} onBody={(height) => note(setBodies)(item.key, height)}
          onPress={() => press(item.key)} />
      ))}
      <Slide top={foot} cause={cause} order={items.length}><View style={s.end}><View style={s.endSkirt} />{end}</View></Slide>
    </View>
  );
}

/** Moves from where it was to where the page now puts it. `order` makes lower bands heavier, so they trail and catch up. */
function Slide({ top, cause, order, joins, children }: { top: number; cause: string; order: number; joins?: boolean; children: ReactNode }) {
  const calm = useCalm();
  const last = useRef({ top, cause });
  const off = useSharedValue(calm || joins ? 0 : sp[48] + order * sp[26]);
  const across = useSharedValue(calm || !joins ? 0 : sp[220]);
  useEffect(() => {
    if (calm) return;
    off.value = withDelay(order * time.stagger * 0.5, withSpring(0, springOf('swing')));
    across.value = withDelay(time.calm, withSpring(0, springOf('heavy')));
    // Entrance only; later moves come from the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    const was = last.current;
    last.current = { top, cause };
    if (was.cause === cause || was.top === top) return;
    if (calm) { off.value = 0; return; }
    off.value += was.top - top;
    off.value = withSpring(0, { ...spring.swing, stiffness: spring.swing.stiffness - order * 16, reduceMotion: ReduceMotion.Never });
  }, [top, cause, calm, off, order]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: across.value }, { translateY: off.value }] }));
  return <Reanimated.View style={slide}>{children}</Reanimated.View>;
}

function Band({ joins, app, item, index, count, workoutId, editing, open, top, cause, room, head, body, twin, onHead, onBody, onPress }: {
  joins: boolean; app: FormApp; item: PlanItem; index: number; count: number; workoutId: string; editing: boolean; open: boolean; top: number; cause: string; room: number;
  head: number; body: number; twin: boolean; onHead: (height: number) => void; onBody: (height: number) => void; onPress: () => void;
}) {
  const calm = useCalm();
  const { large } = useThemeText();
  const across = Math.min(useWindowDimensions().width, 402);
  const { name } = EXERCISES[item.exerciseId];
  const hue = hueOf(item.exerciseId);
  const [lingers, setLingers] = useState(open);
  useEffect(() => {
    if (open) { setLingers(true); return undefined; }
    const timer = setTimeout(() => setLingers(false), calm ? 0 : LINGER_MS);
    return () => clearTimeout(timer);
  }, [open, calm]);
  const grow = useSharedValue(open && calm ? 1 : 0);
  useEffect(() => { grow.value = calm ? Number(open) : withSpring(Number(open), springOf('swing')); }, [open, calm, grow]);

  const small = useSharedValue<number>(editing ? SLIM : SMALL);
  useEffect(() => { small.value = calm ? (editing ? SLIM : SMALL) : withSpring(editing ? SLIM : SMALL, springOf('swing')); }, [editing, calm, small]);

  // One figure for both: it leaves its small place in the row and grows onto the stage.
  const big = Math.round(across * 0.45);
  const stage = { x: large ? sp[24] + big / 2 : across - big / 2 - sp[6], y: head + big / 2 };
  const figure = useAnimatedStyle(() => ({
    transform: [
      { translateX: sp[24] + small.value / 2 + (stage.x - sp[24] - small.value / 2) * grow.value },
      { translateY: head / 2 + (stage.y - head / 2) * grow.value },
      { scale: small.value / big + (1 - small.value / big) * grow.value },
    ],
  }));
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: -grow.value * (small.value + sp[12]) }, { translateY: grow.value * sp[6] }] }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${grow.value * 180}deg` }] }));
  const act = (type: 'plan-move' | 'plan-remove', direction?: 1 | -1) => (type === 'plan-move' && direction
    ? app.act({ type, workoutId, key: item.key, direction }) : app.act({ type: 'plan-remove', workoutId, key: item.key }));

  return (
    <Slide top={top} cause={cause} order={index} joins={joins}>
      {twin ? <View style={[s.seam, { backgroundColor: hue.tint }]} /> : null}
      <Flood color={hue.base} origin={{ x: 0.5, y: 0.5 }} style={[s.ground, open && s.flush, { bottom: -SKIRT - (lingers && !open ? body : 0) }]} />
      <View style={[s.row, editing && large && s.rowLarge]} onLayout={(e) => onHead(e.nativeEvent.layout.height)}>
        <Squash label={`${name}. ${itemSummary(item)}`} hint={open ? 'Closes it' : 'Opens it here'} state={{ expanded: open }} give={0.03} onPress={onPress} style={[editing && large ? null : s.grow, s.head, editing && s.headSlim]}>
          <Reanimated.View style={[s.words, editing && s.wordsSlim, words]}>
            <Txt role={editing ? 'strong' : 'heading'} color={hue.on}>{name}</Txt>
            {editing ? null : <Txt role="body" color={hue.on}>{itemSummary(item)}</Txt>}
          </Reanimated.View>
          {editing ? null : <Reanimated.View style={[s.turn, turn]}><View style={[s.turnGround, { backgroundColor: hue.on }]} /><Glyph name="down" size={24} color={hue.on} weight={3.4} /></Reanimated.View>}
        </Squash>
        {editing ? <Controls hue={hue} name={name} first={index === 0} last={index === count - 1} only={count === 1} act={act} /> : null}
      </View>
      <View style={{ height: room }}>
        {open || lingers ? (
          <View style={s.body} onLayout={(e) => onBody(e.nativeEvent.layout.height)} pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open || undefined}>
            <PlanBody app={app} item={item} workoutId={workoutId} stage={big} />
          </View>
        ) : null}
      </View>
      <Reanimated.View pointerEvents="none" style={[s.figure, { left: -big / 2, top: -big / 2 }, figure]}>
        <Mover id={item.exerciseId} hue={hue} size={big} playing={open} fit />
      </Reanimated.View>
    </Slide>
  );
}

function Controls({ hue, name, first, last, only, act }: { hue: Hue; name: string; first: boolean; last: boolean; only: boolean; act: (type: 'plan-move' | 'plan-remove', direction?: 1 | -1) => void }) {
  return (
    <View style={s.controls}>
      <Round icon="up" label={`Move ${name} up`} size={sp[48]} fill={c.white} disabled={first} onPress={() => act('plan-move', -1)} />
      <Round icon="down" label={`Move ${name} down`} size={sp[48]} fill={c.white} disabled={last} onPress={() => act('plan-move', 1)} />
      <Round icon="close" label={`Remove ${name}`} size={sp[48]} fill={hue.on} ink={hue.base} disabled={only} onPress={() => act('plan-remove')} />
    </View>
  );
}

const s = StyleSheet.create({
  /** The clip starts a little above the first band, so its overshoot keeps its round shoulders. */
  stack: { overflow: 'hidden', marginTop: -sp[14], paddingTop: sp[14] },
  ground: { position: 'absolute', top: 0, left: 0, right: 0, borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER },
  /** An open band meets the strip of its own colour under the clock, edge to edge. */
  flush: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  seam: { position: 'absolute', top: -sp[5], left: 0, right: 0, height: SHOULDER * 2, borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: HEAD },
  rowLarge: { flexDirection: 'column', alignItems: 'stretch', paddingBottom: sp[12] },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: HEAD, paddingVertical: sp[12], paddingLeft: sp[24], paddingRight: sp[20] },
  words: { flex: 1, marginLeft: SMALL + sp[12], gap: sp[2] },
  headSlim: { paddingRight: sp[6] },
  wordsSlim: { marginLeft: SLIM + sp[12] },
  turn: { width: sp[40], height: sp[40], alignItems: 'center', justifyContent: 'center' },
  turnGround: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, opacity: fade.faint },
  controls: { flexDirection: 'row', justifyContent: 'flex-end', gap: sp[6], paddingRight: sp[14] },
  body: { position: 'absolute', top: 0, left: 0, right: 0 },
  figure: { position: 'absolute' },
  endSkirt: { position: 'absolute', left: 0, right: 0, top: share.full, height: SKIRT, backgroundColor: c.paper },
  end: { backgroundColor: c.paper, borderTopLeftRadius: SHOULDER, borderTopRightRadius: SHOULDER },
});
