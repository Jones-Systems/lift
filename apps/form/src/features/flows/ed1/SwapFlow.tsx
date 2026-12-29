// Swap this exercise: from the exercise itself, one tap says why, the same person shows each replacement, and one more
// tap puts it in, for today or from now on. The screen turns deep green while a movement is only being tried.
import { useCallback, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stage } from './figure/Stage';
import { SHARED, size, tones, type Tone } from './look';
import {
  canUndo, changes, DAYS, nameOf, NEXT, nextSet, nextTime, optionsNow, reasonText, reduce, setsLeft, slotDone, slotOf, spanOf, stateNamed, swapNote, TODAY, usualSpan, weightText,
  type Action, type Reason, type Slot, type State,
} from './model';
import { list, mainMuscles, moveOf, sentence, type Move } from './moves';
import { Arrive, Glyph, Link, Main, Pill, Round, Row, Skin, Txt, useSkin } from './ui';

type Send = Dispatch<Action>;
const param = (name: string): string | null => {
  try { return Platform.OS === 'web' ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; }
};
const TEXT: Record<string, number> = { large: 1.4, ax2: 1.94 };
/** With larger text the page scrolls, and the person keeps a window of this height. */
const WINDOW = 210;
const NONE: readonly Move[] = [];

function useCalm(): boolean {
  const asked = param('motion'), [calm, setCalm] = useState(asked === 'reduced');
  useEffect(() => {
    if (asked) return undefined;
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (on) setCalm(x); }).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => { on = false; sub?.remove(); };
  }, [asked]);
  return calm;
}

export function SwapFlow({ initial, scale = TEXT[param('text') ?? ''] ?? 1 }: { initial?: string; scale?: number }) {
  const [s, send] = useReducer(reduce, initial ?? param('state'), stateNamed);
  const { height } = useWindowDimensions(), inset = useSafeAreaInsets(), calm = useCalm();
  const [head, setHead] = useState(150), [foot, setFoot] = useState(300), [plays, setPlays] = useState(0), [moving, setMoving] = useState(false);
  const slot = slotOf(s), now = moveOf(slot.move), pick = s.mode === 'choose' && s.pick ? moveOf(s.pick) : null, seen = pick ?? now;
  const tone: Tone = s.mode === 'why' || s.mode === 'choose' ? 'trying' : 'in', c = tones[tone], last = slot.undo[slot.undo.length - 1];
  const compact = height < 740, roomy = scale > 1.2, shown = nameOf(s);
  useEffect(() => {
    if (Platform.OS !== 'web' || window.parent === window) return undefined;
    // After the gallery has sent the page's own name.
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: shown }, '*'), 0);
    return () => clearTimeout(id);
  }, [shown]);
  const again = useCallback(() => setPlays((n) => n + 1), []);
  const showAgain = <Round testID="ed1-again" label={`Show ${seen.name.toLowerCase()} again`} icon="again" onPress={again} disabled={moving} />;

  const top = (
    <View pointerEvents="box-none" onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={[st.head, { paddingTop: Math.max(inset.top, compact ? 10 : 18) }]}>
      {tone === 'trying' ? <TryingHead s={s} send={send} /> : <ExerciseHead s={s} send={send} />}
    </View>
  );
  const bottom = (
    <View pointerEvents="box-none" onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={[st.foot, { paddingBottom: Math.max(inset.bottom, compact ? 12 : 22) }]}>
      {s.mode === 'why' ? <Arrive key="why"><Why s={s} send={send} /></Arrive>
        : s.mode === 'choose' ? <Arrive key="choose"><Choose s={s} send={send} again={showAgain} replay={again} /></Arrive>
          : <Log s={s} send={send} again={showAgain} />}
    </View>
  );
  return (
    <Skin.Provider value={{ c, scale, calm, compact }}>
      <View testID="ed1" style={[st.page, { backgroundColor: c.ground }]}>
        <View style={st.phone}>
          <Stage move={seen} against={pick ? now : last ? moveOf(last.move) : null} marked={!!pick} tone={tone} top={head} bottom={roomy ? Math.max(0, height - head - WINDOW) : foot}
            endFar={!!pick} soon={s.mode === 'choose' ? optionsNow(s) : NONE} plays={plays} reduceMotion={calm} onMoving={setMoving} label={`A person doing a ${seen.name.toLowerCase()}`} />
          {s.mode === 'list' ? <Whole s={s} send={send} />
            : roomy ? <ScrollView style={StyleSheet.absoluteFill} contentContainerStyle={st.tall}>{top}<View style={st.window} /><View style={{ backgroundColor: c.ground }}>{bottom}</View></ScrollView>
              : <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, st.apart]}>{top}{bottom}</View>}
        </View>
      </View>
    </Skin.Provider>
  );
}

function ExerciseHead({ s, send }: { s: State; send: Send }) {
  const { c } = useSkin(), slot = slotOf(s), m = moveOf(slot.move), note = swapNote(slot), place = `${s.at + 1} of ${s.slots.length}`;
  return (
    <>
      <Row style={st.between}>
        <Pill testID="ed1-list" icon="list" label={`Exercise ${place}. See the whole workout`} words={place} onPress={() => send({ type: 'list' })} />
        <Row>
          <Round testID="ed1-before" icon="left" tone="bare" label="Previous exercise" disabled={s.at === 0} onPress={() => send({ type: 'go', at: s.at - 1 })} />
          <Round testID="ed1-after" icon="right" tone="bare" label="Next exercise" disabled={s.at === s.slots.length - 1} onPress={() => send({ type: 'go', at: s.at + 1 })} />
        </Row>
      </Row>
      <Row style={[st.between, st.start]}>
        <Txt role="title" heading testID="ed1-title" style={st.title}>{m.name}</Txt>
        {setsLeft(slot) && !slot.skipped ? <Pill testID="ed1-swap" icon="swap" label={`Swap ${m.name.toLowerCase()}`} words="Swap" solid onPress={() => send({ type: 'why' })} /> : null}
      </Row>
      {note ? <Arrive key={note}><Note slot={slot} at={s.at} send={send} note={note} /></Arrive> : <Txt color={c.soft}>{sentence(list(mainMuscles(m)))}</Txt>}
    </>
  );
}
/** What changed, with the way back beside it. */
function Note({ slot, at, send, note }: { slot: Slot; at: number; send: Send; note: string }) {
  const swapped = !slot.skipped && slot.undo.length > 0, span = spanOf(slot);
  return (
    <>
      <Txt live testID={`ed1-note-${at}`}>{note}</Txt>
      <Row style={st.links}>
        {slot.skipped ? <Link testID={`ed1-unskip-${at}`} icon="undo" label="Bring it back" onPress={() => send({ type: 'unskip', at })} /> : null}
        {swapped && canUndo(slot) ? <Link testID={`ed1-undo-${at}`} icon="undo" label="Undo the swap" words="Undo" onPress={() => send({ type: 'undo', at })} /> : null}
        {swapped ? <Link testID={`ed1-span-${at}`} label={span === 'today' ? 'Use it from now on' : 'Make it just today'} onPress={() => send({ type: 'span', at, span: span === 'today' ? 'always' : 'today' })} /> : null}
      </Row>
    </>
  );
}

function TryingHead({ s, send }: { s: State; send: Send }) {
  const now = moveOf(slotOf(s).move), name = now.name.toLowerCase();
  return (
    <>
      <Row><Pill testID="ed1-keep" icon="close" label={`Keep ${name}`} onPress={() => send({ type: 'keep' })} /></Row>
      <Txt role="title" heading testID="ed1-title" style={st.trying}>{s.mode === 'why' ? `Swap ${name}` : `Instead of ${name}`}</Txt>
      {s.mode === 'choose' && s.reason ? (
        <Row style={st.links}>
          <Txt testID="ed1-reason" style={st.shrink}>{reasonText(now, s.reason)}.</Txt>
          <Link testID="ed1-change" label="Change the reason" words="Change" onPress={() => send({ type: 'back' })} />
        </Row>
      ) : <Row style={st.ask}><Txt>What’s in the way?</Txt></Row>}
    </>
  );
}

function Why({ s, send }: { s: State; send: Send }) {
  const { c } = useSkin(), now = moveOf(slotOf(s).move);
  const pill = (reason: Reason, words: string, id: string) => (
    <Pill key={id} testID={`ed1-why-${id}`} label={reasonText(now, reason)} words={words} solid={JSON.stringify(reason) === JSON.stringify(s.reason)} onPress={() => send({ type: 'reason', reason })} />
  );
  return (
    <View style={st.why}>
      <View style={st.wrap}>
        {now.busy ? pill({ kind: 'taken' }, now.busy, 'taken') : null}
        {pill({ kind: 'dislike' }, 'Don’t like it', 'dislike')}
      </View>
      {now.needs.length ? (
        <View style={st.group}>
          <Txt color={c.soft}>Equipment</Txt>
          <View style={st.wrap}>
            {now.needs.some((k) => k !== 'dumbbells') ? pill({ kind: 'only', have: 'dumbbells' }, 'Only dumbbells', 'dumbbells') : null}
            {pill({ kind: 'only', have: 'nothing' }, 'None at all', 'nothing')}
          </View>
        </View>
      ) : null}
      <View style={st.group}>
        <Txt color={c.soft}>Something is sore</Txt>
        <View style={st.wrap}>{now.loads.slice(0, 3).map((where) => pill({ kind: 'sore', where }, sentence(where), where.replace(' ', '-')))}</View>
      </View>
      <Row><Link testID="ed1-skip" label="Skip it today" onPress={() => send({ type: 'skip' })} /></Row>
    </View>
  );
}

function Choose({ s, send, again, replay }: { s: State; send: Send; again: ReactNode; replay: () => void }) {
  const { c, compact, scale } = useSkin(), slot = slotOf(s), now = moveOf(slot.move), options = optionsNow(s), usual = usualSpan(s.reason), sore = s.reason?.kind === 'sore' ? s.reason.where : null;
  if (!options.length) {
    return (
      <View style={st.why}>
        <Txt>{sore ? `Everything close to ${now.name.toLowerCase()} also asks a lot of your ${sore}. It’s fine to leave it out today.` : `Nothing close to ${now.name.toLowerCase()} fits that.`}</Txt>
        <Main testID="ed1-skip" label="Skip it today" sub={`${moveOf(slot.plan).name} is back on ${NEXT}`} onPress={() => send({ type: 'skip' })} />
        <Row><Link testID="ed1-other" label="Give another reason" onPress={() => send({ type: 'back' })} /></Row>
      </View>
    );
  }
  return (
    <View style={st.choose}>
      <View style={st.replay}>{again}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Replacements" style={st.options}>
        {options.map((m) => <Option key={m.id} m={m} on={m.id === s.pick} from={now} s={s} onPress={() => (m.id === s.pick ? replay() : send({ type: 'pick', id: m.id }))} />)}
      </View>
      {options.length === 1 && !sore ? <Txt role="note" color={c.soft}>That’s the only close match.</Txt> : null}
      {sore ? (
        <Row style={st.links}>
          <Txt role="note" color={c.soft} style={st.shrink}>{compact ? 'Still sore?' : 'If this one hurts too, stop.'}</Txt>
          <Link testID="ed1-skip" label="Skip it today" onPress={() => send({ type: 'skip' })} />
        </Row>
      ) : null}
      <Row style={[st.two, scale > 1.2 && st.over]}>
        <Main testID="ed1-today" strong={usual === 'today'} label="Just today" sub={`${compact ? moveOf(slot.plan).short : moveOf(slot.plan).name} on ${NEXT}`} style={scale > 1.2 ? null : st.half} onPress={() => send({ type: 'swap', span: 'today' })} />
        <Main testID="ed1-always" strong={usual === 'always'} label="From now on" sub={compact ? 'Tue and Fri' : DAYS} style={scale > 1.2 ? null : st.half} onPress={() => send({ type: 'swap', span: 'always' })} />
      </Row>
    </View>
  );
}
function Option({ m, on, from, s, onPress }: { m: Move; on: boolean; from: Move; s: State; onPress: () => void }) {
  const { c, compact, scale } = useSkin(), what = changes(from, m, s.reason, setsLeft(slotOf(s)));
  return (
    <Pressable testID={`ed1-option-${m.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={on ? `${m.name}. ${what.muscles} ${what.fit} ${what.sets}` : `${m.name}. ${m.gist}`} onPress={onPress}
      style={({ pressed }) => [st.option, on && [st.optionOn, { backgroundColor: c.quiet }], pressed && st.pressed]}>
      <Txt role="name">{m.name}</Txt>
      {on ? (
        <View style={st.what}>
          <Row style={st.first}><View style={[st.dot, { marginTop: 6 * scale }]} /><Txt role="note" style={st.shrink}>{what.muscles}</Txt></Row>
          <Txt role="note">{what.fit}</Txt>
          <Txt role="note">{what.sets}</Txt>
        </View>
      ) : compact ? null : <Txt role="note" color={c.soft}>{m.gist}</Txt>}
    </Pressable>
  );
}

function Log({ s, send, again }: { s: State; send: Send; again: ReactNode }) {
  const { c, scale, compact } = useSkin(), slot = slotOf(s), m = moveOf(slot.move), done = slotDone(slot), current = slot.sets[s.set];
  // The set being changed may belong to the movement that was here before the swap.
  const old = current && current.move !== slot.move ? moveOf(current.move) : null, [fixing, setFixing] = useState(false);
  const saving = fixing && !!current && !slot.skipped, off = slot.skipped || (done && !saving), lb = old ? current!.lb : slot.lb;
  const open = s.slots.map((x, i) => (i !== s.at && !slotDone(x) ? i : -1)).filter((i) => i >= 0), next = open.find((i) => i > s.at) ?? open[0];
  return (
    <View style={[st.log, compact && st.logTight]}>
      <Row style={st.between}><Txt role="cue" style={st.shrink}>{(saving && old ? old : m).cue}</Txt>{again}</Row>
      <Row style={slot.skipped && st.faint}>
        {slot.sets.map((x, i) => {
          const on = i === s.set && !off, mine = !x || x.move === slot.move, name = mine ? `Set ${i + 1}` : moveOf(x.move).short;
          return (
            <Pressable key={i} testID={`ed1-set-${i}`} accessibilityRole="button" accessibilityState={{ selected: on }} disabled={slot.skipped || (!x && i !== nextSet(slot))}
              accessibilityLabel={`${mine ? name : `${moveOf(x.move).name}, set ${i + 1}`}. ${x ? `Done, ${x.reps} reps, ${weightText(moveOf(x.move), x.lb)}. Change it` : on ? 'Now' : 'To do'}`}
              onPress={() => { setFixing(!!x); send({ type: 'set', set: i }); }} style={[st.set, on && { backgroundColor: c.fill }]}>
              <Row style={st.tick}>{x ? <Glyph name="check" points={17} color={c.main} /> : null}<Txt role="tag" color={x || on ? c.ink : c.soft} numberOfLines={1} style={st.shrink}>{name}</Txt></Row>
              <Txt role="count" color={x || on ? c.ink : c.soft} numberOfLines={1}>{x ? (x.lb === null ? `${x.reps} reps` : `${x.reps} × ${x.lb}`) : on ? 'Now' : 'To do'}</Txt>
            </Pressable>
          );
        })}
      </Row>
      <View style={[scale > 1.6 ? st.stack : st.pair, slot.skipped && st.faint]}>
        <Step id="reps" value={String(slot.reps)} unit={(saving && old ? old : m).eachLeg ? 'each leg' : 'reps'} disabled={off} send={send} />
        {lb === null ? <View style={[st.step, scale <= 1.6 && st.half]}><Txt role="name" style={st.mid}>Bodyweight</Txt></View>
          : <Step id="weight" value={String(lb)} unit={(old ?? m).weight?.each ? 'lb each' : 'lb'} disabled={off || !!old} send={send} />}
      </View>
      {!off ? <Main testID="ed1-log" label={saving ? `Save set ${s.set + 1}` : `Log set ${s.set + 1}`} onPress={() => { setFixing(false); send({ type: 'log' }); }} />
        : next !== undefined ? <Main testID="ed1-next" label={`Go to ${moveOf(s.slots[next].move).name.toLowerCase()}`} onPress={() => send({ type: 'go', at: next })} />
          : <Main testID="ed1-finish" label="Finish" onPress={() => send({ type: 'list' })} />}
    </View>
  );
}
function Step({ id, value, unit, disabled, send }: { id: 'reps' | 'weight'; value: string; unit: string; disabled: boolean; send: Send }) {
  const reps = id === 'reps', { scale } = useSkin();
  return (
    <View style={[st.step, scale <= 1.6 && st.half]}>
      <Round testID={`ed1-${id}-less`} tone="fill" icon="minus" label={reps ? 'One rep fewer' : 'Less weight'} disabled={disabled} onPress={() => send({ type: id, by: -1 })} />
      <View accessible accessibilityLabel={`${value} ${unit}`} style={st.mid}><Txt role="big" style={st.center} testID={`ed1-${id}`}>{value}</Txt><Txt role="small" style={st.center}>{unit}</Txt></View>
      <Round testID={`ed1-${id}-more`} tone="fill" icon="plus" label={reps ? 'One rep more' : 'More weight'} disabled={disabled} onPress={() => send({ type: id, by: 1 })} />
    </View>
  );
}

function amount(slot: Slot): string | null {
  const done = slot.sets.filter((x) => x).length, all = slot.sets.length, m = moveOf(slot.move);
  if (slot.skipped) return null;
  return done === all ? `${done} sets done` : done ? `${done} of ${all} sets done` : `${all} sets of ${m.reps}${m.eachLeg ? ' each leg' : ''}`;
}
/** Today's workout with every change in its place, and what next time holds. */
function Whole({ s, send }: { s: State; send: Send }) {
  const { c } = useSkin(), usual = stateNamed(null).slots;
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: c.ground }]} contentContainerStyle={st.whole}>
      {s.finished ? null : <Row><Pill testID="ed1-close" icon="left" label={`Back to ${moveOf(slotOf(s).move).name.toLowerCase()}`} onPress={() => send({ type: 'close' })} /></Row>}
      <Txt role="title" heading testID="ed1-title">{s.finished ? 'Workout done' : TODAY}</Txt>
      <View style={st.rows}>
        {s.slots.map((slot, i) => {
          const note = swapNote(slot), sets = amount(slot), name = moveOf(slot.move).name;
          return (
            <View key={i}>
              <Pressable testID={`ed1-open-${i}`} accessibilityRole="button" accessibilityLabel={`Open ${name.toLowerCase()}`} onPress={() => send({ type: 'go', at: i })} style={({ pressed }) => [st.open, pressed && st.pressed]}>
                <View style={st.shrink}><Txt role="big">{name}</Txt>{sets ? <Txt color={c.soft}>{sets}</Txt> : null}</View>
                <Glyph name="right" color={c.soft} />
              </Pressable>
              {note ? <Note slot={slot} at={i} send={send} note={note} /> : null}
            </View>
          );
        })}
      </View>
      <View style={st.later}>
        <Txt role="name">Next time, {NEXT}</Txt>
        {nextTime(s).map((id, i) => <Txt key={i} testID={`ed1-later-${i}`}>{moveOf(id).name}{id !== usual[i].plan ? `, instead of ${moveOf(usual[i].plan).name.toLowerCase()}` : ''}</Txt>)}
      </View>
      {s.finished ? <Main testID="ed1-restart" label="Start this example again" strong={false} onPress={() => send({ type: 'again' })} /> : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', maxWidth: size.most, overflow: 'hidden' }, apart: { justifyContent: 'space-between' }, tall: { flexGrow: 1, justifyContent: 'space-between' }, window: { height: WINDOW },
  head: { paddingHorizontal: size.gutter, gap: 4 }, foot: { paddingHorizontal: size.gutter }, between: { justifyContent: 'space-between' }, start: { alignItems: 'flex-start', marginTop: 4 }, title: { flex: 1, paddingTop: 5 }, trying: { paddingTop: 8 },
  ask: { minHeight: size.target }, links: { columnGap: 20, rowGap: 0, flexWrap: 'wrap' }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, pressed: { opacity: 0.65 }, faint: { opacity: 0.4 },
  why: { gap: 14 }, group: { gap: 6 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: size.gap },
  choose: { gap: 10 }, replay: { position: 'absolute', right: 0, top: -58 }, options: { gap: 2, marginHorizontal: -14 },
  option: { minHeight: size.target, justifyContent: 'center', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 }, optionOn: { paddingVertical: 11 },
  what: { gap: 3, marginTop: 3 }, first: { alignItems: 'flex-start' }, dot: { width: 11, height: 11, borderRadius: 6, marginTop: 6, backgroundColor: SHARED },
  two: { alignItems: 'stretch' }, over: { flexDirection: 'column' }, half: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  log: { gap: 12 }, logTight: { gap: 8 }, set: { flex: 1, minHeight: 58, borderRadius: 18, paddingHorizontal: 12, justifyContent: 'center' }, tick: { gap: 4 },
  pair: { flexDirection: 'row', gap: 14 }, stack: { gap: 12 }, step: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }, mid: { flex: 1, textAlign: 'center' },
  whole: { padding: size.gutter, paddingTop: 18, gap: 18 }, rows: { gap: 14 }, open: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, later: { gap: 6, paddingTop: 6 },
});
