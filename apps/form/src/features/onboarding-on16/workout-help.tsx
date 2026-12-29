// What a pause offers: help when someone feels unwell, when a movement does not suit them, or when they have a question.
// Leaving always keeps what was done.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../shared/icons';
import { useFlow } from './flow';
import type { Answers, Move } from './model';
import { UrgentBody } from './questions';
import { face, gap, size } from './settings';
import { Button, Chips, Opens, Txt, useEnv } from './ui';
import { amountText, clockText, easierSet, endOfSet, heldText, otherWay, rowAt, rowText, setsDone, setsPlanned, type Session } from './workout-model';
import { dim } from './tokens';

type Acts = Readonly<{ close: () => void; onSwap: (a: Answers) => void; onEasier: () => void; onSkip: () => void; onEnd: () => void }>;
type Room = 'menu' | 'unwell' | 'fit' | 'coach';

/** While this is open, time stands still. */
export function PauseBody({ session, seconds, onOpen, onClosed, ...acts }: Acts & { session: Session; seconds: number; onOpen: () => void; onClosed: () => void }) {
  const { answers, update } = useFlow(), { tone } = useEnv(), [room, setRoom] = useState<Room>('menu'), n = setsDone(session), move = session.parts[session.at.part].move;
  useEffect(() => { onOpen(); return onClosed; }, [onOpen, onClosed]);
  if (room !== 'menu') {
    return (
      <Opens key={room} style={s.room}>
        <Pressable testID="on16-pause-back" accessibilityRole="button" accessibilityLabel="Back to the pause" onPress={() => setRoom('menu')} style={({ pressed }) => [s.backRow, pressed && { opacity: dim.workoutHelp.inline.opacity }]}><Icon name="arrow-left" size={20} color={tone.action} /><Txt role="smallStrong" color={tone.action}>Back</Txt></Pressable>
        {room === 'unwell' ? <Unwell onEnd={acts.onEnd} /> : room === 'fit' ? <Fit session={session} {...acts} /> : <Coach session={session} move={move} />}
      </Opens>
    );
  }
  return (
    <View style={s.room}>
      <Txt soft>{`${clockText(seconds)} so far, ${n} of ${setsPlanned(session)} sets done. Take the time you need.`}</Txt>
      <Button label="Carry on" onPress={acts.close} testID="on16-carry-on" />
      <View style={s.rows}>
        <Row title="Not feeling well" text="When to stop, and where to get help" onPress={() => setRoom('unwell')} testID="on16-help-unwell" />
        <Row title="This isn’t working for me" text="Swap it, make it easier or leave it out" onPress={() => setRoom('fit')} testID="on16-help-fit" />
        <Row title="Ask the coach" text="About this movement, your weight or the plan" onPress={() => setRoom('coach')} testID="on16-help-coach" />
      </View>
      <View style={s.ends}>
        <Chips single label="How the app looks" testID="on16-workout-look" options={[{ id: 'standard', title: 'Standard' }, { id: 'easy', title: 'Easier to see' }]} selected={[answers.look]} onToggle={(look) => update({ look })} />
        <Button kind="plain" label="End here" onPress={acts.onEnd} testID="on16-end-here" />
      </View>
    </View>
  );
}
function Row({ title, text, onPress, testID }: { title: string; text: string; onPress: () => void; testID: string }) {
  const { tone } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} onPress={onPress} style={({ pressed }) => [s.row, { backgroundColor: pressed ? tone.liftOn : tone.lift }]}><View style={s.fill}><Txt role="strong">{title}</Txt><Txt role="small" soft>{text}</Txt></View><Icon name="chevron-right" size={24} color={tone.soft} /></Pressable>;
}

function Unwell({ onEnd }: { onEnd: () => void }) {
  return <><Button kind="soft" label="End the workout" onPress={onEnd} testID="on16-unwell-end" style={s.endNow} /><UrgentBody /><Txt>If it is none of these and you still don’t feel right, sit down, and leave the rest for another day. What you did is kept.</Txt></>;
}

function Fit({ session, onSwap, onEasier, onSkip }: Acts & { session: Session }) {
  const { answers } = useFlow(), part = session.parts[session.at.part], { move } = part, row = rowAt(session), other = otherWay(move, answers), easier = { ...row, ...easierSet(row, answers.unit) }, open = part.sets.some((x) => !x.done);
  return (
    <>
      <Txt role="heading">{move.name}</Txt>
      <Txt soft>If something hurts, leave this movement out today.</Txt>
      <View style={s.rows}>
        {other && open ? <Row title={`Swap it for ${lower(other.move.name)}`} text={other.move.why} onPress={() => onSwap(other.answers)} testID="on16-fit-swap" /> : null}
        {open && easier.amount < row.amount ? <Row title="Make it easier" text={`${amountText(easier, move)} instead of ${row.amount}${easier.load !== null && easier.load !== row.load ? `, and ${rowText(easier, move, answers.unit).split(' · ')[1]}` : ''}`} onPress={onEasier} testID="on16-fit-easier" /> : null}
        <Row title="Leave it out today" text="The rest of the workout stays as it is" onPress={onSkip} testID="on16-fit-skip" />
      </View>
    </>
  );
}
const lower = (name: string) => `${name.charAt(0).toLowerCase()}${name.slice(1)}`;

/** Suggested first questions, and always a place to write. What the plan already says is answered here; the rest is a preview. */
function Coach({ session, move }: { session: Session; move: Move }) {
  const { tone, scale } = useEnv(), { answers } = useFlow(), [text, setText] = useState(''), [asked, setAsked] = useState<{ q: string; a: string | null } | null>(null), row = rowAt(session);
  const openers = [
    { q: 'What should I think about?', a: `${move.cues.join('. ')}.` },
    { q: 'How hard should it feel?', a: `${endOfSet(move)} This set is at ${amountText(row, move)}${row.load === null ? '' : ` with ${heldText(row.load, move, answers.unit)}`}, and you can change that with minus and plus.` },
    { q: 'Why this movement?', a: `${move.why}` },
  ];
  const ask = (q: string, a: string | null) => { if (q.trim()) { setAsked({ q: q.trim(), a }); setText(''); } };
  return (
    <>
      <View style={[s.write, { backgroundColor: tone.lift }]}>
        <TextInput testID="on16-coach-text" accessibilityLabel="Your question for the coach" value={text} onChangeText={setText} placeholder="Write your question" placeholderTextColor={tone.soft} multiline blurOnSubmit onSubmitEditing={() => ask(text, null)} style={[s.input, { color: tone.ink, fontFamily: face.body, fontSize: 18 * scale, lineHeight: 25 * scale }]} />
        <Pressable testID="on16-coach-send" accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !text.trim() }} disabled={!text.trim()} onPress={() => ask(text, null)} style={({ pressed }) => [s.send, { backgroundColor: text.trim() ? (pressed ? tone.actionDown : tone.action) : tone.liftOn }]}><Icon name="send" size={20} color={text.trim() ? tone.onAction : tone.soft} /></Pressable>
      </View>
      {asked ? <Answer key={asked.q} q={asked.q}>{asked.a ? <><Txt>{asked.a}</Txt><Txt role="small" soft>That is from your plan. This is a preview, so nothing is sent.</Txt></> : <Txt>This is a preview, so nothing is sent. In the finished app, the coach’s answer would appear here.</Txt>}</Answer> : null}
      <View style={s.openers}>{openers.filter((o) => o.q !== asked?.q).map((o) => <Button key={o.q} kind="soft" label={o.q} onPress={() => ask(o.q, o.a)} testID={`on16-coach-${openers.indexOf(o)}`} style={s.opener} />)}</View>
    </>
  );
}
function Answer({ q, children }: { q: string; children: ReactNode }) {
  return <Opens style={s.answer}><View accessibilityLiveRegion="polite" style={s.answer} testID="on16-coach-answer"><Txt role="smallStrong">{q}</Txt>{children}</View></Opens>;
}

export function LeaveBody({ session, onOpen, onClosed, onStay, onLeave, onEnd }: { session: Session; onOpen: () => void; onClosed: () => void; onStay: () => void; onLeave: () => void; onEnd: () => void }) {
  const n = setsDone(session);
  useEffect(() => { onOpen(); return onClosed; }, [onOpen, onClosed]);
  return (
    <View style={s.room}>
      <Txt soft>{n ? `Your ${n === 1 ? 'one set is' : `${n} sets are`} kept, and so is your place. You can carry on from the next page for as long as the app stays open.` : 'Nothing is logged yet. The workout will wait for you.'}</Txt>
      <View style={s.ends}><Button label="Stay" onPress={onStay} testID="on16-leave-stay" /><Button kind="soft" label={n ? 'Leave and keep my place' : 'Leave'} onPress={onLeave} testID="on16-leave" style={{ marginTop: gap.s8 }} />{n ? <Button kind="plain" label="Finish here instead" onPress={onEnd} testID="on16-leave-end" /> : null}</View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, room: { gap: gap.s16 }, rows: { gap: gap.s8 }, ends: { gap: gap.s4 }, endNow: { position: 'absolute', right: 0, top: -gap.s12, minHeight: size.target, paddingHorizontal: gap.s16 }, backRow: { flexDirection: 'row', alignItems: 'center', gap: gap.s8, minHeight: size.target, alignSelf: 'flex-start', marginTop: -gap.s12, marginBottom: -gap.s8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: gap.s12, borderRadius: size.round, paddingHorizontal: gap.s20, paddingVertical: gap.s12, minHeight: dim.workoutHelp.row.minHeight },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: gap.s8, borderRadius: size.round, padding: gap.s8, paddingLeft: gap.s16 }, input: { flex: 1, minHeight: size.target, maxHeight: dim.workoutHelp.input.maxHeight, paddingVertical: dim.workoutHelp.input.paddingVertical, outlineStyle: 'none' } as object, send: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' },
  openers: { gap: gap.s8 }, opener: { minHeight: dim.workoutHelp.opener.minHeight, justifyContent: 'flex-start' }, answer: { gap: gap.s8 },
});
