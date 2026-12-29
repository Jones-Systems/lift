// 4. Tonight above, now below. The planned workout and the snack share one screen, split across the middle; tapping a set
// moves it from tonight to now. New here: build the snack by borrowing sets from the plan.
import { useState } from 'react';
import { Animated, View } from 'react-native';
import { Figure } from '../Figure';
import { Amount, Btn, C, Enter, Icon, logButton, ModeSwitch, Page, Row, Sets, T, Tap, Undo, useCue, useGlide, useSettings, useTop, Weight } from '../kit';
import { covered, cueNow, didText, lengthText, PLAN, SNACKS, snackMinutes, TONIGHT, tonight, type Flow } from '../model';
import type { MoveId } from '../moves';

const PALE = 'rgba(252,251,247,0.16)';
export function V4({ f }: { f: Flow }) {
  const { s, act } = f, { height, scale } = useSettings(), space = useTop(), short = height < 740, [picked, setPicked] = useState<MoveId[]>(['squat', 'squat']), { cue, show, auto } = useCue(), [ask, setAsk] = useState(false);
  const doing = s.view === 'doing', done = s.view === 'done' || s.view === 'later', left = tonight(s), main = logButton(f), queue = done || doing ? [] : picked, topAt = useGlide(doing ? 0 : 1);
  const away = (m: MoveId) => queue.filter((x) => x === m).length, minutes = done || doing ? left.minutes : 33 - picked.length * 3, move = s.snack as MoveId, full = height - space.bottom;
  return (
    <Page bg={C.green} pad={0} top={false}>
      <Animated.View style={{ backgroundColor: C.mist, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingTop: space.top, paddingHorizontal: 22, overflow: 'hidden', minHeight: topAt.interpolate({ inputRange: [0, 1], outputRange: [space.top + 60, full * (done ? 0.6 : 0.5)] }) }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: doing ? 14 : 2 }}>
          {doing ? <T kind="strong">Tonight</T> : <T kind="title" size={short ? 30 : 38} header>Tonight</T>}
          <T kind="strong" live>{minutes} minutes</T>
        </Row>
        {doing ? null : <Enter on={s.view}>
          <T kind="small" color={C.soft} style={{ marginBottom: short ? 6 : 14 }}>{done ? `${TONIGHT.at}. ${s.counts ? `${left.off} of 11 sets done.` : 'Full length.'}` : `${TONIGHT.at}. Tap a set to do it now instead.`}</T>
          <View style={{ gap: short ? 4 : 10 }}>
            {PLAN.map((p) => (
              <Row key={p.move} gap={8} style={{ minHeight: 48, flexWrap: scale > 1.3 ? 'wrap' : 'nowrap' }}>
                <T style={{ flex: scale > 1.3 ? undefined : 1, width: scale > 1.3 ? '100%' : undefined }}>{SNACKS[p.move].name}</T>
                {Array.from({ length: p.sets }, (_, i) => {
                  const from = p.sets - i, moved = away(p.move) >= from, was = covered(s, p.move) >= from;
                  return was ? <View key={i} accessible accessibilityLabel={`${p.reps} ${SNACKS[p.move].name.toLowerCase()}, done today`} style={{ width: 58, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green }}><Icon name="check" size={20} color={C.onDark} /></View>
                    : <Tap key={i} chosen={moved} label={`${p.reps} ${SNACKS[p.move].name.toLowerCase()}, set ${i + 1}${moved ? ', moved to now' : ''}`} onPress={() => { if (done) return; setPicked(moved ? picked.filter((_x, at) => at !== picked.lastIndexOf(p.move)) : picked.length < 4 ? [...picked, p.move] : picked); }}
                      style={{ width: 58, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: moved ? C.clear : C.paper, borderWidth: moved ? 1.5 : 0, borderColor: '#9db8b4', borderStyle: 'dashed' }}>{moved ? <T kind="strong" color={C.clear} max={1.4}>{' '}</T> : <T kind="strong" max={1.4}>{p.reps}</T>}</Tap>;
                })}
              </Row>
            ))}
          </View>
        </Enter>}
      </Animated.View>
      <View style={{ flexGrow: 1, paddingHorizontal: 22, paddingTop: 14, gap: 10 }}>
        {doing ? <Enter on="doing" style={{ flexGrow: 1, gap: 12 }}>
          <View style={{ minHeight: short ? 190 : 300, flexGrow: 1 }}>
            <View style={{ position: 'absolute', left: -22, right: -22, top: 0, bottom: 0 }}><Figure move={move} bg={C.green} mat="#0a5f4f" light="night" side={move === 'pushup' ? 0.8 : 0.6} top={move === 'pushup' ? 120 : 10} cue={cue} label={`3D person doing ${SNACKS[move].name.toLowerCase()}`} /></View>
            <View style={{ width: move === 'pushup' ? '80%' : '48%', gap: 10, paddingTop: 6 }}>
              <T kind="title" size={30} color={C.onDark} header>{SNACKS[move].name}</T>
              <T color={C.onDark}>{cueNow(s)}</T>
              <Btn label={ask ? 'Show again' : 'Show me'} look="plain" icon="play" fg={C.onDark} tall={44} start style={{ paddingHorizontal: 0 }} onPress={() => { setAsk(true); show(); }} />
              <Btn label="Stop here" look="plain" fg={C.onDark} tall={44} start style={{ paddingHorizontal: 0 }} onPress={() => act({ type: 'stop' })} />
            </View>
          </View>
          <Row style={{ justifyContent: 'space-between' }}><Sets f={f} color={C.onDark} bg={PALE} done={C.paper} onDone={C.green} /></Row>
          <Amount f={f} color={C.onDark} bg={PALE} />
          {SNACKS[move].canLoad ? <Weight f={f} color={C.onDark} bg={PALE} /> : <View style={{ minHeight: 48, justifyContent: 'center' }}><T color={C.onDark} style={{ textAlign: 'center' }}>Bodyweight</T></View>}
          <View><Undo f={f} color={C.onDark} link={C.onDark} style={{ justifyContent: 'center' }} /><Btn label={main.label} look="paper" tall={58} onPress={main.go} /></View>
        </Enter> : done ? <Enter on="done" style={{ flexGrow: 1, gap: 10 }}>
          <T kind="head" color={C.onDark}>{didText(s)}, done.</T>
          <Undo f={f} color={C.onDark} link={C.onDark} />
          <View style={{ flexGrow: 1 }} />
          <Btn label={s.counts ? 'Keep tonight full length' : 'Take these off tonight'} look="glass" onPress={() => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' })} />
          {s.stoppedEarly ? <Btn label="Carry on where I stopped" look="paper" onPress={() => act({ type: 'resume' })} /> : <Btn label="Borrow more sets" look="paper" onPress={() => { setPicked([]); act({ type: 'again' }); }} />}
        </Enter> : <>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}><T kind="head" color={C.onDark}>Now</T><T color={C.onDark} live>{picked.length ? `About ${snackMinutes(picked.length)} minutes` : 'Nothing yet'}</T></Row>
          <Row gap={8} style={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
            {picked.map((m, i) => <Enter key={`${m}${i}`} from={-24}><Tap label={`Put ${SNACKS[m].name.toLowerCase()} back in tonight`} onPress={() => setPicked(picked.filter((_x, at) => at !== i))} style={{ minHeight: 56, borderRadius: 28, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.paper }}><T kind="strong">{s.mode === 'time' ? `${lengthText(SNACKS[m].seconds)} ${SNACKS[m].unit}` : `${SNACKS[m].reps} ${SNACKS[m].unit}`}</T><Icon name="x" size={18} color={C.soft} /></Tap></Enter>)}
          </Row>
          <View style={{ flexGrow: 1, minHeight: short ? 60 : 130 }}>
            {picked.length && !short ? <View style={{ position: 'absolute', left: -22, right: -22, top: 0, bottom: 0 }}><Figure move={picked[picked.length - 1]} bg={C.green} mat="#0a5f4f" light="night" side={0.56} label={`3D person doing ${SNACKS[picked[picked.length - 1]].name.toLowerCase()}`} /></View> : null}
            <View style={{ flexGrow: 1, justifyContent: 'flex-end', width: short ? '100%' : '50%', paddingBottom: 8, gap: 8 }}><Row gap={0}><ModeSwitch f={f} bg={PALE} on="rgba(252,251,247,0.24)" color={C.onDark} /></Row><T color={C.onDark}>{picked.length > 3 ? 'That’s plenty for one go.' : 'You’re free until 11:00.'}</T><Undo f={f} color={C.onDark} link={C.onDark} height={0} /></View>
          </View>
          <Btn label={picked.length === 1 ? 'Start this set' : `Start these ${picked.length} sets`} disabled={!picked.length} look="paper" tall={58} onPress={() => { act({ type: 'queue', moves: picked }); act({ type: 'start' }); auto(); setAsk(true); }} />
        </>}
      </View>
    </Page>
  );
}
