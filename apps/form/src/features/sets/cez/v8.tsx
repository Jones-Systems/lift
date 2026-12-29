// 8. Someone looks for one number at a time. Touch it and it takes the room; the others step back but stay on screen.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { clock, midWork, MOVES, totalSets, weightWords, WORKOUT, type MoveId, type Work, USUAL } from './model';
import { App, Head, useNav } from './screens';
import { k, sp } from './tokens';
import { Aa, Btn, Choice, fill, Note, Person, Round, Settle, Sheet, Sight, Title, useInsets, useSight, useSize, Words } from './ui';

type Field = Readonly<{ id: string; name: string; value: string; /** Shown beside the value when it has the room. */ unit?: string; say?: string }>;
type When = 'today' | 'work' | 'rest';
type Picks = Record<When, string>;
const USUAL_PICKS: Picks = { today: 'first', work: 'cue', rest: 'rest' };
const NAMES: Record<When, string> = { today: 'Today', work: 'In a set', rest: 'Resting' };
export function fieldsFor(when: When, w: Work): readonly Field[] {
  const m = MOVES[w.move];
  if (when === 'today') return [{ id: 'first', name: 'First', value: MOVES[0].name }, { id: 'load', name: 'Weight', value: String(MOVES[0].weight), unit: 'kg' }, { id: 'time', name: 'Time', value: String(WORKOUT.minutes), unit: 'min' }, { id: 'sets', name: 'Sets', value: String(totalSets), unit: 'sets' }, { id: 'last', name: 'Last time', value: '57.5', unit: 'kg' }];
  const cue: Field = { id: 'cue', name: 'Cue', value: m.cues[0] }, set: Field = { id: 'set', name: 'Set', value: `${w.set} of ${m.sets}` }, last: Field = { id: 'last', name: 'Last time', value: m.last }, reps: Field = { id: 'aim', name: 'Aim for', value: String(m.reps), unit: 'reps' };
  return when === 'rest' ? [{ id: 'rest', name: 'Rest', value: w.rest ? clock(w.rest) : 'Ready', say: `${w.rest} seconds of rest left` }, { ...set, name: 'Next set' }, cue, reps, last] : [cue, reps, set, last];
}

export function V8({ state }: { state: string | null }) {
  const rest = state === 'rest', set = state === 'set' || rest || state === 'swapped' || state === 'crowded' || state === 'later', nav = useNav(set ? 'workout' : 'today', set ? (rest ? { ...midWork(), set: 3, phase: 'rest', rest: 74, log: [...midWork().log, { move: 0, set: 2, reps: 6, weight: 60 }] } : midWork()) : null);
  const [picks, setPicks] = useState<Picks>(state === 'swapped' || state === 'later' || state === 'list' ? { ...USUAL_PICKS, work: 'aim' } : USUAL_PICKS), [before, setBefore] = useState<{ when: When; id: string } | null>(state === 'swapped' ? { when: 'work', id: 'cue' } : null), [hint, setHint] = useState(state === null || state === 'start'), [list, setList] = useState(state === 'list');
  const w = nav.w, working = nav.place === 'workout' && nav.going && (w.phase === 'work' || w.phase === 'rest'), when: When = working ? (w.phase === 'rest' ? 'rest' : 'work') : 'today', fields = fieldsFor(when, w);
  const pick = (at: When, id: string) => { if (picks[at] === id) return; setHint(false); setBefore({ when: at, id: picks[at] }); setPicks({ ...picks, [at]: id }); };
  const undo = () => { if (before) setPicks({ ...picks, [before.when]: before.id }); setBefore(null); };
  const now = fields.find((f) => f.id === picks[when]) ?? fields[0];
  const note = hint && !working ? <Note say="Touch any of these to give it the room." testID="v8-hint"><Btn label="Got it" tone="plain" onPress={() => setHint(false)} testID="v8-got" /></Note>
    : before?.when === when ? <Note say={`${now.name} has the room${when === 'today' ? '' : when === 'rest' ? ' in every rest' : ' in every set'}.`} testID="v8-changed"><Btn label="Undo" glyph="undo" tone="plain" onPress={undo} testID="v8-undo" /></Note> : null;
  const corner = <Round spoken="What has the room" onPress={() => setList(true)} testID="cez-open"><Aa /></Round>, board = <Board fields={fields} now={now} move={MOVES[working ? w.move : 0].id} onPick={(id) => pick(when, id)} crowded={state === 'crowded'} />;
  return (
    <Sight skin="clinical" look={USUAL}>
      <App nav={nav} corner={corner} onEasier={() => { nav.go('today'); setHint(true); }} set={{ middle: working ? board : undefined, notice: working ? note : null, onHome: () => nav.go('today') }}
        todayView={<TodayBoard corner={corner} note={note} onStart={nav.begin} going={nav.going}>{board}</TodayBoard>}>
        {list ? <List first={state === 'list' ? 'work' : when} picks={picks} w={w} onPick={pick} onNormal={() => { setPicks(USUAL_PICKS); setBefore(null); }} onClose={() => setList(false)} /> : null}
      </App>
    </Sight>
  );
}
function TodayBoard({ corner, note, children, onStart, going }: { corner: ReactNode; note: ReactNode; children: ReactNode; onStart: () => void; going: boolean }) {
  const { skin } = useSight(), inset = useInsets();
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="cez-today">
      <Head left={<Words size={17} grow="control" soft>{WORKOUT.day}</Words>} corner={corner} />{note ? <View style={s.note}>{note}</View> : null}
      <ScrollView style={fill.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}><Title size={24}>{WORKOUT.name}</Title>{children}<Words size={17} soft>{`Then ${MOVES[1].name.toLowerCase()}, ${MOVES[1].sets} × ${MOVES[1].reps} at ${weightWords(MOVES[1].weight)}, and ${MOVES[2].name.toLowerCase()}s, ${MOVES[2].sets} × ${MOVES[2].reps}.`}</Words></ScrollView>
      <View style={s.foot}><Btn tone="main" size={19} tall={k.log} label={going ? 'Go on with your set' : 'Start workout'} onPress={onStart} testID="cez-start" /></View>
    </View>
  );
}
/** Two short fields beside each other, unless the phone's words are too large for that. */
function Board({ fields, now, move, onPick, crowded }: { move: MoveId; fields: readonly Field[]; now: Field; onPick: (id: string) => void; crowded: boolean }) {
  const { skin, width, short, scale, calm } = useSight(), size = useSize(), room = width - 2 * k.gutter, words = now.value.split(' '), longest = Math.max(...words.map((x) => x.length));
  // Numbers fill the width. Sentences are as large as their longest word and three lines allow.
  const number = now.value.length <= 5, px = number ? Math.min(short ? 118 : 168, (room - (now.unit ? 70 : 0)) / (now.value.length * 0.62)) : Math.min(short ? 46 : 58, room / (longest * 0.6));
  const others = fields.filter((f) => f.id !== now.id), tight = scale > 1.4 || crowded, shown = tight ? others.slice(0, 2) : others;
  return (
    <View style={s.board}>
      {number ? null : <Person key={move} move={move} least={110} live pair={calm} />}
      <View style={[s.big, !number && s.bigWords]} testID={`v8-big-${now.id}`} accessible accessibilityLabel={now.say ?? `${now.name}: ${now.value} ${now.unit ?? ''}`}>
        <Words bold size={18} grow="control" color={skin.accent}>{now.name}</Words>
        <Settle on={now.id} style={s.value}><Words title grow="fixed" size={px} lead={number ? 1 : 1.08} testID="v8-value">{now.value}</Words>{now.unit ? <Words bold size={24} grow="fixed" soft>{now.unit}</Words> : null}</Settle>
      </View>
      <View style={s.small}>{shown.map((f) => (
        <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`${f.name}: ${f.value} ${f.unit ?? ''}. Give it the room`} onPress={() => onPick(f.id)} testID={`v8-${f.id}`} style={({ pressed }) => [s.field, tight && s.wide, { backgroundColor: pressed ? skin.picked : skin.mist, borderRadius: skin.radius }]}>
          <Words size={16} grow="control" soft lead={1.2}>{f.name}</Words><Words bold size={19} lead={1.2} style={[{ fontSize: Math.min(size(19), 30), lineHeight: Math.min(size(23), 36) }]}>{`${f.value}${f.unit ? ` ${f.unit}` : ''}`}</Words>
        </Pressable>
      ))}</View>
      {tight && others.length > shown.length ? <Words size={16} grow="control" soft>{`${others.length - shown.length} more under Aa`}</Words> : null}
    </View>
  );
}
function List({ first, picks, w, onPick, onNormal, onClose }: { first: When; picks: Picks; w: Work; onPick: (when: When, id: string) => void; onNormal: () => void; onClose: () => void }) {
  const [when, setWhen] = useState<When>(first), { height } = useSight(), changed = (Object.keys(picks) as When[]).some((x) => picks[x] !== USUAL_PICKS[x]);
  return (
    <Sheet testID="v8-list" high={Math.round(height * 0.86)} foot={<Btn label="Done" tone="main" onPress={onClose} testID="v8-done" />}>
      <Title size={25}>What gets the room</Title>
      <View style={s.when}>{(Object.keys(NAMES) as When[]).map((x) => <Btn key={x} label={NAMES[x]} size={16} tone={x === when ? 'picked' : 'quiet'} selected={x === when} onPress={() => setWhen(x)} testID={`v8-when-${x}`} style={s.tab} />)}</View>
      <View accessibilityRole="radiogroup" style={s.choices}>{fieldsFor(when, w).map((f) => <Choice key={f.id} label={f.name} detail={f.value + (f.unit ? ` ${f.unit}` : '')} picked={picks[when] === f.id} onPress={() => onPick(when, f.id)} testID={`v8-choose-${f.id}`} />)}</View>
      {changed ? <Btn label="Back to normal" glyph="undo" tone="plain" onPress={onNormal} testID="v8-normal" /> : null}
    </Sheet>
  );
}
const s = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: k.gutter, paddingBottom: sp[12], gap: sp[12] }, note: { paddingHorizontal: sp[12], paddingBottom: sp[8] }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[8], paddingBottom: sp[10] },
  board: { flexGrow: 1, gap: sp[12] }, big: { flexGrow: 1, justifyContent: 'center', gap: sp[2] }, bigWords: { flexGrow: 0 }, value: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[10] }, small: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  field: { flexGrow: 1, flexBasis: '46%', minHeight: k.touch, paddingHorizontal: sp[14], paddingVertical: sp[8], justifyContent: 'center' }, wide: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[8] }, when: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[6] }, tab: { flexGrow: 1, paddingHorizontal: sp[12] }, choices: { gap: sp[4] },
});
