// 2. Standard: every set shows where it is. There is no connection sign anywhere. Each set carries one small mark that is
// open while the set is on this phone and full once it is in the account. The same mark speaks on Today, Progress and Coach.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { arrive, changeSet, done, hurts, LIFTS, liftOf, logSet, ownReply, PLAN, removeSet, setWords, type SetRecord, waiting, whereWords } from './model';
import { Ask, Btn, Chips, Ico, Later, Page, Rise, Step, T, Tabs, Tap, Undo, useAfter, useGlide, useSet, useStart, type TabId, type VersionProps } from './ui';

type Kept = 'empty' | 'phone' | 'account' | 'ask';
type S = {
  scene: 'train' | 'later' | TabId; day: 'usual' | 'first' | 'back'; sets: readonly SetRecord[]; signal: boolean; /** The watch counted the third squat differently. */ watch: 'quiet' | 'ask' | 'mine' | 'theirs';
  /** The account closed the workout before the last set reached it. */ late: 'no' | 'ask' | 'added' | 'left'; asked: string | null;
};
const start: S = { scene: 'train', day: 'usual', sets: done(1), signal: true, watch: 'quiet', late: 'no', asked: null };
const STATES: Record<string, S> = {
  train: start,
  offline: { ...start, sets: done(5, 2), signal: false },
  finished: { ...start, scene: 'today', sets: done(9, 2), signal: false },
  conflict: { ...start, scene: 'today', sets: done(9), watch: 'ask' },
  late: { ...start, scene: 'today', sets: done(9, 8), watch: 'mine', late: 'ask' },
  progress: { ...start, scene: 'progress', sets: done(9, 6), signal: false },
  coach: { ...start, scene: 'coach', sets: done(9, 6), signal: false },
  'day-one': { ...start, scene: 'today', day: 'first', sets: [] },
  back: { ...start, scene: 'today', day: 'back', sets: done(9, 7), signal: false, watch: 'mine' },
};
const THIRD = PLAN[2].id, LAST = PLAN[8].id;

export function V2({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  const waits = waiting(now.sets).filter((x) => !(now.late === 'ask' || now.late === 'left') || x.id !== LAST);
  // The account answers one set at a time, a moment after each is sent.
  useAfter(now.signal && waits.length > 0, now.scene === 'train' ? 900 : 380, () => set((old) => ({ ...old, sets: arrive(old.sets, [waiting(old.sets).filter((x) => old.late === 'no' || x.id !== LAST)[0]?.id ?? '']) })));
  // Down the stairs: the signal goes while the third set is being done. It comes back a little after the workout.
  useEffect(() => { if (now.scene === 'train' && now.signal && now.sets.length === 2 && !waits.length) put({ signal: false }); });
  useAfter(!now.signal && now.scene !== 'train' && now.sets.length === 9, 2600, () => put({ signal: true }));
  useAfter(now.signal && now.scene === 'today' && now.sets.length === 9 && !waiting(now.sets).length && now.watch === 'quiet', 500, () => put({ watch: 'ask' }));
  if (now.scene === 'train') return <Train now={now} put={put} />;
  if (now.scene === 'later') return <Later when="Seven weeks later" time="6:15" onOpen={() => put(STATES.back)} />;
  const tabs = <Tabs value={now.scene} onChange={(scene) => put({ scene })} />;
  return (
    <View style={st.fill}>
      {now.scene === 'today' ? <Today now={now} put={put} /> : now.scene === 'progress' ? <Progress now={now} put={put} /> : <Coach now={now} put={put} />}
      {tabs}
    </View>
  );
}
type Part = { now: S; put: (next: Partial<S>) => void };
const keptOf = (now: S, set: SetRecord | undefined): Kept => (!set ? 'empty' : set.id === THIRD && now.watch === 'ask' ? 'ask' : set.id === LAST && now.late === 'ask' ? 'ask' : set.where);
const KEPT: Record<Kept, string> = { empty: 'not done yet', phone: 'on this phone', account: 'in your account', ask: 'needs your answer' };

/** Open ring: on this phone. Full: in your account. Half: two answers, waiting for the person. */
function Mark({ kept, size = 18 }: { kept: Kept; size?: number }) {
  const { k, text } = useSet(), d = Math.round(size * Math.min(text, 1.4)), full = useGlide(kept === 'account' ? 1 : 0, 320), ring = kept === 'empty' ? k.line : kept === 'ask' ? k.ink : k.main;
  return (
    <View style={[st.mark, { width: d, height: d, borderRadius: d / 2, borderColor: ring }]}>
      {kept === 'ask' ? <View style={[st.half, { backgroundColor: k.ink }]} /> : <Animated.View style={[st.full, { backgroundColor: k.main, borderRadius: d / 2, opacity: full, transform: [{ scale: full.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }]}>{size >= 16 ? <Ico name="check" size={size - 6} tone="onMain" /> : null}</Animated.View>}
    </View>
  );
}
/** One lift: its name and its three places. At large text the name stands above them. */
function BoardRow({ name, quiet, children }: { name: string; quiet?: boolean; children: ReactNode }) {
  const { text } = useSet(), over = text > 1.2;
  return <View style={[st.boardRow, over && st.boardOver]}><T v="smallStrong" tone={quiet ? 'soft' : 'ink'} style={over ? null : st.boardName}>{name}</T><View style={[st.boardSets, over && st.boardSetsOver]}>{children}</View></View>;
}
function SetTile({ now, index, current, picked, onPress, wide }: { now: S; index: number; current?: boolean; picked: boolean; onPress: () => void; wide?: boolean }) {
  const { k, low } = useSet(), slot = PLAN[index], set = now.sets.find((x) => x.id === slot.id), kept = keptOf(now, set), v = set ?? slot;
  const label = `${liftOf(slot.lift).name}, set ${slot.n}: ${v.weight} pounds, ${v.reps} reps, ${KEPT[kept]}`, look = [st.tile, wide && st.tileWide, wide && low && st.tileLow, { backgroundColor: current ? k.raised : set ? k.quiet : 'transparent', borderColor: picked || current ? k.main : set ? 'transparent' : k.line }];
  const inside = <><T v="strong" tone={set || current ? 'ink' : 'soft'}>{v.weight} lb</T><T v="small" tone="soft">{`× ${v.reps}`}</T><View style={[st.tileMark, low && st.tileMarkLow]}><Mark kept={kept} /></View></>;
  return set ? <Tap label={label} selected={picked} onPress={onPress} style={look}>{inside}</Tap> : <View accessible accessibilityLabel={label} style={look}>{inside}</View>;
}

function Train({ now, put }: Part) {
  const { low, text } = useSet(), at = Math.min(now.sets.length, 8), full = now.sets.length === 9, slot = PLAN[at], [picked, setPicked] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null), [gone, setGone] = useState<SetRecord | null>(null);
  const [draft, setDraft] = useState({ key: slot.id, weight: slot.weight, reps: slot.reps }), focus = edit ?? slot.id, base = now.sets.find((x) => x.id === focus) ?? slot, mine = draft.key === focus ? draft : { key: focus, weight: base.weight, reps: base.reps };
  const lift = liftOf(PLAN.find((x) => x.id === focus)!.lift), seen = now.sets.find((x) => x.id === picked), line = useRef<ScrollView | null>(null);
  useEffect(() => { line.current?.scrollTo({ x: Math.max(0, at * 88 * Math.min(text, 1.5) - 120), animated: true }); }, [at, text]);
  const log = () => {
    setGone(null);
    if (edit) { put({ sets: changeSet(now.sets, edit, { weight: mine.weight, reps: mine.reps }, false) }); setEdit(null); setPicked(edit); return; }
    if (full) { put({ scene: 'today' }); return; }
    put({ sets: logSet(now.sets, slot, mine, false) }); setPicked(null);
  };
  return (
    <Page name="train" head={<View style={st.bar}><Btn kind="link" icon="chevron-left" label="Today" onPress={() => put({ scene: 'today' })} style={st.flushL} /></View>}
      foot={<View style={st.gap}><View style={st.two}><Step label="Weight" unit="lb" value={mine.weight} by={5} style={st.grow} onChange={(weight) => setDraft({ ...mine, weight })} /><Step label="Reps" unit="reps" value={mine.reps} least={1} style={st.grow} onChange={(reps) => setDraft({ ...mine, reps })} /></View>
        <Btn label={edit ? 'Keep the change' : full ? 'Finish' : `Log set ${slot.n}`} onPress={log} /></View>}>
      <T v="title">{lift.name}</T>
      {low ? null : <T v="lead" tone="soft" style={st.sub}>{lift.cue}</T>}
      {text > 1.2 ? <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} style={st.lineOut} contentContainerStyle={st.line}>
        {LIFTS.map((l, g) => (
          <View key={l.id}><T v="small" tone={l.id === lift.id ? 'ink' : 'soft'} style={st.group}>{l.short}</T>
            <View style={st.tiles}>{[0, 1, 2].map((i) => { const index = g * 3 + i, id = PLAN[index].id; return <SetTile key={id} now={now} index={index} current={(edit ?? (full ? null : slot.id)) === id} picked={picked === id} onPress={() => { setPicked(picked === id ? null : id); setEdit(null); }} />; })}</View>
          </View>))}
      </ScrollView> : (
        <View style={[st.board, low && st.boardLow]}>
          {LIFTS.map((l, g) => <BoardRow key={l.id} name={l.short} quiet={l.id !== lift.id}>{[0, 1, 2].map((i) => { const index = g * 3 + i, id = PLAN[index].id; return <SetTile key={id} wide now={now} index={index} current={(edit ?? (full ? null : slot.id)) === id} picked={picked === id} onPress={() => { setPicked(picked === id ? null : id); setEdit(null); }} />; })}</BoardRow>)}
        </View>)}
      <View style={[st.detail, low && st.detailLow]}>
        {gone ? <Undo text={`Set ${gone.n} removed.`} onUndo={() => { put({ sets: [...now.sets, gone].sort((a, b) => PLAN.findIndex((p) => p.id === a.id) - PLAN.findIndex((p) => p.id === b.id)) }); setGone(null); }} />
          : seen ? (
            <Rise key={seen.id}><T>{seen.where === 'account' ? `Set ${seen.n} is in your account.` : `Set ${seen.n} is on this phone since ${seen.at}. It goes to your account when there is signal.`}</T>
              <View style={st.pair}><Btn kind="link" label="Change it" onPress={() => setEdit(seen.id)} />{seen.id === now.sets[now.sets.length - 1].id ? <Btn kind="link" label="Remove it" onPress={() => { setGone(seen); setPicked(null); put({ sets: removeSet(now.sets, seen.id) }); }} /> : null}</View></Rise>)
            : <View style={st.key}><View style={st.keyOne}><Mark kept="phone" size={16} /><T v="small" tone="soft">on this phone</T></View><View style={st.keyOne}><Mark kept="account" size={16} /><T v="small" tone="soft">in your account</T></View></View>}
      </View>
    </Page>
  );
}

function Today({ now, put }: Part) {
  const { k } = useSet(), [picked, setPicked] = useState<string | null>(null), first = now.day === 'first', back = now.day === 'back', here = waiting(now.sets).length, part = now.sets.length > 0 && now.sets.length < 9;
  const open = now.watch === 'ask' ? THIRD : now.late === 'ask' ? LAST : picked, seen = now.sets.find((x) => x.id === open);
  const answer = () => {
    if (now.watch === 'ask') return (
      <Rise style={st.answer}><T v="strong">Squat, set 3 has two answers</T><T tone="soft">You logged 8 reps on this phone. Your watch counted 9.</T>
        <View style={st.two}><Btn label="Keep 8" style={st.grow} onPress={() => put({ watch: 'mine' })} /><Btn kind="raised" label="Use 9" style={st.grow} onPress={() => put({ watch: 'theirs', sets: changeSet(now.sets, THIRD, { reps: 9 }, true) })} /></View></Rise>);
    if (now.late === 'ask') return (
      <Rise style={st.answer}><T v="strong">Press, set 3 arrived late</T><T tone="soft">Your account closed Tuesday at 7:05. This set is from 7:08 and is still on this phone.</T>
        <View style={st.gap}><Btn label="Add it to Tuesday" onPress={() => put({ late: 'added', sets: arrive(now.sets) })} /><Btn kind="raised" label="Leave it on this phone" onPress={() => put({ late: 'left' })} /></View></Rise>);
    if (seen) return <Rise key={seen.id} style={st.answer}><T>{`${liftOf(seen.lift).short}, set ${seen.n}: ${setWords(seen)} at ${seen.at}, ${KEPT[seen.where]}.`}</T></Rise>;
    if (now.watch === 'theirs') return <Undo text="Set 3 is now 9 reps." onUndo={() => put({ watch: 'ask', sets: changeSet(now.sets, THIRD, { reps: 8 }, true) })} />;
    if (now.watch === 'mine' && !back && now.late === 'no') return <Undo text="Set 3 stays at 8 reps." onUndo={() => put({ watch: 'ask' })} />;
    if (now.late === 'added') return <Undo text="Added to Tuesday." onUndo={() => put({ late: 'ask', sets: done(9, 8) })} />;
    if (now.late === 'left') return <Undo text="Left on this phone. It isn’t in your account." onUndo={() => put({ late: 'ask' })} />;
    return <T tone="soft" style={st.answer}>{here ? 'You can close Form. An open mark fills once the set is in your account.' : 'Tap a set to see it.'}</T>;
  };
  return (
    <Page name={`today-${now.day}-${now.watch}`} foot={first || back || part ? <Btn label={first ? 'Start your first workout' : part ? 'Go on with the workout' : 'Start today’s workout'} onPress={() => put(part ? { scene: 'train' } : { ...start, sets: [], signal: true })} /> : (now.watch === 'mine' || now.watch === 'theirs') && !here ? <Btn kind="plain" label="Close Form" onPress={() => put({ scene: 'later' })} /> : null}>
      <T v="small" tone="soft">{back ? 'Tuesday, 28 December' : 'Tuesday'}</T>
      <T v="title">{first ? 'Nine places for today’s sets' : back ? 'Good to see you again' : part ? 'Partway through' : 'All nine sets done'}</T>
      <T v="lead" tone="soft" style={st.sub}>{first ? 'Each one fills as you do it. You choose the weights as you go.' : back ? (here ? 'Two sets from 9 November never left this phone. They are going to your account now.' : 'All nine sets from 9 November are in your account.') : whereWords(now.sets)}</T>
      <View style={st.board}>
        {LIFTS.map((l, g) => <BoardRow key={l.id} name={l.short}>{[0, 1, 2].map((i) => { const id = PLAN[g * 3 + i].id; return <SetTile key={id} wide now={now} index={g * 3 + i} picked={open === id} onPress={() => setPicked(picked === id ? null : id)} />; })}</BoardRow>)}
      </View>
      {first ? <T tone="soft" style={st.answer}>Weights shown are examples until you set your own.</T> : <View style={[st.box, { backgroundColor: k.tint }]}>{answer()}</View>}
    </Page>
  );
}

const DAYS = [{ id: 'thu', name: 'Thursday', count: 9, words: 'Squat 90 lb, row 65 lb, press 45 lb' }, { id: 'tue', name: 'Last Tuesday', count: 6, words: 'Squat 90 lb, row 60 lb. Stopped before the press' }];
function Progress({ now, put }: Part) {
  const { k } = useSet(), [open, setOpen] = useState<string | null>(null), first = now.day === 'first' || !now.sets.length, today = { id: 'now', name: now.day === 'back' ? '9 November' : 'Today', count: now.sets.length, words: 'Squat 95 lb, row 65 lb, press 45 lb' };
  return (
    <Page name="progress">
      <T v="title">{first ? 'Your first mark goes here' : 'Every set you’ve done'}</T>
      <T v="lead" tone="soft" style={st.sub}>{first ? 'One mark for one set. After a few days you’ll see your weeks here, and nothing is shown before it’s true.' : 'One mark for each. Tap a day to open it.'}</T>
      <View style={st.days}>
        {(first ? [{ ...today, count: 9, words: '' }] : [today, ...DAYS]).map((day) => (
          <Tap key={day.id} label={`${day.name}, ${first ? 'no sets yet' : `${day.count} sets`}`} open={open === day.id} onPress={() => (first ? put({ scene: 'today' }) : setOpen(open === day.id ? null : day.id))} style={[st.day, open === day.id && { backgroundColor: k.tint }]}>
            <View style={st.dayTop}><T v="strong" style={st.grow}>{day.name}</T><T v="small" tone="soft">{first ? 'not started' : `${day.count} sets`}</T></View>
            <View style={st.dayMarks}>{Array.from({ length: day.count }, (_, i) => <Mark key={i} kept={first ? 'empty' : day.id === 'now' ? keptOf(now, now.sets[i]) : 'account'} size={24} />)}</View>
            {open === day.id ? <Rise><T tone="soft">{day.words}.</T></Rise> : null}
          </Tap>))}
      </View>
    </Page>
  );
}

const QUESTIONS = ['Should squats go up on Thursday?', 'My rows felt heavy. What now?'], NEW = ['I haven’t lifted before', 'It’s been a few years'];
function Coach({ now, put }: Part) {
  const { k } = useSet(), first = now.day === 'first', sent = now.asked !== null && now.signal, hurt = hurts(now.asked ?? ''), [back, setCame] = useState(false), came = back || hurt;
  useAfter(sent && !came, 1800, () => setCame(true));
  const ask = (asked: string) => { setCame(false); put({ asked }); };
  return (
    <Page name="coach" foot={<View style={st.gap}>{now.asked && !came ? null : <Chips label="Questions to tap" options={first ? NEW : QUESTIONS} onPick={ask} />}<Ask placeholder="Ask Coach" onSend={ask} /></View>}>
      <T v="title">Coach</T>
      {now.asked ? (
        <View style={st.talk}>
          <Rise style={[st.said, { backgroundColor: k.quiet }]}><T>{now.asked}</T></Rise>
          <View style={st.saidMark}><Mark kept={sent && !hurt ? 'account' : 'phone'} size={16} /><T v="small" tone="soft">{hurt ? 'Answered on this phone, signal or not' : came ? 'With Coach' : sent ? 'With Coach. No answer yet, you can leave' : 'On this phone until there is signal'}</T></View>
          {came ? <Rise style={st.reply}><T v="lead">{![...NEW, ...QUESTIONS].includes(now.asked) ? ownReply(now.asked) : first ? 'Then we start light. Do the first set, tell Form how it felt, and the next weight comes from that.' : now.asked === QUESTIONS[1] ? 'Stay at 65 lb on Thursday and rest a little longer. If your back or anything else hurts, stop and see someone about it.' : 'You got all three sets of 8. Try 100 lb for the first set, and go back to 95 if it feels rough.'}</T></Rise>
            : <Btn kind="link" label="Take it back" onPress={() => put({ asked: null })} style={st.right} />}
        </View>
      ) : <T v="lead" tone="soft" style={st.sub}>{first ? 'Coach hasn’t seen you train yet, so it starts by listening.' : 'Coach has seen the sets in your account.'}</T>}
    </Page>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, sub: { marginTop: 6 }, bar: { flexDirection: 'row' }, flushL: { marginLeft: -12 }, two: { flexDirection: 'row', gap: 10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -10 },
  mark: { borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, full: { position: 'absolute', top: -2, right: -2, bottom: -2, left: -2, alignItems: 'center', justifyContent: 'center' }, half: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%' },
  lineOut: { marginHorizontal: -24, marginTop: 18, flexGrow: 0 }, line: { paddingHorizontal: 24, gap: 18 }, group: { marginBottom: 6, marginLeft: 4 }, tiles: { flexDirection: 'row', gap: 6 },
  tile: { minWidth: 78, minHeight: 100, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, tileWide: { flex: 1, minHeight: 92 }, tileLow: { minHeight: 80, paddingVertical: 5 }, tileMark: { marginTop: 8 }, tileMarkLow: { marginTop: 4 },
  detail: { minHeight: 100, marginTop: 14, justifyContent: 'center' }, key: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, justifyContent: 'center' }, keyOne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailLow: { minHeight: 72, marginTop: 6 }, board: { marginTop: 18, gap: 8 }, boardLow: { marginTop: 10, gap: 6 }, boardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, boardOver: { flexDirection: 'column', alignItems: 'stretch', gap: 4, marginBottom: 8 }, boardName: { width: 56 }, boardSets: { flex: 1, flexDirection: 'row', gap: 8 }, boardSetsOver: { flex: 0, flexGrow: 0, flexBasis: 'auto' }, box: { marginTop: 14, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12 }, answer: { gap: 8, paddingVertical: 4 },
  days: { marginTop: 14, marginHorizontal: -12, gap: 4 }, day: { padding: 12, borderRadius: 20, gap: 10 }, dayTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 }, dayMarks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  talk: { marginTop: 18 }, said: { alignSelf: 'flex-end', maxWidth: '88%', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }, saidMark: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8 }, reply: { marginTop: 18 }, right: { alignSelf: 'flex-end' },
});
