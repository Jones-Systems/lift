// 10. A design version of “Now over next”. Tone on tone: no white, no panels, only two neighbouring steps of one steel blue.
// The lettering is tall and narrow, the big numbers are themselves the controls, and the person, seen exactly from the side,
// stands on the colour that comes next.
import { ScrollView } from 'react-native';
import { Icon } from '../../shared/icons';
import { MOVES, SESSION, clock, minutes, moveAt, platesText, setAt, thousands, volume, type MoveId, type Phase } from './model';
import { MoveLines, RestStep, Top, Undo, against, goOn, nextLabel, spokenClock, timer } from './parts';
import { ladder } from './tokens';
import { B, Enter, Main, Num, Person, Press, T, Wash, boxStyle, toneOf, type Session } from './ui';

/** Straight from the side, where depth and back angle show best. */
const SIDE: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [1.32, 0.05, 1.1], 'overhead-press': [1.1, 0.05, 1.1], 'bent-over-row': [1.45, 0.06, 1.1] };

export function ToneOnTone({ x }: { x: Session }) {
  const { s, h, short, big } = x, steps = ladder[x.daylight ? 'pale' : 'steel'], m = moveAt(s), set = setAt(s), going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest', lastSet = s.at + 1 >= s.plan.length;
  const after: Phase = s.phase === 'today' ? 'ready' : s.phase === 'ready' ? 'work' : s.phase === 'work' ? (lastSet ? 'done' : 'rest') : s.phase === 'rest' ? (set.n === 1 ? 'ready' : 'work') : 'today';
  const now = steps[s.phase], next = steps[after], tone = { ...toneOf(x), bg: now, panel: next, mat: next }, low = big ? 200 : short ? 132 : 158;
  const coming = s.phase === 'today' ? 'Back squat, set 1' : s.phase === 'ready' ? `${s.reps} reps, then rest` : s.phase === 'work' ? (lastSet ? 'Last set, then done' : `Rest ${clock(Math.max(30, m.rest - s.cut))}, then ${set.n < set.of ? `set ${set.n + 1}` : MOVES[s.plan[s.at + 1].move].name.toLowerCase()}`) : s.phase === 'rest' ? `${m.name}, set ${set.n} of ${set.of}` : `${SESSION.next}, ${SESSION.nextDay}`;
  return (
    <Wash to={next} calm={x.calm} style={full}>
      <Wash to={now} calm={x.calm} style={[boxStyle({ h: h - low, px: 22, pt: x.top, rb: 38 })]}>
        <Top x={x} tone={tone} bg={next} />
        {going ? (
          <>
            <B row g={14} mt={short ? 2 : 12} ai="flex-start"><Dial x={x} field="reps" ink={tone.ink} soft={tone.soft} bg={next} s={short || big ? 96 : 118} /><Dial x={x} field="weight" ink={tone.ink} soft={tone.soft} bg={next} s={short || big ? 96 : 118} /></B>
            <B f={1} style={s.phase === 'rest' ? undefined : boxStyle({ mb: -22 })}>
              {s.phase === 'rest' ? (
                <Enter calm={x.calm} style={[full, boxStyle({ jc: 'center', g: short ? 4 : 12, pb: 14 })]}>
                  <T s={short || big ? 96 : 176} f="narrow" c={tone.mark} tight={-0.02} line={0.92} id="number" label={spokenClock(x.left)}>{timer(x)}</T>
                  <RestStep x={x} tone={tone} /><Undo x={x} tone={tone} short />
                </Enter>
              ) : big ? <T s={20} f="strong" c={tone.ink}>{m.cue}</T> : (
                <>
                  <Person x={x} tone={tone} quiet={short} view={SIDE[m.id]} mode={s.phase === 'ready' ? 'show' : 'hold'} left={112} right={8} top={short ? 6 : -4} bottom={122} style={boxStyle({ at: { l: -22, r: -22, t: 0, b: -96 } })} />
                  <T s={18} f="strong" c={tone.ink} style={boxStyle({ mw: 118, mt: 8 })}>{s.phase === 'ready' ? `${platesText(s.weight)} each side` : m.cue}</T>
                </>
              )}
            </B>
          </>
        ) : (
          <ScrollView style={full} contentContainerStyle={[apart, boxStyle({ pb: big ? 14 : 24, pt: short ? 4 : 20, g: 14 })]} showsVerticalScrollIndicator={false}>
            <B><T s={s.phase === 'done' ? (short || big ? 118 : 152) : short || big ? 130 : 210} f="narrow" c={tone.mark} tight={-0.02} line={s.phase === 'done' ? 1.02 : 0.92} id="number">{s.phase === 'done' ? thousands(volume(s.logged)) : String(minutes(s))}</T><T s={20} f="strong" c={tone.soft}>{s.phase === 'done' ? `lb lifted. ${against(s)}.` : 'minutes'}</T></B>
            <B g={12}><MoveLines s={s} tone={tone} g={16} size={20} />{s.phase === 'done' ? <Undo x={x} tone={tone} /> : null}</B>
          </ScrollView>
        )}
      </Wash>
      <B f={1} px={22} pt={short ? 10 : 14} pb={x.foot} jc="space-between"><T s={18} f="strong" c={tone.ink} id="next">{`Next: ${coming}`}</T><Main label={nextLabel(s)} onPress={goOn(x)} /></B>
    </Wash>
  );
}
/** A number you change where it stands. */
function Dial({ x, field, ink, soft, bg: key, s }: { x: Session; field: 'reps' | 'weight'; ink: string; soft: string; bg: string; s: number }) {
  const unit = field === 'reps' ? 'reps' : 'lb', what = field === 'reps' ? 'rep' : '5 pounds', button = boxStyle({ w: 48, h: 48, r: 24, ai: 'center', jc: 'center', bg: key });
  return (
    <B f={field === 'reps' ? 5 : 6} id={`step-${field}`} g={2}>
      <Num value={String(x.s[field])} calm={x.calm} s={s} f="narrow" c={ink} tight={-0.02} line={0.9} lines={1} label={`${x.s[field]} ${unit}`} />
      {x.big ? <T s={18} f="strong" c={soft}>{unit}</T> : null}
      <B row ai="center" g={10}>
        <Press onPress={() => x.act({ type: 'step', field, by: -1 })} id={`${field}-less`} label={`One ${what} less`} style={button}><Icon name="minus" size={24} color={ink} /></Press>
        {x.big ? null : <T s={18} f="strong" c={soft}>{unit}</T>}
        <Press onPress={() => x.act({ type: 'step', field, by: 1 })} id={`${field}-more`} label={`One ${what} more`} style={button}><Icon name="plus" size={24} color={ink} /></Press>
      </B>
    </B>
  );
}
const full = { flex: 1 } as const, apart = { flexGrow: 1, justifyContent: 'space-between' } as const;
