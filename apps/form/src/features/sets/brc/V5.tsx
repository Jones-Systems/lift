// 5. Refined: away until I say. One sentence, written by tapping its underlined parts, like an out-of-office note. Then the
// whole app goes quiet: no tabs, targets or reminders. It comes back only when the person says so.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fullBody, load, dose, wayBack, type Hold, type Pace, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, GatePage, Go, Page, Pair, Press, Row, s, SignCheck, T, useLook, useRoomy, useStage } from './kit';
import { sp } from './tokens';

type Until = 'say' | 'monday' | 'month';
type Rest = 'all' | 'pieces';
type Why = 'own' | 'ill' | 'hard' | 'nights';
type Slot = 'until' | 'rest' | 'why';
const until: Record<Until, string> = { say: 'until I say so', monday: 'until Monday', month: 'until February' };
const rest: Record<Rest, string> = { all: 'everything rest', pieces: 'only small pieces stay' };
const why: Record<Why, string> = { own: 'my own reasons', ill: 'an illness', hard: 'a hard time', nights: 'someone who needs me at night' };
type Scene = 'today' | 'write' | 'check' | 'away' | 'piece' | 'return' | 'way';

export function V5({ state }: { state: string }) {
  const [scene, setScene] = useState<Scene>(({ write: 'write', away: 'away', pieces: 'away', check: 'check', back: 'return', way: 'way' } as Record<string, Scene>)[state] ?? 'today');
  const [u, setU] = useState<Until>('say'), [r, setR] = useState<Rest>(state === 'pieces' ? 'pieces' : 'all'), [w, setW] = useState<Why>(state === 'pieces' ? 'nights' : 'own'), [slot, setSlot] = useState<Slot | null>(null);
  const [care, setCare] = useState<Sign[]>(state === 'care' ? ['faint'] : []), [part, setPart] = useState(0), [done, setDone] = useState<number[]>([0, state === 'pieces' ? 2 : 0, 0]);
  const look = useLook(), roomy = useRoomy(), { begin } = useStage(), [hold, setHold] = useState<Hold | null>(null);

  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setW('ill'); setU('say'); setR('all'); setScene('away'); }} />;
  if (scene === 'write') return (
    <Page name="Time away: one sentence" onBack={() => setScene('today')} backLabel="Today" foot={<Btn label="Begin" onPress={() => setScene(w === 'ill' ? 'check' : 'away')} testID="begin" />}>
      <Sentence u={u} r={r} w={w} slot={slot} onSlot={(x) => setSlot(slot === x ? null : x)} />
      {slot ? (
        <Enter key={slot} style={st.options}>
          {slot === 'until' ? (Object.keys(until) as Until[]).map((x) => <Option key={x} label={until[x]} on={u === x} onPress={() => { setU(x); setSlot(null); }} />)
            : slot === 'rest' ? (Object.keys(rest) as Rest[]).map((x) => <Option key={x} label={rest[x]} on={r === x} onPress={() => { setR(x); setSlot(null); }} />)
              : (Object.keys(why) as Why[]).map((x) => <Option key={x} label={why[x]} on={w === x} onPress={() => { setW(x); if (x === 'nights') setR('pieces'); setSlot(null); }} />)}
        </Enter>
      ) : <T color={look.soft} style={st.under}>{r === 'all' ? 'Tap an underlined part to change it. Workouts, targets and reminders stop together. Your history stays open.' : 'The plan and its days go away. Three eight-minute pieces stay, for whenever there’s a moment.'}</T>}
    </Page>
  );
  if (scene === 'check') return <Page name="Ill: a quick check" onBack={() => setScene('write')}><View style={s.gap24}><T r="title" header>Before you rest</T><SignCheck onDone={setCare} onNone={() => setScene('away')} /></View></Page>;
  if (scene === 'away') return <Away u={u} r={r} ill={w === 'ill'} done={done} onBack={() => setScene('return')} onUndo={hold ? undefined : () => setScene('today')} onPiece={(i) => { setPart(i); setScene('piece'); }} />;
  if (scene === 'piece') return <Piece index={part} at={done[part]} onAt={(n) => setDone(done.map((x, i) => (i === part ? n : x)))} onLeave={() => setScene('away')} />;
  if ((scene === 'return' || scene === 'way') && hold) return <GatePage hold={hold} onClear={() => { setHold(null); setW('ill'); setScene('way'); }} onWait={() => setScene('away')} />;
  if (scene === 'return') return (
    <Page name="Coming back" onBack={() => setScene('away')} backLabel="Stay away">
      <View style={s.gap16}>
        <T r="title" header>It’s good to see you</T>
        <T>So the first workout fits, which is nearest?</T>
        <View style={st.options}>
          <Option label="I was ill, and I’m better" onPress={() => { setW('ill'); setScene('way'); }} testID="was-ill" />
          <Option label="I was away or busy" onPress={() => { setW('own'); setScene('way'); }} testID="was-away" />
          <Option label="It was a serious illness" onPress={() => setHold('doctor')} testID="serious" />
          <Option label="I’m not ready yet" onPress={() => setScene('away')} />
        </View>
      </View>
    </Page>
  );
  const door = <View style={[st.door, { borderTopColor: look.faint }]}><T>Not a good time?</T><Go label="Take some time away" onPress={() => setScene('write')} testID="take-time" /></View>;
  if (scene === 'way') return <Way ill={w === 'ill'} onBack={() => setScene('return')} onCare={setCare} />;
  return (
    <Page name="Today" tab="today" foot={<Btn label="Start" onPress={() => begin({ moves: fullBody, onCare: setCare })} testID="start" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T><T r="title" header>Full-body strength</T><T style={st.under}>42 minutes</T>
      {roomy ? door : null}
      <View style={st.moves}>{fullBody.map((m) => <Pair key={m.id}><T r="strong" style={s.shrink}>{m.name}</T><T color={look.soft}>{`${dose(m)}, ${load(m)}`}</T></Pair>)}</View>
      {roomy ? null : door}
    </Page>
  );
}

/** The sentence is the whole form. Each underlined part opens its few choices right below. */
function Sentence({ u, r, w, slot, onSlot }: { u: Until; r: Rest; w: Why; slot: Slot | null; onSlot: (x: Slot) => void }) {
  const look = useLook(), { scale } = useStage(), size = 32 * Math.min(scale, 1.3), base = { fontFamily: look.type.title.fontFamily, fontSize: size, lineHeight: size * 1.5, color: look.ink };
  const part = (id: Slot, text: string) => (
    <Text accessibilityRole="link" testID={`slot-${id}`} onPress={() => onSlot(id)} style={{ color: look.accent, textDecorationLine: 'underline', textDecorationStyle: 'solid', backgroundColor: slot === id ? look.quiet : 'transparent' }}>{text}</Text>
  );
  return <Text style={base} testID="sentence">I’m away {part('until', until[u])}. Please let {part('rest', rest[r])}. It’s for {part('why', why[w])}.</Text>;
}
function Option({ label, on, onPress, testID }: { label: string; on?: boolean; onPress: () => void; testID?: string }) {
  const look = useLook();
  return <Press role={on === undefined ? 'button' : 'radio'} on={on} onPress={onPress} testID={testID ?? `opt-${label.replace(/[^a-zA-Z]+/g, '-').toLowerCase()}`} style={[st.option, { backgroundColor: on ? look.accent : look.quiet }]}><T r="strong" color={on ? look.on : look.ink}>{label.replace(/^./, (c) => c.toUpperCase())}</T></Press>;
}

const pieces = [{ name: 'Legs', steps: ['Sit to stand', 'Calf raise', 'Slow squat', 'Step back'] }, { name: 'Back and arms', steps: ['Wall push-up', 'Band row', 'Wall push-up', 'Band row'] }, { name: 'Loosen up', steps: ['Cat and cow', 'Hip stretch', 'Upper-back rotation', 'Slow breathing'] }] as const;
function Away({ u, r, ill, done, onBack, onUndo, onPiece }: { u: Until; r: Rest; ill: boolean; done: readonly number[]; onBack: () => void; onUndo?: () => void; onPiece: (i: number) => void }) {
  const look = useLook(), small = r === 'pieces';
  return (
    <Page name={small ? 'Away, with small pieces' : 'Away: everything rests'} color={look.quiet} fill foot={<><Btn label="I’m coming back" onPress={onBack} testID="coming-back" />{onUndo ? <Go center label="Undo, keep my plan" icon="undo-2" onPress={onUndo} testID="undo" /> : null}</>}>
      <Enter style={st.away}>
        <T r="title" header>{small ? 'Whenever there’s a moment' : 'Away'}</T>
        <T>{small ? 'No days, no order. Stop halfway and it keeps your place.' : `Your plan is waiting where you left it, ${u === 'say' ? 'for as long as you like' : u === 'monday' ? 'at least until Monday. It won’t start by itself' : 'at least until February. It won’t start by itself'}.`}</T>
        {small ? <View style={st.pieces}>{pieces.map((p, i) => (
          <Press key={p.name} onPress={() => onPiece(i)} testID={`piece-${i}`} style={[st.piece, { backgroundColor: look.card }]}>
            <T r="head">{p.name}</T><T r="small" color={look.soft}>{done[i] === 0 ? '8 minutes' : done[i] >= 4 ? 'Done. Again whenever you like' : `${(4 - done[i]) * 2} minutes left, from ${p.steps[done[i]].toLowerCase()}`}</T>
          </Press>
        ))}</View> : <><Month until={u === 'monday' ? 17 : 31} />{ill ? null : <Go label="Loosen up for eight minutes, if you like" onPress={() => onPiece(2)} testID="loosen" />}</>}
      </Enter>
    </Page>
  );
}
/** January with the time away joined into one named band, as solid as the days around it. */
function Month({ until: last }: { until: number }) {
  const look = useLook(), roomy = useRoomy(), weeks = [[4, 5, 6, 7, 8, 9, 10], [11, 12, 13, 14, 15, 16, 17], [18, 19, 20, 21, 22, 23, 24]], trained = [4, 7, 9, 11];
  return (
    <View style={st.month} accessible accessibilityLabel={`January. Workouts on the 4th, 7th, 9th and 11th. Away from the 14th${last === 17 ? ' to the 17th' : ''}.`}>
      <T r="smallStrong" style={st.monthName}>January</T>
      {weeks.map((week, w) => <View key={w} style={st.weekRow}>{week.map((d, i) => {
        const away = d >= 14 && d <= last, open = d === 14, shut = i === 6;
        return <View key={d} style={[st.dayCell, away && { backgroundColor: look.card }, (open || (away && i === 0)) && st.capLeft, shut && away && st.capRight]}><T r="small" most={1.2} color={away ? look.accent : trained.includes(d) ? look.ink : look.soft} style={trained.includes(d) ? st.trained : null}>{String(d)}</T></View>;
      })}</View>)}
      {roomy ? null : <T r="small" color={look.soft} style={st.monthName}>Underlined days had workouts. The light band is your time away.</T>}
    </View>
  );
}
function Piece({ index, at, onAt, onLeave }: { index: number; at: number; onAt: (n: number) => void; onLeave: () => void }) {
  const look = useLook(), p = pieces[index], over = at >= p.steps.length, step = p.steps[Math.min(at, 3)];
  return (
    <Page name={`Small piece: ${p.name}`} fill foot={over ? <Btn label="Done" onPress={() => onLeave()} testID="piece-done" /> : <><Btn label={at === 3 ? 'That’s the last one' : 'Next'} onPress={() => onAt(at + 1)} testID="piece-next" /><Go center label="Leave it here" onPress={onLeave} testID="leave" /></>}>
      <Enter key={at} style={st.step}><T r="small" color={look.soft}>{over ? p.name : `${p.name}, part ${at + 1} of 4`}</T><T r="title" header live>{over ? 'That’s all eight minutes' : step}</T><T>{over ? 'It stays here if you’d like it again.' : 'About two minutes, at your own pace. If you’re called away, just go.'}</T></Enter>
    </Page>
  );
}
function Way({ ill, onBack, onCare }: { ill: boolean; onBack: () => void; onCare: (signs: Sign[]) => void }) {
  const look = useLook(), { begin } = useStage(), [pace, setPace] = useState<Pace | 'original'>('usual'), [set, setSet] = useState(false), steps = pace === 'original' ? [] : wayBack(8, pace, ill), full = ['Monday', 'Thursday', 'Saturday', 'the Monday after', 'the Thursday after', 'the Saturday after'];
  return (
    <Page name={set ? 'Your way back is set' : 'The way back'} tab={set ? 'today' : undefined} onBack={set ? undefined : onBack} foot={set ? <><Btn label="Start the first one" onPress={() => begin({ moves: steps[0]?.moves ?? fullBody, onCare })} testID="start-back" /><Go center label="Undo" icon="undo-2" onPress={() => setSet(false)} testID="undo-way" /></> : <Btn label={pace === 'original' ? 'Use my original plan' : 'Begin like this'} onPress={() => setSet(true)} testID="set-way" />}>
      <T r="title" header>{set ? 'Your plan is open again' : pace === 'original' ? 'As you left it' : ill ? 'Easier at first' : 'An easy way in'}</T>
      {set ? <T style={st.under}>Reminders and targets are back too. The first workout waits until you start it.</T> : <Row wrap style={st.under}>{([['slower', 'Gentler'], ['usual', 'As suggested'], ['original', 'My original plan']] as const).map(([id, label]) => <Chip key={id} role="radio" label={label} on={pace === id} onPress={() => setPace(id)} testID={`pace-${id}`} />)}</Row>}
      <Enter key={pace} style={st.prose}>
        {steps.length ? steps.map((x, i) => <View key={x.day} style={s.gap4}><T r="head">{i === steps.length - 1 ? `By ${full[i]}, your usual` : `${full[i].replace(/^./, (c) => c.toUpperCase())}, ${x.minutes} minutes`}</T><T color={look.soft}>{i === steps.length - 1 ? 'The weights and sets you left with.' : `${x.sets} sets. Squat with ${x.moves[0].kg} kg, not 16.`}</T></View>)
          : <T>{ill ? 'The full 42 minutes from Monday, with the weights you left with. After an illness the easier start is the better first try. It’s your choice.' : 'The full 42 minutes from Monday, with the weights you left with.'}</T>}
        {steps.length ? <T>Each one waits for you. If one feels like too much, the next stays the same.</T> : null}
      </Enter>
    </Page>
  );
}

const st = StyleSheet.create({
  options: { marginTop: sp[20], gap: sp[10] }, option: { borderRadius: sp[24], minHeight: sp[58], paddingHorizontal: sp[22], paddingVertical: sp[14] }, under: { marginTop: sp[14] },
  moves: { marginTop: sp[20], gap: sp[14] }, door: { marginTop: sp[24], paddingTop: sp[14], borderTopWidth: sp[1] },
  away: { paddingTop: sp[20], gap: sp[14] }, pieces: { gap: sp[10], marginTop: sp[8] }, piece: { borderRadius: sp[24], paddingHorizontal: sp[22], paddingVertical: sp[16], gap: sp[2] },
  month: { marginTop: sp[16], gap: sp[6] }, monthName: { marginTop: sp[6] }, weekRow: { flexDirection: 'row' }, dayCell: { flex: 1, height: sp[44], alignItems: 'center', justifyContent: 'center' }, capLeft: { borderTopLeftRadius: sp[22], borderBottomLeftRadius: sp[22] }, capRight: { borderTopRightRadius: sp[22], borderBottomRightRadius: sp[22] }, trained: { textDecorationLine: 'underline' },
  step: { paddingTop: sp[80], gap: sp[12] }, prose: { marginTop: sp[24], gap: sp[18] },
});
