// Doing a set with the phone on the floor: one very large cue at a time. A tap anywhere brings the next one, the whole
// screen changes tone with it, and the log button waits in one place with the planned numbers filled in.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { preloadReference, Reference } from './figure/Reference';
import { fitSize } from './fit';
import {
  after, clock, cueOf, holdFor, loadText, loggedSets, moveOf, MOVES, nextStep, openAt, reduce, REP, GET_READY, restLeft, screenName, setOf, START, STEP_NAME, STEPS, WORKOUT,
  type Action, type Move, type SetEntry, type State,
} from './model';
import { Arrive, BigButton, melting, Pill, RoomProvider, Stepper, SwitchRow, Toggle, Txt, useLarge, useTone } from './parts';
import { font, move as pace, tone, z, type ToneId } from './tokens';
import { canSpeak, hush, say, stayAwake } from './voice';

type Act = (action: Action) => void;
const CREDIT = 'BodyParts3D, © The Database Center for Life Science, CC BY 4.0';
const toneOf = (s: State): ToneId => (s.screen === 'set' ? (s.step === 'setup' ? 'wait' : s.step) : s.screen === 'rest' ? 'wait' : 'finish');
const minutes = Math.round(MOVES.reduce((sum, m) => sum + m.sets * (GET_READY + m.reps * REP + m.restSeconds), 0) / 300) * 5;

export function CueFlow({ opening, onScreen }: { opening: string | null; onScreen?: (name: string) => void }) {
  const [s, send] = useReducer(reduce, START, () => openAt(opening, Date.now()));
  const still = useReduceMotion(), left = useCountdown(s, send), insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const changed = useRef(0), key = `${s.screen}:${s.at.move}:${s.at.set}:${s.step}`;
  const name = screenName(s);
  useEffect(() => { onScreen?.(name); }, [name, onScreen]);
  useEffect(preloadReference, []);
  // A new screen ignores taps for a moment, so a double tap cannot skip a cue or a rest.
  useEffect(() => { changed.current = Date.now() + (s.screen === 'rest' ? pace.slipAfterLogMs : pace.slipMs); }, [key, s.screen]);
  const tap = useCallback(() => { if (Date.now() >= changed.current) send({ type: 'next' }); }, []);
  useVoice(s);
  const lifting = s.screen === 'set' || s.screen === 'rest';
  useEffect(() => (lifting ? stayAwake() : undefined), [lifting]);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const away = () => { if (document.hidden) { hush(); send({ type: 'interrupted' }); } };
    document.addEventListener('visibilitychange', away); return () => document.removeEventListener('visibilitychange', away);
  }, []);
  // A phone without a notch gives the space back to the cue.
  const short = height < 740, pad = { paddingTop: Math.max(z.topLeast, short ? Math.min(insets.top, z.topLeast) : insets.top), paddingBottom: Math.max(z.bottomLeast, short ? Math.min(insets.bottom, z.bottomLeast) : insets.bottom - z.gap), paddingHorizontal: short ? z.gutterSmall : z.gutter };
  const id = toneOf(s);
  return (
    <RoomProvider value={id}>
      <View testID="wk3" style={[st.fill, { backgroundColor: tone[id].room }, melting(still)]}>
        {lifting ? <Doing s={s} act={send} tap={tap} left={left} still={still} pad={pad} height={height} /> : s.screen === 'plan' ? <Plan s={s} act={send} pad={pad} /> : <Ending s={s} act={send} pad={pad} />}
      </View>
    </RoomProvider>
  );
}

/** Seconds left of the rest or of a hands-free cue. When they run out the flow goes on; logging never happens by itself. */
function useCountdown(s: State, act: Act): number {
  const hold = s.screen === 'set' && s.running && !s.panel ? holdFor(s) : null, [left, setLeft] = useState(() => (s.screen === 'rest' ? restLeft(s, Date.now()) : hold ?? 0));
  useEffect(() => {
    if (s.screen === 'rest') {
      const look = () => { const now = Date.now(); setLeft(restLeft(s, now)); act({ type: 'restOver', now }); };
      look(); const timer = setInterval(look, 250); return () => clearInterval(timer);
    }
    if (hold === null) return undefined;
    const ends = Date.now() + hold * 1000, look = () => { const more = Math.ceil((ends - Date.now()) / 1000); setLeft(Math.max(0, more)); if (more <= 0) act({ type: 'next' }); };
    look(); const timer = setInterval(look, 250); return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.screen, s.restEnds, s.panel, s.step, s.at, hold, act]);
  return left;
}

/** Says each cue once, when it comes up. Turning sound on says the cue on screen, so it is clear that it works. */
function useVoice(s: State) {
  const cue = cueOf(s), at = s.screen === 'set' ? `${s.step === 'setup' ? `Set ${s.at.set + 1}. ` : ''}${STEP_NAME[s.step]}. ${cue}.` : s.screen === 'rest' ? `Logged. Rest for ${moveOf({ ...s, at: s.last ?? s.at }).restSeconds} seconds.` : 'Sound is on.';
  const told = useRef('');
  useEffect(() => {
    if (!s.sound) { if (told.current) hush(); told.current = ''; return; }
    const line = `${s.screen}:${s.at.move}:${s.at.set}:${at}`; if (line === told.current) return; told.current = line; say(at);
  }, [s.sound, s.screen, s.at, at]);
  useEffect(() => { if (s.sound && s.running && s.step === 'setup') say(`Get into place. ${STEP_NAME.lower} in ${GET_READY} seconds.`); }, [s.sound, s.running, s.step]);
  useEffect(() => hush, []);
}

type Pad = { paddingTop: number; paddingBottom: number; paddingHorizontal: number };

function Doing({ s, act, tap, left, still, pad, height }: { s: State; act: Act; tap: () => void; left: number; still: boolean; pad: Pad; height: number }) {
  const large = useLarge(), m = moveOf(s), rest = s.screen === 'rest', to = nextStep(s.step), art = Math.max(z.figureLeast, Math.round(height * z.figure));
  const next = rest ? `Start set ${s.at.set + 1}` : s.handsFree && !s.running ? 'Start the cues' : to ? `Next cue: ${STEP_NAME[to]}` : '';
  const sound = canSpeak() ? <Toggle testID="wk3-sound" label="Sound" on={s.sound} hint="Says each cue aloud" onPress={() => act({ type: 'sound' })} /> : null;
  const handsFree = <Toggle testID="wk3-hands-free" label="Hands-free" on={s.handsFree} hint="Cues move on by themselves after one tap" onPress={() => act({ type: 'handsFree' })} />;
  // While someone gets into place the seconds are large enough to read from there. Nothing counts down during the reps.
  const swap = s.running && s.step === 'setup' ? <View pointerEvents="none"><Txt testID="wk3-count" size="count" face="bold" style={st.count}>{left}</Txt></View> : m.cues[s.step].length > 1 ? <Pill testID="wk3-swap" label="Another cue" onPress={() => act({ type: 'swapCue' })} style={st.start} /> : null;
  return (
    <>
      {/* The whole screen is the button. It lies under everything else, so the other controls keep their own taps. */}
      <Pressable testID="wk3-anywhere" accessibilityRole="button" accessibilityLabel={next || 'Log this set with the button below'} disabled={!!s.panel || !next} onPress={tap} style={[StyleSheet.absoluteFill, st.surface]} />
      <View pointerEvents="box-none" style={[st.fill, pad]}>
        <View pointerEvents="box-none" style={st.header}>
          <View pointerEvents="none" style={st.fill}><Txt size="name" face="strong" accessibilityRole="header">{m.name}</Txt><Txt size="sub" soft>{`Set ${s.at.set + 1} of ${m.sets}`}</Txt></View>
          {large ? null : sound}
          <Pill testID="wk3-stop" label="Stop" onPress={() => act({ type: 'openStop' })} />
        </View>
        {s.panel === 'stop' ? <StopPanel s={s} act={act} /> : rest ? <Rest s={s} act={act} left={left} still={still} art={art} bleed={-pad.paddingHorizontal} /> : (
          <>
            <StepRow s={s} act={act} />
            {s.panel === 'numbers' ? <Numbers s={s} act={act} /> : (
              <>
                <Cue text={cueOf(s)} id={`${s.at.move}:${s.at.set}:${s.step}:${cueOf(s)}`} still={still} />
                {large ? swap : <View pointerEvents="box-none" style={{ height: art }}>
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { marginHorizontal: -pad.paddingHorizontal }]}><Reference move={m.id} step={s.step} turn={s.turn} still={still} label={`${m.name}, ${STEP_NAME[s.step].toLowerCase()}`} /></View>
                  {swap}
                </View>}
              </>
            )}
          </>
        )}
        {s.panel ? <View style={st.pillGap} /> : (
          <View pointerEvents="box-none" style={large ? st.hintLarge : st.hint}>
            <View pointerEvents="none" style={large ? null : st.fill}><Txt testID="wk3-hint" size="hint" face="strong">{hintOf(s, left)}</Txt></View>
            {large ? <View pointerEvents="box-none" style={st.switches}>{sound}{handsFree}</View> : handsFree}
          </View>
        )}
        {rest ? <Receipt s={s} act={act} /> : <LogBar s={s} act={act} />}
        <View pointerEvents="none" style={st.credit}>{large || s.panel || (rest && s.at.set > 0) ? null : <Txt size="credit" soft>{CREDIT}</Txt>}</View>
      </View>
    </>
  );
}

function hintOf(s: State, left: number): string {
  if (s.screen === 'rest') return 'Tap anywhere when you’re ready';
  const to = nextStep(s.step);
  if (!to) return 'Then log your set';
  if (s.running) return `${STEP_NAME[to]} in ${left} s`;
  if (s.handsFree) return s.step === 'setup' ? 'Tap, then get into place' : 'Paused. Tap to go on';
  return `Tap anywhere for ${STEP_NAME[to]}`;
}

function StepRow({ s, act }: { s: State; act: Act }) {
  return (
    <View pointerEvents="box-none" style={st.steps} accessibilityRole="tablist" accessibilityLabel="Cues of this set">
      {STEPS.map((step) => {
        const now = step === s.step;
        return (
          <Pressable key={step} testID={`wk3-step-${step}`} accessibilityRole="tab" accessibilityLabel={STEP_NAME[step]} accessibilityState={{ selected: now }} aria-selected={now} onPress={() => act({ type: 'goto', step })}
            style={({ pressed }) => [st.step, pressed && st.pressed]}>
            <Txt size="step" face={now ? 'bold' : 'text'} soft={!now}>{STEP_NAME[step]}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

function Cue({ text, id, still }: { text: string; id: string; still: boolean }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null), ink = useTone(), size = box ? fitSize(text, box.w, box.h) : 0;
  return (
    <View pointerEvents="none" style={st.cue} onLayout={({ nativeEvent: { layout } }) => setBox({ w: layout.width, h: layout.height })}>
      <Arrive id={id} still={still}>
        <Txt testID="wk3-cue" accessibilityRole="header" accessibilityLiveRegion="assertive" style={[st.cueText, { color: ink.ink, fontSize: size || z.cueLeast, lineHeight: (size || z.cueLeast) * z.cueLine }]}>{text}</Txt>
      </Arrive>
    </View>
  );
}

const reps = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

function LogBar({ s, act }: { s: State; act: Act }) {
  const x = setOf(s), open = s.panel === 'numbers';
  return (
    <View pointerEvents="box-none" style={st.bar}>
      <BigButton testID="wk3-log" style={st.fill} label={`Log ${reps(x.reps)}`} note={`Set ${s.at.set + 1}, ${loadText(x.weight)}`} onPress={() => act({ type: 'log', now: Date.now() })} />
      <BigButton testID="wk3-change" kind="quiet" style={st.change} label={open ? 'Done' : 'Change'} accessibilityLabel={open ? 'Done changing' : 'Change reps or weight'} onPress={() => act({ type: open ? 'close' : 'openNumbers' })} />
    </View>
  );
}
/** Stands exactly where the log button was, with the way back beside it. */
function Receipt({ s, act }: { s: State; act: Act }) {
  if (!s.last) return null;
  const m = MOVES[s.last.move], x = s.sets[s.last.move][s.last.set];
  return (
    <View pointerEvents="box-none" style={st.bar}>
      <View testID="wk3-receipt" pointerEvents="none" accessible accessibilityLiveRegion="polite" style={[st.fill, st.receipt]}>
        <Txt size="button" face="bold">{`${reps(x.reps)} logged`}</Txt><Txt size="sub" soft>{`${m.name} set ${s.last.set + 1}, ${loadText(x.weight)}`}</Txt>
      </View>
      <BigButton testID="wk3-undo" kind="quiet" style={st.change} label="Undo" accessibilityLabel={`Undo logging set ${s.last.set + 1}`} onPress={() => act({ type: 'undo' })} />
    </View>
  );
}

function Rest({ s, act, left, still, art, bleed }: { s: State; act: Act; left: number; still: boolean; art: number; bleed: number }) {
  const large = useLarge(), m = moveOf(s), x = setOf(s), isNew = s.at.set === 0, picture = isNew && !large;
  return (
    <View pointerEvents="box-none" style={st.rest}>
      <View pointerEvents="box-none">
        <Arrive id="rest" still={still}>
          <Txt size="name" face="strong" style={st.under}>Rest</Txt>
          <Txt testID="wk3-clock" accessibilityRole="timer" style={[st.clock, large && st.clockLarge]}>{clock(left)}</Txt>
        </Arrive>
        <Pill testID="wk3-more-rest" label="Add 30 seconds" onPress={() => act({ type: 'moreRest', now: Date.now() })} style={st.start} />
      </View>
      <View pointerEvents="none" style={picture ? [st.nextUp, { minHeight: art }] : null}>
        {/* A new movement shows how it starts, so the bar and the room can be made ready during the rest. */}
        {picture ? <View style={[StyleSheet.absoluteFill, { marginHorizontal: bleed }]}><Reference move={m.id} step="setup" turn={0} still label={`${m.name}, start position`} /></View> : null}
        <Txt size="name" face="strong">{isNew ? `Next: ${m.name.toLowerCase()}` : `Next: set ${s.at.set + 1} of ${m.sets}`}</Txt>
        <Txt size="hint" soft>{`${reps(x.reps)}, ${loadText(x.weight)}`}</Txt>
      </View>
    </View>
  );
}

function Numbers({ s, act }: { s: State; act: Act }) {
  const m = moveOf(s), ink = useTone(), list = s.sets[s.at.move], x = list[s.editing], was = s.before?.[s.at.move][s.editing];
  const later = list.map((_, i) => i).filter((i) => i > s.editing && !list[i].logged), altered = !!s.before && s.before !== s.sets && s.before.some((l, i) => l.some((y, j) => y.reps !== s.sets[i][j].reps || y.weight !== s.sets[i][j].weight));
  const told = !was || !altered ? '' : was.weight !== x.weight && later.length ? `Set ${later.map((i) => i + 1).join(' and ')} will use ${loadText(x.weight)} too` : `Set ${s.editing + 1} was ${reps(was.reps)}, ${loadText(was.weight)}`;
  return (
    <ScrollView style={st.fill} contentContainerStyle={st.numbers} showsVerticalScrollIndicator={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.setsRow} contentContainerStyle={st.sets}>
        {list.map((y, i) => (
          <Pressable key={i} testID={`wk3-set-${i + 1}`} accessibilityRole="button" accessibilityState={{ selected: i === s.editing }} aria-pressed={i === s.editing} accessibilityLabel={`Set ${i + 1}, ${reps(y.reps)}, ${loadText(y.weight)}${y.logged ? ', logged' : ''}`} onPress={() => act({ type: 'choose', set: i })}
            style={({ pressed }) => [st.set, i === s.editing && { backgroundColor: ink.quiet }, pressed && st.pressed]}>
            <Txt size="step" face={i === s.editing ? 'bold' : 'text'}>{`Set ${i + 1}`}</Txt><Txt size="note" soft>{y.logged ? 'Logged' : i === s.at.set ? 'Now' : 'Later'}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      <Stepper testID="wk3-reps" label="reps" value={String(x.reps)} onLess={() => act({ type: 'edit', field: 'reps', by: -1 })} onMore={() => act({ type: 'edit', field: 'reps', by: 1 })} />
      {x.weight === null ? <Txt size="body" soft style={st.centre}>Bodyweight, so there is no weight to set</Txt> : <Stepper testID="wk3-weight" label="lb" value={String(x.weight)} onLess={() => act({ type: 'edit', field: 'weight', by: -1 })} onMore={() => act({ type: 'edit', field: 'weight', by: 1 })} />}
      <View style={st.told}>
        <View style={st.fill} accessibilityLiveRegion="polite"><Txt size="note" soft>{told}</Txt></View>
        {altered ? <Pill testID="wk3-put-back" label="Undo" onPress={() => act({ type: 'putBack' })} /> : null}
      </View>
    </ScrollView>
  );
}

function StopPanel({ s, act }: { s: State; act: Act }) {
  const n = loggedSets(s), on = MOVES[s.at.move + 1];
  return (
    <ScrollView style={st.fill} contentContainerStyle={st.stop} showsVerticalScrollIndicator={false}>
      <Txt size="title" style={st.titleFace} accessibilityRole="header">Stop here?</Txt>
      <Txt size="body" soft style={st.under}>{n ? `${n} ${n === 1 ? 'set is' : 'sets are'} logged and will stay.` : 'Nothing is logged yet.'}</Txt>
      <View style={st.choices}>
        <BigButton testID="wk3-keep" kind="quiet" label="Keep going" onPress={() => act({ type: 'close' })} />
        <BigButton testID="wk3-skip" kind="quiet" label={on ? `Skip to ${on.name.toLowerCase()}` : 'Skip the last sets'} onPress={() => act({ type: 'skip' })} />
        <BigButton testID="wk3-stop-now" kind="quiet" label="Stop for today" onPress={() => act({ type: 'stop' })} />
      </View>
    </ScrollView>
  );
}

const inIt = (m: Move) => `${m.sets} sets of ${m.reps}, ${loadText(m.weight)}`;
function Plan({ s, act, pad }: { s: State; act: Act; pad: Pad }) {
  return (
    <View style={[st.fill, pad]}>
      <ScrollView style={st.fill} contentContainerStyle={st.page} showsVerticalScrollIndicator={false}>
        <View>
          <Txt size="title" style={st.titleFace} accessibilityRole="header">{WORKOUT}</Txt>
          <Txt size="body" soft>{`${MOVES.length} movements, about ${minutes} minutes`}</Txt>
        </View>
        <View style={st.list}>{MOVES.map((m) => <View key={m.id}><Txt size="name" face="strong">{m.name}</Txt><Txt size="body" soft>{inIt(m)}</Txt></View>)}</View>
        <View>
          {canSpeak() ? <SwitchRow testID="wk3-plan-sound" label="Say the cues aloud" note="For when the phone is out of reach" on={s.sound} onPress={() => act({ type: 'sound' })} /> : null}
          <SwitchRow testID="wk3-plan-hands-free" label="Hands-free" note="One tap starts a set. Then the cues move on by themselves." on={s.handsFree} onPress={() => act({ type: 'handsFree' })} />
        </View>
      </ScrollView>
      <BigButton testID="wk3-start" label="Start the workout" note={`${MOVES[0].name} first`} onPress={() => act({ type: 'start' })} />
    </View>
  );
}

const summary = (list: readonly SetEntry[]): string => {
  const done = list.filter((x) => x.logged); if (!done.length) return 'No sets logged';
  const same = done.every((x) => x.weight === done[0].weight);
  return same ? `${done.map((x) => x.reps).join(', ')} reps, ${loadText(done[0].weight)}` : done.map((x) => `${reps(x.reps)}, ${loadText(x.weight)}`).join('\n');
};
function Ending({ s, act, pad }: { s: State; act: Act; pad: Pad }) {
  const stopped = s.screen === 'stopped', n = loggedSets(s), all = s.sets.flat().length;
  return (
    <View style={[st.fill, pad]}>
      <ScrollView style={st.fill} contentContainerStyle={st.page} showsVerticalScrollIndicator={false}>
        <View>
          <Txt size="title" style={st.titleFace} accessibilityRole="header">{stopped ? 'Stopped for now' : 'Workout finished'}</Txt>
          <Txt size="body" soft>{`${n} of ${all} sets logged`}</Txt>
        </View>
        <View style={st.list}>{MOVES.map((m, i) => <View key={m.id}><Txt size="name" face="strong">{m.name}</Txt><Txt size="body" soft>{summary(s.sets[i])}</Txt></View>)}</View>
        <Pill testID="wk3-again" label="Start over" onPress={() => act({ type: 'again' })} style={st.start} />
      </ScrollView>
      {stopped ? <BigButton testID="wk3-resume" label="Carry on" note={`${moveOf(s).name}, set ${s.at.set + 1}`} onPress={() => act({ type: 'resume' })} /> : <Receipt s={s} act={act} />}
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, start: { alignSelf: 'flex-start' }, pressed: { opacity: z.pressed }, centre: { textAlign: 'center' }, under: { marginBottom: z.gap },
  surface: { cursor: 'pointer' } as object,
  header: { flexDirection: 'row', alignItems: 'center', gap: z.gapBig, minHeight: z.target },
  steps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: z.gapBig, marginHorizontal: -z.stepPad }, step: { minHeight: z.target, borderRadius: z.pill, paddingHorizontal: z.stepPad, justifyContent: 'center' },
  cue: { flex: 1, marginVertical: z.gapBig }, cueText: { fontFamily: font.cue, letterSpacing: z.tight },
  hint: { flexDirection: 'row', alignItems: 'center', gap: z.gapBig, minHeight: z.target, marginVertical: z.gapBig },
  pillGap: { height: z.gapBig }, hintLarge: { gap: z.gap, marginVertical: z.gap }, switches: { flexDirection: 'row', gap: z.gapHuge }, count: { fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', gap: z.gap, minHeight: z.bar }, change: { width: z.change, paddingHorizontal: z.gapSmall }, receipt: { justifyContent: 'center' },
  credit: { minHeight: z.creditHigh, justifyContent: 'flex-end', alignItems: 'center' },
  rest: { flex: 1, justifyContent: 'space-between', marginTop: z.gapHuge }, clock: { fontFamily: font.cue, fontSize: z.clock, lineHeight: z.clock, fontVariant: ['tabular-nums'], marginBottom: z.gapBig }, clockLarge: { fontSize: z.clockLarge, lineHeight: z.clockLarge, marginBottom: z.gap },
  nextUp: { justifyContent: 'flex-end' },
  numbers: { gap: z.gapBig, paddingTop: z.gapBig, flexGrow: 1, justifyContent: 'center' }, setsRow: { flexGrow: 0 }, sets: { gap: z.gap, flexGrow: 1 }, set: { flex: 1, minHeight: z.chip, borderRadius: z.pill, paddingHorizontal: z.pillPad, justifyContent: 'center', alignItems: 'center' },
  told: { flexDirection: 'row', alignItems: 'center', gap: z.gap, minHeight: z.target },
  stop: { flexGrow: 1, justifyContent: 'center' }, choices: { gap: z.gap, marginTop: z.gapBig }, titleFace: { fontFamily: font.cue },
  page: { gap: z.gapHuge, paddingTop: z.gapBig, paddingBottom: z.gapHuge }, list: { gap: z.gapBig },
});
