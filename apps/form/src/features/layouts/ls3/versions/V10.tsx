// 10. Design version of 4: ink on paper. Tonight is a short text and each set is a numeral in it; tapping one writes it into
// the sentence below. No filled boxes, only lettering, and one solid ink bar at the foot of the page to act with.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Figure } from '../Figure';
import { Btn, C, Enter, F, Icon, logButton, Page, Row, T, Tap, Undo, useCue, useSettings, useTop } from '../kit';
import { covered, cueNow, didText, entryText, PLAN, SNACKS, snackMinutes, tonight, weightText, type Flow } from '../model';
import type { MoveId } from '../moves';

const PALE = '#a9bab6';
export function V10({ f }: { f: Flow }) {
  const { s, act, left: secs } = f, { height, scale } = useSettings(), space = useTop(), short = height < 740, [picked, setPicked] = useState<MoveId[]>(['squat', 'pushup']), { cue, show, auto } = useCue(), t = tonight(s), main = logButton(f);
  const doing = s.view === 'doing', done = s.view === 'done' || s.view === 'later', move = s.snack as MoveId, list = s.queue ?? Array<MoveId>(s.sets).fill(move), size = (short ? 40 : 50) * (1 + (scale - 1) * 0.35), minutes = done ? t.minutes : 33 - picked.length * 3;
  const bar = (label: string, go: () => void, off = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={go} style={({ pressed }) => ({ backgroundColor: off ? PALE : pressed ? C.green : C.ink, minHeight: 74 + space.bottom, paddingBottom: space.bottom - 4, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })}>
      <T kind="head" color={C.onDark}>{label}</T><Icon name="arrow-right" size={26} color={C.onDark} />
    </Pressable>
  );
  /** The snack as one sentence: done in green, now in ink, still to come in grey. */
  const sentence = <Text allowFontScaling={false} accessibilityRole="header" style={{ fontFamily: F.display, fontSize: size, lineHeight: size * 1.08, letterSpacing: -0.6, color: C.ink }}>
    {(doing ? list : picked).map((m, i, all) => { const e = doing ? s.done[i] : undefined, now = doing && i === s.done.length, tint = e ? C.green : !doing || now ? C.ink : PALE; return <Text key={i} style={{ color: tint }}>{e ? `${entryText(e)}\u00a0` : now ? (s.mode === 'time' ? `${secs} seconds of ` : `${s.reps}\u00a0`) : s.mode === 'time' ? '' : `${SNACKS[m].reps}\u00a0`}{(s.mode === 'time' && !doing && i === 0 ? SNACKS[m].name : SNACKS[m].unit).replace('-', '\u2011')}{i < all.length - 1 ? ', ' : '.'}</Text>; })}
    {!doing && !picked.length ? <Text style={{ color: PALE }}>Nothing yet.</Text> : null}
  </Text>;
  const link = (label: string, go: () => void, icon?: 'play') => <Btn key={label} label={label} look="plain" icon={icon} tall={48} start style={{ paddingHorizontal: 0, marginRight: 22, minWidth: 48, alignSelf: 'flex-start' }} onPress={go} />;
  if (doing) return (
    <Page pad={0} style={{ paddingBottom: 0 }}>
      <View style={{ paddingHorizontal: 24, gap: 6 }}><Enter on="doing">{sentence}</Enter><T size={21} line={28}>{cueNow(s)}</T></View>
      <View style={{ flexGrow: 1, minHeight: short ? 150 : 260 }}>
        <Figure move={move} bg={C.paper} mat="#f1eee4" cue={cue} side={move === 'pushup' ? 1 : 0.72} label={`3D person doing ${SNACKS[move].name.toLowerCase()}`} />
        <View style={{ position: 'absolute', left: 24, bottom: 0, alignItems: 'flex-start' }}>{link('Show me', show, 'play')}{link('Stop here', () => act({ type: 'stop' }))}</View>
      </View>
      <View style={{ paddingHorizontal: 24, paddingBottom: 10 }}>
        <Undo f={f} />
        {([['reps', s.mode === 'time' ? `${secs} seconds` : `${s.reps} reps`, s.mode === 'time' ? 'seconds' : 'reps', s.mode === 'time' ? 10 : 1], ['weight', SNACKS[move].canLoad ? weightText(s.weight) : 'Bodyweight', 'weight', 5]] as const).map(([k, text, field, by]) => (
          <Row key={k} gap={0} style={{ minHeight: 56 }}><T kind="strong" size={24} style={{ flex: 1 }} live>{text}</T>{k === 'weight' && !SNACKS[move].canLoad ? null : <>
            {([['minus', -1, 'Less'], ['plus', 1, 'More']] as const).map(([icon, d, word]) => <Tap key={icon} label={`${word}: ${field}`} onPress={() => act({ type: 'step', field, by: d * by })} style={{ width: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', opacity: f.running && field === 'seconds' ? 0.3 : 1 }}><Icon name={icon} size={30} color={C.ink} /></Tap>)}</>}</Row>
        ))}
      </View>
      {bar(main.label, main.go)}
    </Page>
  );
  return (
    <Page pad={0} style={{ paddingBottom: 0 }}>
      <View style={{ paddingHorizontal: 24 }}>
        <T kind="head" size={24} line={30} live>Tonight, {minutes} minutes</T>
        <T color={C.soft}>{done ? (s.counts ? `${t.off} of 11 sets done.` : 'Full length, as planned.') : 'Tap a number to do that set now.'}</T>
        <View style={{ marginTop: short ? 6 : 16 }}>
          {PLAN.map((p) => (
            <Row key={p.move} gap={0} style={{ flexWrap: scale > 1.3 ? 'wrap' : 'nowrap', minHeight: short ? 48 : 60 }}>
              <T style={{ flex: scale > 1.3 ? undefined : 1, width: scale > 1.3 ? '100%' : undefined }}>{SNACKS[p.move].name}</T>
              {Array.from({ length: p.sets }, (_, i) => { const from = p.sets - i, was = done && covered(s, p.move) >= from, moved = !done && picked.filter((m) => m === p.move).length >= from; return (
                <Tap key={i} chosen={moved} label={`${p.reps} ${SNACKS[p.move].name.toLowerCase()}, set ${i + 1}${was ? ', done' : moved ? ', moved to now' : ''}`} onPress={() => { if (done) return; setPicked(moved ? picked.filter((_m, at) => at !== picked.lastIndexOf(p.move)) : picked.length < 4 ? [...picked, p.move] : picked); }} style={{ width: 58, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' }}>
                  {was ? <Icon name="check" size={28} color={C.green} /> : <T kind="strong" size={32} line={38} max={1.4} color={moved ? '#c6d1ce' : C.ink}>{p.reps}</T>}
                </Tap>); })}
            </Row>
          ))}
        </View>
      </View>
      <View style={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 18, gap: 8 }}>
        {done ? <Enter on="done" style={{ gap: 6 }}>
          <T kind="hero" size={short ? 40 : 50} line={short ? 43 : 54} color={C.green} header>{didText(s)}.</T>
          <Undo f={f} />
          {link(s.counts ? 'Keep tonight full length' : 'Take these off tonight', () => act({ type: 'set', patch: { counts: !s.counts }, says: s.counts ? 'Tonight is full length' : 'Tonight is shorter' }))}
        </Enter> : <Enter on={picked.length} from={-20} style={{ gap: 6 }}>
          <T kind="head" color={C.green}>{picked.length ? `Now, ${s.mode === 'time' ? 'by time' : `about ${snackMinutes(picked.length)} minutes`}` : 'Now'}</T>
          {sentence}
          <Row gap={0} style={{ flexWrap: 'wrap' }}>{picked.length ? link('Clear', () => setPicked([])) : null}{link(s.mode === 'time' ? 'Count reps instead' : 'Go by time instead', () => act({ type: 'set', patch: { mode: s.mode === 'time' ? 'reps' : 'time' } }))}</Row>
          <Undo f={f} height={0} />
        </Enter>}
      </View>
      {done ? bar(s.stoppedEarly ? 'Carry on' : 'Borrow more sets', () => { if (s.stoppedEarly) act({ type: 'resume' }); else { setPicked([]); act({ type: 'again' }); } }) : bar(picked.length === 1 ? 'Start this set' : `Start ${picked.length || 'these'} sets`, () => { act({ type: 'queue', moves: picked }); act({ type: 'start' }); auto(); }, !picked.length)}
    </Page>
  );
}
