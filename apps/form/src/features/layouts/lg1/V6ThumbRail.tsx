// 6. Thumb rail. The colour is one tall band down the side of the hand that holds the phone, and the whole band is the button.
// Everything else stays white and still, with all the numbers in view at once and the sets side by side. Added idea: choose the hand; the rail moves to it.
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Icon } from '../../shared/icons';
import { MOVES, SESSION, clock, estimate, minutes, moveAt, platesText, setAt, thousands, volume } from './model';
import { Undo, against, did, goOn, nextLabel, planned, spokenClock, timer } from './parts';
import { accent, onAccent, pale, steel, type Tone } from './tokens';
import { B, Daylight, Num, Person, Plates, Press, Round, Soft, Stepper, T, WORD, Wash, boxStyle, toneOf, type Session } from './ui';

const ICON = { today: 'play', ready: 'play', work: 'check', rest: 'skip-forward', done: 'house' } as const;
const SHORT = { today: 'Start', ready: 'Start', work: 'Log set', rest: 'Next set', done: 'Today' } as const;

export function ThumbRail({ x }: { x: Session }) {
  const { s, short, big } = x, [left, setLeft] = useState(false), [show, setShow] = useState(false), color = toneOf(x), page: Tone = { ...(x.daylight ? pale.done : steel.done), bg: '#FFFFFF', panel: '#EEF3F6' }, going = s.phase === 'ready' || s.phase === 'work' || s.phase === 'rest', rail = big ? 150 : 118;
  const m = moveAt(s), set = setAt(s), done = s.logged.filter((l) => l.move === s.plan[s.at].move), best = done.length ? Math.max(...done.map((l) => estimate(l.reps, l.weight))) : estimate(m.last[0][0], m.last[0][1]);
  const later = s.plan.slice(s.at).find((p) => p.move !== s.plan[s.at].move);
  const inside = !x.daylight ? (going ? color.bg : steel.ready.bg) : s.phase === 'rest' ? pale.rest.mat : pale.today.mat;
  return (
    <B f={1} bg={page.bg} row style={left ? mirrored : undefined}>
      <B f={1} pt={x.top + 2} pb={x.foot} px={20} g={short ? 8 : 14}>
        <B>
          <T s={24} f="bold" c={page.ink} heading>{going ? m.name : SESSION.name}</T>
          <T s={17} c={page.soft} id="where">{going ? `Set ${set.n} of ${set.of}` : s.phase === 'done' ? against(s) : `${minutes(s)} min, 3 movements`}</T>
        </B>
        {going ? (
          <>
            <B g={8}><Stepper x={x} field="reps" tone={page} s={short ? 36 : 44} grow={false} stack /><Stepper x={x} field="weight" tone={page} s={short ? 36 : 44} grow={false} stack /></B>
            <ScrollView style={full} contentContainerStyle={[grow, boxStyle({ g: short ? 10 : 16, pb: 8 })]} showsVerticalScrollIndicator={false}>
              {show ? <Person x={x} tone={page} style={boxStyle({ h: short ? 190 : 300 })} /> : (
                <>
                  <B row ai="center" g={12} wrap><Plates weight={s.weight} tone={page} h={short ? 44 : 58} /><T s={17} f="strong" c={page.ink}>{platesText(s.weight)}{'\n'}each side</T></B>
                  <B row wrap g={16}>
                    <Fact tone={page} name="Last time" value={(m.last[set.n - 1] ?? m.last[0]).join(' × ')} /><Fact tone={page} name="Est. max" value={`${best} lb`} />
                  </B>
                  <B row={!big} g={6}>{Array.from({ length: set.of }, (_, i) => {
                    const l = done[i], now = i === set.n - 1;
                    return <B key={i} f={big ? undefined : 1} min={58} r={20} bg={l ? (x.daylight ? pale.work.mat : steel.work.panel) : page.panel} ai="center" jc="center" py={6}><T s={18} f="strong" c={l || now ? page.ink : page.soft} lines={1}>{l ? String(l.reps) : `Set ${i + 1}`}</T><T s={16} c={l || now ? page.ink : page.soft} line={1.15} lines={1}>{l ? `${l.weight} lb` : now ? 'now' : 'later'}</T></B>;
                  })}</B>
                  {s.phase === 'rest' ? <Undo x={x} tone={page} short /> : null}
                  {short && s.phase === 'rest' ? null : <T s={18} f="strong" c={page.ink}>{s.phase === 'rest' ? `Then ${later ? MOVES[later.move].name.toLowerCase() : 'you are done'}` : m.cue}</T>}
                  {short || big ? null : <Person x={x} tone={page} quiet={s.phase === 'rest'} mode={s.phase === 'ready' ? 'show' : s.phase === 'rest' ? 'stand' : 'hold'} left={4} right={4} top={2} bottom={6} style={boxStyle({ f: 1, min: 170 })} />}
                </>
              )}
            </ScrollView>
          </>
        ) : (
          <ScrollView style={full} contentContainerStyle={[grow, boxStyle({ g: short ? 12 : 20, pt: 10, pb: 8, jc: s.phase === 'done' ? undefined : 'space-between' })]} showsVerticalScrollIndicator={false}>
            {s.phase === 'done' ? <B><T s={short ? 54 : 64} f="num" c={page.mark} tight={-0.05} id="number">{thousands(volume(s.logged))}</T><T s={17} f="strong" c={page.soft}>lb lifted</T></B> : null}
            {MOVES.map((q, i) => <B key={q.id} g={4}><T s={20} f="strong" c={page.ink}>{q.name}</T><T s={18} c={page.soft}>{s.phase === 'done' ? did(s.logged.filter((l) => l.move === i)) : planned(s, i)}</T>{s.phase === 'done' ? null : <><Plates weight={s.weights[i]} tone={page} h={short ? 36 : 72} /><T s={17} c={page.soft}>{`${platesText(s.weights[i])} each side`}{short ? '' : `\nLast time ${did(q.last.map(([reps, weight]) => ({ reps, weight })))}`}</T></>}</B>)}
            {s.phase === 'done' ? <T s={17} c={page.soft}>{`Next: ${SESSION.next}, ${SESSION.nextDay}`}</T> : null}
            {s.phase === 'done' && s.back ? <Press onPress={() => x.act({ type: 'undo' })} id="undo" label="Undo the last step" style={boxStyle({ min: 48, px: 16, r: 24, bg: page.panel, jc: 'center', ai: 'center' })}><T s={17} f="strong" c={page.ink}>Undo last step</T></Press> : null}
          </ScrollView>
        )}
        <B row g={8} style={left ? mirrored : undefined}>
          <Daylight x={x} tone={page} />
          {going ? <>{short || big ? <Round icon="person-standing" on={show} label={show ? 'Back to the numbers' : 'Show the movement'} onPress={() => setShow(!show)} tone={page} bg={show ? page.ink : undefined} c={show ? page.bg : undefined} id="show" /> : null}<Round icon="flag" label="Finish now" onPress={() => x.act({ type: 'finish' })} tone={page} id="finish" /></> : null}
          {short || big ? <Round icon={left ? 'arrow-right' : 'arrow-left'} label={left ? 'Move the band to the right hand' : 'Move the band to the left hand'} onPress={() => setLeft(!left)} tone={page} id="hand" /> : <Soft label={left ? 'Right hand' : 'Left hand'} onPress={() => setLeft(!left)} tone={page} px={16} id="hand" />}
        </B>
      </B>
      <B w={rail + 10} pt={short ? 8 : 12} pb={short ? 8 : 12} style={left ? boxStyle({ pl: 10 }) : boxStyle({ pr: 10 })}>
        <Press onPress={goOn(x)} id="main" label={s.phase === 'rest' ? `${nextLabel(s)}. ${spokenClock(x.left)} of rest left` : nextLabel(s)} style={full}>
          <Wash to={inside} calm={x.calm} r={44} style={[full, boxStyle({ clip: true })]}>
            {/* The rest drains out of the rail from the top. */}
            {s.phase === 'rest' ? <B at={{ l: 0, r: 0, t: 0 }} h={`${Math.round(x.rested * 100)}%`} bg={x.daylight ? pale.rest.panel : steel.ready.bg} /> : null}
            <B f={1} ai="center" pt={short ? 22 : 30} pb={short ? 40 : 86} px={6} jc="space-between">
              <T s={18} f="bold" c={color.ink} center live id="state">{WORD[s.phase]}</T>
              {s.phase === 'rest' ? <B ai="center" g={2}><T s={42} f="num" c={color.ink} tight={-0.05} id="number">{timer(x)}</T><T s={16} c={color.ink}>{`of ${clock(s.restFor)}`}</T></B> : s.phase === 'work' ? <B ai="center"><Num value={String(s.reps)} calm={x.calm} s={72} f="num" c={color.mark} tight={-0.05} id="number" /><T s={17} f="strong" c={color.soft}>reps</T></B> : s.phase === 'ready' ? <B ai="center"><Num value={String(s.weight)} calm={x.calm} s={48} f="num" c={color.mark} tight={-0.05} id="number" /><T s={17} f="strong" c={color.soft}>lb</T></B> : null}
              <B ai="center" g={10}><B w={84} h={84} r={42} bg={accent} ai="center" jc="center"><Icon name={ICON[s.phase]} size={34} color={onAccent} /></B><T s={18} f="bold" c={color.ink} center>{s.phase === 'rest' && set.n === 1 ? 'Set up next' : SHORT[s.phase]}</T></B>
            </B>
          </Wash>
        </Press>
      </B>
    </B>
  );
}
const Fact = ({ name, value, tone }: { name: string; value: string; tone: Tone }) => <B><T s={16} c={tone.soft}>{name}</T><T s={20} f="strong" c={tone.ink}>{value}</T></B>;
const full = { flex: 1 } as const, grow = { flexGrow: 1 } as const, mirrored = { flexDirection: 'row-reverse' } as const;
