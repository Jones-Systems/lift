// The heart of it: the first plan with its reasons, every movement openable and swappable, then a door into the
// first workout that only opens when asked, after naming the workout and listing what is in it.
import { useContext, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { useLook, Txt } from '../look';
import { buildWorkout, dayNote, dayShort, needsCheck, nextDay, noteText, reasons, upcoming, type Answers, type PlannedMove } from '../model';
import { geo, planGeo as G, round, sp, stroke, thread } from '../tokens';
import { Btn, Choice, Figure, Hand, Heading, InfoDot, Pop, RevealContext, Sheet, SubHeading } from '../ui';
import type { StepProps } from './company';

/* ---------------- the plan ---------------- */

export function PlanStep({ a, set, today, onReading }: StepProps & { today: number; onReading: (reading: boolean) => void }) {
  const { c, short, large } = useLook();
  const w = buildWorkout(a);
  const why = reasons(a);
  // Small phones and large text open with one reason, so the first movement is in view too.
  const lead = short || large ? 1 : 2;
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <Hand index={0} style={s.head}>
        <Txt t="label" tone="soft" center>Made from your answers</Txt>
        <View style={s.nameRow}><Txt t={short || large ? 'title' : 'hero'} center accessibilityRole="header" style={s.shrink}>{w.name}</Txt><InfoDot id="plan" /></View>
      </Hand>
      <Hand index={1} style={s.whys}>
        {(more ? why : why.slice(0, lead)).map((r) => (
          <View key={r.id} style={s.why}>
            <View style={[s.bead, { backgroundColor: c.action }]} />
            <Txt style={s.fill}><Txt t="strong">{`${r.from}, `}</Txt>{r.so}</Txt>
          </View>
        ))}
        {why.length > lead ? <Btn kind="plain" label={more ? 'Fewer reasons' : `${why.length - lead} more reasons`} onPress={() => setMore((x) => !x)} testID="together-why-more" /> : null}
      </Hand>
      <Hand index={2} style={s.tight}>
        <SubHeading title={w.moves.length && needsCheck(a) ? `A short first one: ${w.moves.length === 1 ? '1 movement' : `${w.moves.length} movements`}, about ${w.minutes} minutes` : w.moves.length ? `First workout: ${w.moves.length} movements, ${w.minutes} minutes` : 'Your first workout'} />
        {w.moves.length ? w.moves.map((m) => (
          <MoveRow key={m.slot} move={m} open={open === m.slot} onToggle={() => { setOpen(open === m.slot ? null : m.slot); onReading(open !== m.slot); }}
            onSwap={m.swapTo ? () => set({ swaps: { ...a.swaps, [m.slot]: m.swapTo!.id } }) : undefined} />
        )) : <View style={[s.notice, { backgroundColor: c.careWash }]}><Txt tone="care">Your movements will wait here until you’ve been seen. Tell us in Settings when you’re ready to add them.</Txt></View>}
      </Hand>
      <Hand index={3} style={s.tight}>
        <SubHeading title="Coming up" />
        <ComingUp a={a} today={today} />
      </Hand>
    </>
  );
}

/** The next workouts as beads on one thread; the first is already tied on. */
function ComingUp({ a, today, from = 0 }: { a: Answers; today: number; from?: number }) {
  const { c, large } = useLook();
  const { minutes } = buildWorkout(a);
  const days = upcoming(a.days, today, 3, from);
  return (
    <View style={[s.next, large && s.column]}>
      {large || days.length < 2 ? null : <View style={[s.nextLine, { left: `${50 / days.length}%`, right: `${50 / days.length}%`, backgroundColor: thread.coral }]} />}
      {days.map((n, i) => (
        <View key={`${n.day}-${i}`} style={large ? s.nextRow : s.nextItem}>
          <Pop delay={i * G.cueDelay}>
            <View style={[s.nextBead, { backgroundColor: i === 0 ? c.action : c.cloth, borderColor: i === 0 ? c.action : thread.coral }]}>
              {i === 0 ? <View style={[s.nextCore, { backgroundColor: c.onAction }]} /> : null}
            </View>
          </Pop>
          <View style={s.shrink}>
            <Txt t="strong" center={!large} tone={i === 0 ? 'pickInk' : 'ink'}>{n.when.startsWith('To') ? n.when : n.when.startsWith('Next') ? `Next ${dayShort(n.day)}` : dayShort(n.day)}</Txt>
            <Txt t="small" center={!large} tone="soft">{dayNote(a, n.day, i === 0, minutes)}</Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

function MoveRow({ move, open, onToggle, onSwap }: { move: PlannedMove; open: boolean; onToggle: () => void; onSwap?: () => void }) {
  const { c, large } = useLook();
  const reveal = useContext(RevealContext);
  const row = useRef<View | null>(null);
  const toggle = () => { onToggle(); if (!open) reveal(row.current); };
  return (
    <View ref={row} collapsable={false} style={[s.row, { backgroundColor: open ? c.raised : c.clear, borderColor: open ? c.line : c.clear }]}>
      <Pressable testID={`together-move-${move.slot}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}, ${move.short}`} onPress={toggle}
        style={({ pressed }) => [s.rowHead, open && s.rowHeadOpen, { backgroundColor: pressed ? c.sunken : c.clear }]}>
        {open ? null : <View style={[s.thumb, { backgroundColor: c.sunken }]}><Figure figure={move.id} size={G.thumb} playing={false} /></View>}
        <View style={s.fill}>
          <Txt t={open ? 'heading' : 'strong'}>{move.name}</Txt>
          <Txt t="small" tone="soft">{move.short}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="nav" color={c.soft} />
      </Pressable>
      {open ? (
        <View style={s.rowBody}>
          <View style={s.stage}><Figure figure={move.id} size={G.figure} playing label={`${move.name} demonstration`} /></View>
          {move.gentler ? <View style={[s.gentler, { backgroundColor: c.goodWash }]}><Txt t="label" tone="good" center>{move.gentler}</Txt></View> : null}
          {move.cues.map((cue, i) => (
            <View key={cue} style={s.why}>
              <Pop soft delay={i * G.cueDelay}><View style={[s.cueDot, { backgroundColor: c.goodWash }]}><Txt t="label" tone="good" allowFontScaling={false}>{String(i + 1)}</Txt></View></Pop>
              <Txt style={s.fill}>{cue}</Txt>
            </View>
          ))}
          <View style={[s.sets, large && s.column]}>
            {move.sets.map((x, i) => (
              <Pop soft key={i} delay={i * G.cueDelay} style={large ? undefined : move.sets.length > 3 ? s.half : s.fill}>
                <View style={[s.set, { backgroundColor: c.sunken }]}>
                  <Txt t="label" tone="soft" center>{`Set ${i + 1}`}</Txt>
                  <Txt t="strong" center>{x.count}</Txt>
                  <Txt t="small" center tone="soft">{x.load}</Txt>
                </View>
              </Pop>
            ))}
          </View>
          {onSwap && move.swapTo ? <Btn kind="soft" icon="repeat" label={`Swap for ${move.swapTo.name.toLowerCase()}`} onPress={() => { onSwap(); reveal(row.current); }} testID={`together-swap-${move.slot}`} />
            : move.gentler ? <Txt t="small" tone="soft" center>This is the gentlest version we have, so there’s nothing to swap.</Txt> : null}
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- the door ---------------- */

export type Arrival = { kind: 'started' } | { kind: 'saved'; when: string; nudge: boolean } | { kind: 'later' };

export function DoorStep({ a, today, onArrive, onStart }: { a: Answers; today: number; onArrive: (arrival: Arrival) => void; onStart: () => void }) {
  const { c, large } = useLook();
  const w = buildWorkout(a);
  const [nudge, setNudge] = useState(false);
  const when = nextDay(a.days, today);
  return (
    <>
      <Heading title="Whenever you’re ready" lead={w.moves.length ? `“${w.name}” will wait. Nothing starts by itself.` : 'Your plan will wait until you’ve been seen.'} />
      {w.moves.length ? (
        <Hand index={1}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.railOut} contentContainerStyle={s.rail}>
            {w.moves.map((m) => (
              <View key={m.slot} style={[s.peek, large && s.peekLarge]} accessible accessibilityLabel={m.name}>
                <View style={[s.peekArt, { backgroundColor: c.sunken }]}><Figure figure={m.id} size={G.peek} playing={false} /></View>
                <Txt t="label" center>{m.name}</Txt>
              </View>
            ))}
          </ScrollView>
        </Hand>
      ) : null}
      {w.moves.length ? (
        <Hand index={2}>
          <Choice multi title="Remind me that morning" detail="Your phone will ask you first." picked={nudge} onPress={() => setNudge((x) => !x)} testID="together-nudge" />
        </Hand>
      ) : null}
      {needsCheck(a) && w.moves.length ? <Txt t="small" tone="soft" center>We’ve left out what needs checking first.</Txt> : null}
      <View style={s.push} />
      <Hand index={3} style={s.actions}>
        {w.moves.length ? <Btn label={`Save it for ${when}`} onPress={() => onArrive({ kind: 'saved', when, nudge })} testID="together-door-save" />
          : <Btn label="Look around" onPress={() => onArrive({ kind: 'later' })} testID="together-door-look" />}
        {w.moves.length ? <Btn kind="soft" label="I’d like to start today" onPress={onStart} testID="together-door-start" /> : null}
      </Hand>
    </>
  );
}

/** Names the workout and lists it before anything can begin. */
export function StartSheet({ a, visible, onClose, onConfirm }: { a: Answers; visible: boolean; onClose: () => void; onConfirm: () => void }) {
  const { c } = useLook();
  const w = buildWorkout(a);
  return (
    <Sheet visible={visible} title={`Start “${w.name}” now?`} onClose={onClose} testID="together-start-sheet"
      footer={<><Btn label={`Yes, start “${w.name}”`} onPress={onConfirm} testID="together-start-yes" /><Btn kind="soft" label="Not yet" onPress={onClose} testID="together-start-no" /></>}>
      <Txt center tone="soft">{`About ${w.minutes} minutes. Stop whenever you like.`}</Txt>
      {w.moves.map((m) => (
        <View key={m.slot} style={s.listed}>
          <View style={[s.thumb, { backgroundColor: c.sunken }]}><Figure figure={m.id} size={G.thumb} playing={false} /></View>
          <View style={s.fill}><Txt t="strong">{m.name}</Txt><Txt t="small" tone="soft">{m.short}</Txt></View>
        </View>
      ))}
    </Sheet>
  );
}

export function ArriveStep({ a, arrival, today }: { a: Answers; arrival: Arrival; today: number }) {
  const { c } = useLook();
  const w = buildWorkout(a);
  const note = a.company === 'solo' ? noteText(a) : null;
  const [told, setTold] = useState(false);
  const first = w.moves[0];
  if (arrival.kind === 'started' && first) {
    return (
      <>
        <Heading title={first.name} lead={`${first.short}. Nothing is timed until you begin.`} />
        <Hand index={1} style={s.stage}><Figure figure={first.id} size={G.figure} playing label={`${first.name} demonstration`} /></Hand>
        <View style={s.push} />
        <Hand index={2}><Btn label="Begin when you’re ready" onPress={() => setTold(true)} testID="together-begin" /></Hand>
        {told ? <Told text="Your first set opens here." /> : null}
      </>
    );
  }
  return (
    <>
      <Heading title={arrival.kind === 'saved' ? `Ready for ${arrival.when}` : 'Your plan is ready'} />
      <Hand index={0}><Txt center tone="soft">
        {arrival.kind === 'saved' ? `“${w.name}” is saved for ${arrival.when}.${arrival.nudge ? ' We’ll ask your phone about a reminder.' : ''}` : 'Your plan is on the Today screen, whenever you want it.'}
      </Txt></Hand>
      {note ? <Hand index={1}><View style={[s.noteCard, { backgroundColor: c.pick }]}><Txt t="heading" center tone="pickInk">{note}</Txt></View></Hand> : null}
      {w.moves.length ? <Hand index={1}><ComingUp a={a} today={today} from={arrival.kind === 'saved' ? 1 : 0} /></Hand> : null}
      {first ? (
        <Hand index={2} style={s.listed}>
          <View style={[s.thumb, { backgroundColor: c.sunken }]}><Figure figure={first.id} size={G.thumb} playing={false} /></View>
          <View style={s.fill}><Txt t="strong">{`Starts with ${first.name.toLowerCase()}`}</Txt><Txt t="small" tone="soft">{`${w.moves.length} ${w.moves.length === 1 ? 'movement' : 'movements'}, about ${w.minutes} minutes`}</Txt></View>
        </Hand>
      ) : null}
      <View style={s.push} />
      <Hand index={3} style={s.actions}>
        <Btn label="Go to Today" onPress={() => setTold(true)} testID="together-today" />
        {told ? <Told text="Your Today screen opens here." /> : null}
      </Hand>
    </>
  );
}

function Told({ text }: { text: string }) {
  const { c } = useLook();
  return <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: c.goodWash }]}><Txt t="small" tone="good" center>{text}</Txt></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  head: { gap: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  whys: { gap: sp.s6 },
  why: { flexDirection: 'row', gap: sp.s10, alignItems: 'flex-start' },
  bead: { width: sp.s10, height: sp.s10, borderRadius: round.full, marginTop: sp.s8 },
  tight: { gap: sp.s6 },
  row: { borderRadius: round.card, borderWidth: stroke.line },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s6, paddingHorizontal: sp.s8, borderRadius: round.card, minHeight: G.row },
  rowHeadOpen: { paddingHorizontal: sp.s16, paddingTop: sp.s12 },
  thumb: { width: G.thumbBox, height: G.thumbBox, borderRadius: round.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rowBody: { paddingHorizontal: sp.s16, paddingBottom: sp.s16, gap: sp.s10 },
  stage: { alignItems: 'center' },
  gentler: { borderRadius: round.chip, paddingHorizontal: sp.s14, paddingVertical: sp.s8 },
  cueDot: { width: sp.s28, height: sp.s28, borderRadius: round.full, alignItems: 'center', justifyContent: 'center' },
  half: { flexGrow: 1, flexBasis: '45%' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, paddingTop: sp.s4 },
  column: { flexDirection: 'column' },
  set: { borderRadius: round.chip, paddingVertical: sp.s10, paddingHorizontal: sp.s6 },
  next: { flexDirection: 'row', gap: sp.s10 },
  nextItem: { flex: 1, alignItems: 'center', gap: sp.s4 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  nextLine: { position: 'absolute', top: (G.dayBead - G.dayLine) / 2, height: G.dayLine, borderRadius: round.full },
  nextCore: { width: sp.s14, height: sp.s14, borderRadius: round.full },
  nextBead: { width: G.dayBead, height: G.dayBead, borderRadius: round.full, borderWidth: stroke.pick, alignItems: 'center', justifyContent: 'center' },
  notice: { borderRadius: round.soft, padding: sp.s14 },
  rail: { gap: sp.s10, paddingHorizontal: geo.gutter },
  railOut: { marginHorizontal: -geo.gutter },
  peek: { width: G.peekBox, gap: sp.s4, alignItems: 'center' },
  peekLarge: { width: G.peekLarge },
  peekArt: { width: G.peekBox, height: G.peekBox, borderRadius: round.card, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  push: { flexGrow: 1 },
  actions: { gap: sp.s10 },
  listed: { flexDirection: 'row', gap: sp.s12, alignItems: 'center' },
  noteCard: { borderRadius: round.soft, padding: sp.s16 },
});
