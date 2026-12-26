// The Workout tab. Before: a contents page that names the workout and everything in it; only its button starts anything.
// During: the sprig along the top, then one spread, with the picture and how to do it on one side and the set as a sentence below.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { movement, type MoveId } from '../lab/data';
import { useDevice, type Device } from '../lab/device';
import { clock, elapsedSeconds, isLogged, itemSummary, loggedCount, minutesFor, neighbour, setCount, type Session } from '../lab/model';
import { RevealScroll } from '../lab/reveal';
import { useNow } from '../lab/useLab';
import { ArchWindow, capital, inWords, Plate, Posed } from './art';
import { Nod } from './figure';
import { drawEase, glide, Lay, LinkBtn, Primary, RoundBtn, SetLine, Txt } from './kit';
import { Paused } from './pause';
import { RestControls, RestScene, type Rect4 } from './rest';
import { SprigBar } from './sprig';
import { sprigSize } from './sprig.tokens';
import { c } from './tokens';
import { stepper, wk, work as s } from './workout.tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

export function Workout() {
  const { state } = useApp();
  const { session } = state;
  if (!session) return <Contents />;
  return session.pausedAt !== null ? <Paused session={session} /> : <Training session={session} />;
}

/* ---------------- before: the contents page ---------------- */

function Contents() {
  const { state, act, reduceMotion } = useApp();
  const { short, large } = useDevice();
  const { workout } = state;
  const again = state.history.some((e) => e.ago === 0 && e.kind === 'workout');
  const minutes = minutesFor(workout.items);
  const roomy = !short && workout.items.length <= 5;
  const row = roomy ? wk.row1Tall : short ? wk.row1Short : wk.row1;
  const plate = roomy ? wk.plateTall : short ? wk.plateShort : wk.plate;
  const start = `Start ${workout.title.charAt(0).toLowerCase()}${workout.title.slice(1)}`;
  return (
    <View style={s.fill}>
      <RevealScroll reduceMotion={reduceMotion} style={s.fill} testID="t1-workout-contents">
        <View style={[s.previewHead, short && s.previewShort]}>
          <SetLine><Txt kind={short ? 'title' : 'cover'} accessibilityRole="header">{workout.title}</Txt></SetLine>
          <SetLine order={1}><Txt kind="aside" tone={c.soft}>{again ? `Already done today. It takes about ${minutes} minutes if you’d like it again.` : `About ${minutes} minutes. ${workout.note}`}</Txt></SetLine>
        </View>
        <View style={s.list}>
          {workout.items.length > 1 && !large ? <Trail count={workout.items.length} row={row} /> : null}
          {workout.items.map((it, i) => {
            const say = itemSummary(it);
            return (
              <Lay key={it.key} order={1 + i} tilt={i % 2 ? 1.6 : -1.6}>
                <View accessible accessibilityLabel={`${movement(it.move).name}, ${say.sets} of ${say.reps}, ${say.weight}`} style={[s.move, short && s.moveShort, { minHeight: row, marginLeft: swing(i) }]}>
                  <View {...hidden} style={{ transform: [{ rotate: `${wk.tilts[i % wk.tilts.length]}deg` }] }}>
                    <Plate tone={wk.plates[i % wk.plates.length]} cut={i % 2 ? 'egg' : 'round'} flip={i % 3 === 1} style={[s.plate, { width: plate + 8, height: plate }]}>
                      <Posed move={it.move} width={plate - 8} height={plate - 14} weight={it.sets.some((set) => set.kg > 0)} />
                    </Plate>
                  </View>
                  <View style={s.moveWords}>
                    <Txt kind="heading">{movement(it.move).name}</Txt>
                    <Txt kind="small" tone={c.soft}>{`${say.sets} of ${say.reps}, ${say.weight === 'Bodyweight' ? 'bodyweight' : say.weight.replace(/ (kg|each)/g, '\u00a0$1')}`}</Txt>
                  </View>
                </View>
              </Lay>
            );
          })}
        </View>
        <View style={s.links}>
          <LinkBtn label="Change workout" testID="t1-workout-change" onPress={() => act({ type: 'go', to: 'plan' })} />
          {workout.items.length > 3 ? <LinkBtn label="Short on time?" icon="clock" testID="t1-workout-short" hint="Makes today about 20 minutes" onPress={() => act({ type: 'offer', id: 'shorten', now: Date.now() })} /> : null}
        </View>
      </RevealScroll>
      <View style={s.previewFoot}><Primary label={start} icon="play" testID="t1-workout-start" onPress={() => act({ type: 'start', now: Date.now() })} /></View>
    </View>
  );
}
const swing = (i: number) => (i % 2 ? wk.sway * 2 : 0);
/** One stem wanders behind the plates and ties the movements into a sequence. */
function Trail({ count, row }: { count: number; row: number }) {
  const height = row * count;
  const x = (i: number) => wk.stemX + swing(i);
  const d = Array.from({ length: count }, (_, i) => (i === 0 ? `M${x(0) - 24} -6 C${x(0) - 30} 10 ${x(0)} 12 ${x(0)} ${row / 2}` : `C${x(i - 1) + 34} ${row * i} ${x(i) - 40} ${row * i} ${x(i)} ${row * (i + 0.5)}`)).join(' ');
  return <View {...hidden} style={[s.free, s.list]}><Svg width={wk.stemX * 3} height={height}><Path d={d} stroke={c.leafLight} strokeWidth={3} strokeLinecap="round" fill="none" /></Svg></View>;
}

/* ---------------- during ---------------- */

const stageHeight = (d: Device) => d.height - d.top - wk.topLine - (d.short ? sprigSize.short : sprigSize.tall).height;
/** The buttons at the foot stand in one place all through the workout, whatever the page above them does. */
const footHeight = (d: Device) => wk.footTop + wk.button + d.bottom + (d.short ? wk.footShort : wk.footTall);
/** The arch takes whatever height the words and controls below it do not need. */
function archRect(d: Device): Rect4 {
  const below = wk.nav + (d.short ? wk.rowShort : wk.row) * 2 + footHeight(d) + (d.short ? 16 : 14);
  const width = d.short ? wk.arch.short : wk.arch.width;
  return { left: -wk.arch.bleed, top: wk.arch.top, width, height: Math.round(Math.min(wk.arch.max, Math.max(wk.arch.min, stageHeight(d) - below))) };
}

function Training({ session }: { session: Session }) {
  const { act } = useApp();
  const device = useDevice();
  const resting = session.phase === 'rest';
  const done = session.phase === 'done';
  // The page you were on stays as you left it, freshly inked, until the view has opened over it.
  const page = useRef(session);
  if (!resting) page.current = session;
  const [arrived] = useState(resting);
  const [scene, setScene] = useState(resting);
  const [covered, setCovered] = useState(resting);
  // The tap is answered first (ink, leaf, nod); the view is built in the next frame.
  useEffect(() => {
    if (!resting) return undefined;
    const frame = requestAnimationFrame(() => setScene(true));
    return () => cancelAnimationFrame(frame);
  }, [resting]);
  const from = archRect(device);
  const pick = (item: number) => {
    const first = session.items[item].sets.findIndex((_, set) => !isLogged(session, { item, set }));
    // During a rest this only looks: the rest goes on.
    act({ type: 'goto', at: { item, set: Math.max(0, first) } });
  };
  return (
    <View style={s.fill}>
      <TopLine session={session} />
      <SprigBar session={session} onPick={pick} />
      <View style={s.stage}>
        <View style={s.fill} aria-hidden={resting} pointerEvents={resting ? 'none' : 'auto'} accessibilityElementsHidden={resting} importantForAccessibility={resting ? 'no-hide-descendants' : 'auto'}>
          {done ? <EverySet session={session} /> : <Page session={page.current} inked={resting && !arrived ? session.beat : 0} asleep={covered && resting} arch={from} />}
        </View>
        {scene ? (
          <RestScene session={session} open={resting} arrive={!arrived} from={from} width={device.width} height={stageHeight(device)} foot={footHeight(device)}
            onOpened={() => setCovered(true)} onGone={() => { setScene(false); setCovered(false); }} />
        ) : null}
        {done ? null : <Foot session={session} />}
      </View>
    </View>
  );
}

/** One place for the thumb. Log and I'm ready change over the moment you tap; nothing has to finish moving first. */
function Foot({ session }: { session: Session }) {
  const { act } = useApp();
  const device = useDevice();
  const resting = session.phase === 'rest';
  // Because they trade places, a double tap on one must not also press the other.
  const since = useRef(0);
  useEffect(() => { since.current = Date.now(); }, [resting]);
  const once = (run: () => void) => () => { if (Date.now() - since.current > wk.doubleTap) run(); };
  return (
    <View pointerEvents="box-none" style={[s.foot, s.footStays, { height: footHeight(device) }]}>
      {resting ? <RestControls onReady={once(() => act({ type: 'rest-end' }))} />
        : <Primary label={isLogged(session, session.at) ? 'Save the change' : 'Log this set'} testID="t1-log" onPress={once(() => act({ type: 'log', now: Date.now() }))} />}
    </View>
  );
}

function TopLine({ session }: { session: Session }) {
  const { act } = useApp();
  const { large } = useDevice();
  const now = useNow(true, 500);
  return (
    <View style={s.top}>
      <View style={s.topSide}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" accessibilityHint="The workout keeps running" testID="t1-leave" onPress={() => act({ type: 'go', to: 'today' })} style={({ pressed }) => [s.back, pressed && s.pressed]}>
          <Icon name="chevron-left" size={24} color={c.green} />
          {large ? null : <Txt kind="strong" tone={c.green}>Today</Txt>}
        </Pressable>
      </View>
      <Txt kind="heading" style={s.clock} accessibilityLabel={`${Math.floor(elapsedSeconds(session, now) / 60)} minutes so far`} testID="t1-elapsed">{clock(elapsedSeconds(session, now))}</Txt>
      <View style={[s.topSide, s.topEnd]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Pause" testID="t1-pause" onPress={() => act({ type: 'pause', now: Date.now() })} style={s.pauseTouch}>
          {({ pressed }) => <View style={[s.pauseBtn, pressed && s.pressed]}><Icon name="pause" size={18} color={c.greenDeep} />{large ? null : <Txt kind="strong" tone={c.greenDeep}>Pause</Txt>}</View>}
        </Pressable>
      </View>
    </View>
  );
}

/** Where the sun stands in the little window: it climbs and sets with the workout. */
const sunFor = (session: Session) => 0.12 + 0.76 * (loggedCount(session) / Math.max(1, setCount(session.items)));

function Page({ session, inked, asleep, arch }: { session: Session; inked: number; asleep: boolean; arch: Rect4 }) {
  const { act } = useApp();
  const device = useDevice();
  const { short, large } = device;
  const { at, items, draft } = session;
  const it = items[at.item];
  const written = inked > 0 || isLogged(session, at);
  return (
    <View style={s.fill}>
      {large ? null : <Band from={arch.top + arch.height} tone={wk.bands[at.item % wk.bands.length]} />}
      <ScrollView style={s.fill} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.grow}>
        {large ? (
          <View style={s.spreadLarge}><HowWords move={it.move} beside={<Arch session={session} arch={wk.archLarge} asleep={asleep} nod={inked} />} /></View>
        ) : (
          <View style={[s.spread, { height: arch.height + arch.top }]}>
            <View style={{ marginLeft: arch.left, marginTop: arch.top }}><Arch session={session} arch={arch} asleep={asleep} nod={inked} /></View>
            <View style={s.words}>{short ? null : <Txt kind="aside" tone={c.clayInk}>{`${capital(ORDINAL[at.item] ?? `${at.item + 1}`)} of ${inWords(items.length)}`}</Txt>}<HowWords key={it.key} move={it.move} /></View>
          </View>
        )}
        <View style={s.band}>
        <View style={s.nav}>
          <RoundBtn icon="chevron-left" label="The set before" testID="t1-set-back" disabled={!neighbour(session, -1)} style={s.navBtn} onPress={() => act({ type: 'browse', by: -1 })} />
          <Txt kind="heading" center accessibilityLiveRegion="polite" testID="t1-set-line">{`Set ${at.set + 1} of ${it.sets.length}${written ? ', logged' : ''}`}</Txt>
          <RoundBtn icon="chevron-right" label="The set after" testID="t1-set-forward" disabled={!neighbour(session, 1)} style={s.navBtn} onPress={() => act({ type: 'browse', by: 1 })} />
        </View>
        <Sentence id={`${it.key}-${at.set}`} move={it.move} draft={draft} inked={inked > 0} />
        </View>
      </ScrollView>
      <View style={{ height: footHeight(device) }} />
    </View>
  );
}

/** Lying movements leave more sky, so a cloud keeps them company. */
const LOW: readonly MoveId[] = ['press', 'bridge', 'deadbug', 'plank', 'pushup'];
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'] as const;
/** The ground the window stands on: one sheet of tinted paper with a hill cut into its top edge. */
function Band({ from, tone }: { from: number; tone: string }) {
  const { width, height } = useDevice();
  const y = wk.band;
  return (
    <View {...hidden} style={[s.bandEdge, { top: from - y }]}>
      <Svg width={width} height={height}><Path d={`M0 ${y + 1} C${width * 0.4} ${y + 1} ${width * 0.52} ${y + 1} ${width * 0.66} ${y * 0.42} C${width * 0.78} ${y * 0.1} ${width * 0.9} ${y * 0.24} ${width} ${y * 0.02} V${height} H0 Z`} fill={tone} /></Svg>
    </View>
  );
}

function Arch({ session, arch, asleep, nod }: { session: Session; arch: Rect4; asleep: boolean; nod: number }) {
  const { at, items, draft } = session;
  const { move, key } = items[at.item];
  const inner = arch.width + arch.left - 12;
  return (
    <ArchWindow width={arch.width} height={arch.height} sky={wk.skies[at.item % wk.skies.length]} sun={sunFor(session)} cloud={LOW.includes(move)}>
      <View style={[s.stand, { left: 6 - arch.left }]}>
        <Nod value={nod}><Lay key={key} tilt={-3}><Posed move={move} width={move === 'wallpush' ? inner - wk.wall : inner} height={Math.min(arch.height * 0.78, 238)} mode={asleep ? 'still' : 'loop'} weight={draft.kg > 0} /></Lay></Nod>
      </View>
    </ArchWindow>
  );
}

/** "Push-up" stays one word when a line breaks. */
const keepHyphens = (name: string) => name.replace(/-(?=up)/g, '\u2011');
function HowWords({ move, beside }: { move: MoveId; /** At the largest text sizes the picture moves in beside the link. */ beside?: ReactNode }) {
  const { openSheet } = useApp();
  const { short } = useDevice();
  const m = movement(move);
  return (
    <>
      <SetLine><Txt kind={short ? 'heading' : 'title'} accessibilityRole="header" accessibilityLabel={m.name}>{keepHyphens(m.name)}</Txt></SetLine>
      <SetLine order={1}><Txt kind={short || beside ? 'lead' : 'heading'} tone={c.greenDeep} style={s.cue} testID="t1-cue">{m.cue}</Txt></SetLine>
      <View style={beside ? s.beside : null}>{beside}<LinkBtn label="How to do it" testID="t1-how" style={s.howLink} onPress={() => openSheet({ title: m.name, body: <HowTo move={move} /> })} /></View>
    </>
  );
}
function HowTo({ move }: { move: MoveId }) {
  const { state } = useApp();
  const m = movement(move);
  const weighted = (state.session?.draft.kg ?? 0) > 0;
  return (
    <View style={s.how}>
      <View style={s.howArt}><ArchWindow width={240} height={210} page={c.sheet} sun={0.3}><View style={s.howStand}><Posed move={move} width={200} height={168} mode="loop" weight={weighted} /></View></ArchWindow></View>
      {m.steps.map((step, i) => (
        <SetLine key={step} order={i + 1}><View style={s.step}><Txt kind="title" tone={c.clay} style={s.stepNumber}>{i + 1}</Txt><Txt kind="lead" style={s.stepWords}>{step}</Txt></View></SetLine>
      ))}
      <Txt kind="aside" tone={c.soft}>{m.why}</Txt>
    </View>
  );
}

/* ---------------- the set, as a sentence ---------------- */

type Field = 'reps' | 'kg';
/**
 * "10 reps / with 12 kg each". Each number can be nudged, held, or tapped to choose another outright. When `id` changes only
 * the words are set again; the buttons never move or blink, so a thumb can stay where it is.
 */
function Sentence({ id, move, draft, inked }: { id: string; move: MoveId; draft: { reps: number; kg: number }; inked: boolean }) {
  const [open, setOpen] = useState<{ id: string; field: Field } | null>(null);
  const picking = open?.id === id ? open.field : null;
  const pick = (field: Field) => () => setOpen({ id, field });
  const m = movement(move);
  return (
    <View style={s.sentence}>
      {picking === 'reps' ? <Dial field="reps" move={move} value={draft.reps} onDone={() => setOpen(null)} />
        : <Phrase id={id} field="reps" value={draft.reps} after={m.timed ? 'seconds' : draft.reps === 1 ? 'rep' : 'reps'} onPick={pick('reps')} inked={inked} order={0} />}
      {picking === 'kg' ? <Dial field="kg" move={move} value={draft.kg} onDone={() => setOpen(null)} />
        : <Phrase id={id} field="kg" value={draft.kg} before={draft.kg ? 'with' : undefined} after={draft.kg ? (m.each ? 'kg each' : 'kg') : undefined} onPick={pick('kg')} inked={inked} order={1} />}
    </View>
  );
}
function Phrase({ id, field, value, before, after, onPick, inked, order }: { id: string; field: Field; value: number; before?: string; after?: string; onPick: () => void; inked: boolean; order: number }) {
  const { act } = useApp();
  const { short, large, textScale } = useDevice();
  const size = (short ? wk.numberShort : wk.number) * Math.min(1.25, textScale);
  const bare = field === 'kg' && value === 0;
  const big = { fontSize: size, lineHeight: size * 1.06 };
  const said = field === 'reps' ? `${value} ${after}` : bare ? 'Bodyweight' : `${value} ${after}`;
  const nudge = (by: -1 | 1) => act({ type: 'draft', field, by });
  return (
    <View style={[s.row, { minHeight: short ? wk.rowShort : wk.row }, large && s.rowLarge]}>
      <Pressable testID={`t1-pick-${field}`} accessibilityRole="button" accessibilityLabel={said} accessibilityHint="Opens a row of values to choose from" onPress={onPick} style={({ pressed }) => [s.phraseTouch, pressed && s.pressed]}>
        <View>
          <SetLine key={id} order={order}>
            <View style={s.phrase}>
              {before ? <Txt kind="lead" tone={c.soft}>{`${before} `}</Txt> : null}
              {bare ? <Txt kind="title">bodyweight</Txt> : <Txt kind="figure" style={big}>{value}</Txt>}
              {after ? <Txt kind="lead" tone={c.soft}>{` ${after}`}</Txt> : null}
            </View>
          </SetLine>
          <InkStroke on={inked} order={order} />
        </View>
      </Pressable>
      <View style={s.pair}>
        <Nudger icon="minus" label={field === 'reps' ? 'Fewer' : 'Lighter'} disabled={field === 'kg' ? value === 0 : value <= 1} testID={`t1-${field}-less`} onNudge={() => nudge(-1)} />
        <Nudger icon="plus" label={field === 'reps' ? 'More' : 'Heavier'} testID={`t1-${field}-more`} onNudge={() => nudge(1)} />
      </View>
    </View>
  );
}
/** One tap, one step; keep holding and it keeps going. */
function Nudger({ icon, label, onNudge, disabled, testID }: { icon: 'plus' | 'minus'; label: string; onNudge: () => void; disabled?: boolean; testID: string }) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const latest = useRef(onNudge);
  latest.current = onNudge;
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} aria-disabled={!!disabled} disabled={disabled} onPress={onNudge} delayLongPress={wk.holdFirst}
      onLongPress={() => { stop(); timer.current = setInterval(() => latest.current(), wk.holdEvery); }} onPressOut={stop} style={({ pressed }) => [stepper.btn, pressed && stepper.down, disabled && stepper.off]}>
      <Icon name={icon} size={24} color={c.greenDeep} />
    </Pressable>
  );
}

/** A ribbon of values in place of the line, so nothing on the page moves while you choose. */
function Dial({ field, move, value, onDone }: { field: Field; move: MoveId; value: number; onDone: () => void }) {
  const { act } = useApp();
  const { short, width } = useDevice();
  const ribbon = useRef<ScrollView | null>(null);
  const values = useMemo(() => {
    const base = field === 'kg' ? [...wk.kgs] : movement(move).timed ? Array.from({ length: wk.secondsMost / 5 }, (_, i) => (i + 1) * 5) : Array.from({ length: wk.repsMost }, (_, i) => i + 1);
    return base.includes(value as never) ? base : [...base, value].sort((a, b) => a - b);
  }, [field, move, value]);
  return (
    <ScrollView ref={ribbon} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={[s.dial, short && { height: wk.rowShort }]} contentContainerStyle={s.dialInner} testID={`t1-dial-${field}`}>
      {values.map((v) => (
        <Pressable key={v} testID={`t1-dial-${field}-${v}`} accessibilityRole="button" aria-selected={v === value} accessibilityLabel={field === 'kg' ? (v ? `${v} kilograms` : 'Bodyweight') : `${v}`}
          onLayout={v === value ? ({ nativeEvent: { layout } }) => ribbon.current?.scrollTo({ x: Math.max(0, layout.x + layout.width / 2 - width / 2), animated: false }) : undefined}
          onPress={() => { act({ type: 'set-draft', draft: { [field]: v } }); onDone(); }} style={[s.dialCell, v === value && s.dialOn]}>
          <Txt kind={v === 0 ? 'lead' : 'title'} tone={v === value ? c.ink : c.soft}>{v === 0 ? 'bodyweight' : v}</Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** The pen stroke under a line once it is written down. */
function InkStroke({ on, order }: { on: boolean; order: number }) {
  const { reduceMotion } = useApp();
  const [width, setWidth] = useState(0);
  const p = useSharedValue(0);
  useEffect(() => { p.value = !on ? 0 : reduceMotion ? 1 : withDelay(order * 150, withTiming(1, glide(wk.inkMs, drawEase))); }, [on, order, reduceMotion, p]);
  const length = width + 24;
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }), [length]);
  return (
    <View {...hidden} style={s.ink} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width && on ? (
        <Svg width={width} height={12}><AnimatedPath d={`M3 7 C${width * 0.25} 3 ${width * 0.4} 9 ${width * 0.62} 5 S${width * 0.9} 4 ${width - 4} 8`} animatedProps={drawn} strokeDasharray={[length, length]} stroke={c.leaf} strokeWidth={4.5} strokeLinecap="round" fill="none" /></Svg>
      ) : null}
    </View>
  );
}

/* ---------------- every set done ---------------- */

function EverySet({ session }: { session: Session }) {
  const { act } = useApp();
  const { short, bottom, large, width } = useDevice();
  // This button stands where Log stood: a double tap on Log must not also finish the workout.
  const [since] = useState(() => Date.now());
  const sets = loggedCount(session);
  const wide = Math.min(width * 0.7, short ? 196 : 276);
  return (
    <View style={s.fill}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.grow}>
        <View style={s.done}>
          {large ? null : (
            <Lay tilt={-2}><ArchWindow width={wide} height={wide * 1.08} sky={c.blush} sun={0.9}><View style={s.doneStand}><Posed move="calf" width={wide - 40} height={wide * 0.84} mode="still" /></View></ArchWindow></Lay>
          )}
          <SetLine order={2}><Txt kind="cover" center accessibilityRole="header">That’s every set.</Txt></SetLine>
          <SetLine order={3}><Txt kind="lead" center tone={c.soft}>{sets === 1 ? 'It is logged. Check it, then finish.' : `All ${inWords(sets)} sets are logged. Check anything, then finish.`}</Txt></SetLine>
          <Txt kind="small" center tone={c.soft}>To change a set, tap its flower above.</Txt>
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: bottom + (short ? 6 : 8) }]}><Primary label="Finish the workout" testID="t1-finish" onPress={() => { const now = Date.now(); if (now - since > wk.doubleTap) act({ type: 'finish', now }); }} /></View>
    </View>
  );
}
