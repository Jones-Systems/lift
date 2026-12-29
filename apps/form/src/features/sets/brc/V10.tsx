// 10. Clinical: the way back, in steps. It starts from the time off, not from feeling bad, and follows the pattern sports
// medicine uses after an injury: one step at a time, and the person's answer after each decides hold, repeat or move on.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fullBody, load, dose, wayBack, type Hold, type Pace, type Sign, type Step } from './data';
import { Btn, CarePage, Chip, Enter, GatePage, Go, Page, Pair, Press, Row, s, SignCheck, T, useGlide, useLook, useRoomy, useStage, useStory } from './kit';
import { sp, tint } from './tokens';
import { Icon } from '../../shared/icons';

type Because = 'ill' | 'away' | 'busy';
type Story = { days: number; because: Because; pace: Pace | 'original'; done: ('easy' | 'right' | 'much')[]; repeat: number; /** Steps passed over because the one before felt easy. */ skipped: number[] };
const START: Story = { days: 6, because: 'ill', pace: 'usual', done: [], repeat: 0, skipped: [] };
const because: Record<Because, string> = { ill: 'Ill', away: 'Away', busy: 'Busy' };

export function V10({ state }: { state: string }) {
  const story = useStory<Story>(state === 'repeat' ? { ...START, done: ['right', 'much'], repeat: 1 } : state === 'next' ? { ...START, done: ['right'] } : START);
  const [view, setView] = useState<'gap' | 'check' | 'steps' | 'doctor' | 'rate' | 'later'>(({ steps: 'steps', next: 'steps', repeat: 'steps', check: 'check', doctor: 'doctor', rate: 'rate', later: 'later' } as const)[state as 'steps'] ?? 'gap'), [picked, setPicked] = useState<number | null>(null), [care, setCare] = useState<Sign[]>(state === 'care' ? ['chest'] : []);
  const look = useLook(), { begin } = useStage(), [hold, setHold] = useState<Hold | null>(state === 'doctor' ? 'doctor' : null), { days, because: why, pace, done, repeat, skipped } = story.now, ill = why === 'ill';
  const base: Step[] = pace === 'original' ? [{ day: 'Mon 18', share: 1, sets: 14, minutes: 42, moves: fullBody }] : wayBack(days, pace, ill), reached = done.length - repeat + skipped.length, at = Math.min(reached, base.length - 1), maySkip = !ill && at + 2 < base.length, shown = picked ?? at, step = base[Math.min(shown, base.length - 1)], over = reached >= base.length;

  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setView('later'); }} />;
  if (view === 'check') return <Page name="Before you start again" onBack={() => setView('gap')}><View style={s.gap16}><T r="title" header>Before you start again</T><SignCheck title="Do you still have any of these?" onDone={setCare} onNone={() => setView(hold ? 'doctor' : 'steps')} /><Go label="It was serious, or I was in hospital" onPress={() => { setHold('doctor'); setView('doctor'); }} testID="serious" /></View></Page>;
  if (view === 'doctor' && hold) return <GatePage hold={hold} onBack={() => setView('gap')} onClear={() => { story.change({ pace: hold === 'doctor' ? 'slower' : 'usual' }); setHold(null); setView('steps'); }} onWait={() => setView('later')} />;
  if (view === 'later') return (
    <Page name="Workouts stay off" tab="today" foot={<Btn kind="quiet" label="I’m ready to look again" onPress={() => setView(hold ? 'doctor' : 'gap')} testID="ready" />}>
      <T r="title" header>Workouts are off</T><T style={st.lead}>Until you say so. No date, no reminders and no targets. Your history stays in Progress.</T>
    </Page>
  );
  if (view === 'rate') return (
    <Page name="How was that?" onBack={() => setView('steps')} backLabel="Steps">
      <T r="title" header>{`Step ${at + 1} done. How was it?`}</T>
      <View style={st.rate}>
        {([['easy', 'Easy', ill && at + 1 < base.length ? 'Next step. No skipping ahead after an illness.' : maySkip ? 'Skip one step.' : at + 1 < base.length ? 'Next step.' : 'Back to your usual.'], ['right', 'About right', at + 1 < base.length ? 'Next step.' : 'Back to your usual.'], ['much', 'Too much', 'Same step again. The later ones move back with it.']] as const).map(([id, label, line]) => (
          <Press key={id} onPress={() => { story.change({ done: [...done, id], repeat: repeat + (id === 'much' ? 1 : 0), skipped: id === 'easy' && maySkip ? [...skipped, at + 1] : skipped }); setPicked(null); setView('steps'); }} testID={`rate-${id}`} style={[st.rateRow, { backgroundColor: look.quiet }]}><T r="head">{label}</T><T r="small">{line}</T></Press>
        ))}
        <Go label="I felt unwell during it" onPress={() => setView('check')} testID="unwell" />
      </View>
    </Page>
  );
  if (view === 'steps') return (
    <Page name={over ? 'Back to your usual' : done[done.length - 1] === 'much' ? `Step ${at + 1}, once more` : `The way back: step ${shown + 1}`} tab="plan" foot={over ? <Btn kind="quiet" label="Undo" icon="undo-2" onPress={story.undo} testID="undo" /> : <Row>{done.length ? <Btn kind="quiet" label="Undo" icon="undo-2" onPress={() => { setPicked(null); story.undo(); }} style={s.fill} testID="undo" /> : null}<Btn label={shown === at ? `Start step ${at + 1}` : `Go to step ${at + 1}`} onPress={() => (shown === at ? begin({ moves: base[at].moves, onCare: setCare, onDone: () => setView('rate') }) : setPicked(null))} style={s.fill} testID="begin-step" /></Row>}>
      <T r="title" header live>{over ? 'Back to your usual' : done[done.length - 1] === 'much' ? `Step ${at + 1}, once more` : pace === 'original' ? 'Your original plan' : `${base.length} steps back to 16\u00a0kg`}</T>
      <Chart steps={base} at={over ? base.length : at} shown={Math.min(shown, base.length - 1)} onPick={setPicked} skipped={skipped} label={`${because[why]}, ${days} days`} />
      {over ? <T style={st.lead}>Your plan runs as it did before. The time off stays in your history with its name.</T> : (
        <Enter key={`${shown}${pace}`} style={st.detail}>
          <Pair><T r="head">{`Step ${shown + 1}, ${step.day}`}</T><T>{`${step.minutes} min, ${step.sets} sets`}</T></Pair>
          {step.moves.map((m) => { const was = fullBody.find((x) => x.id === m.id)!; return <Pair key={m.id} style={st.move}><T r="strong" style={s.shrink}>{m.name}</T><Row gap={8}>{was.kg !== m.kg ? <T struck color={look.soft}>{String(was.kg)}</T> : null}<T>{`${load(m)}, ${dose(m)}`}</T></Row></Pair>; })}
          {shown === at ? <Go label="I’ve already done it" onPress={() => setView('rate')} testID="finish" /> : null}
        </Enter>
      )}
      {over ? null : <><T r="strong" style={st.sub}>Pace</T><Row wrap gap={8}>{([['slower', 'Gentler'], ['usual', 'Usual'], ...(ill ? [] : [['quicker', 'Quicker']]), ['original', 'Original plan']] as [Pace | 'original', string][]).map(([id, label]) => <Chip key={id} role="radio" label={label} on={pace === id} onPress={() => { setPicked(null); story.change({ pace: id, done: [], repeat: 0, skipped: [] }); }} testID={`pace-${id}`} />)}</Row>
        <T color={look.soft} style={st.lead}>{pace === 'original' && ill ? 'The full weights straight away. After being ill, a lighter first one is the better try.' : 'Dates move with you. A step waits until you do it.'}</T></>}
    </Page>
  );
  return (
    <Page name="Today: time off" tab="today" foot={<><Btn label="I’m ready, show the way back" onPress={() => setView(ill ? 'check' : 'steps')} testID="show-way" /><Go center label="Not yet" onPress={() => setView('later')} testID="not-yet" /></>}>
      <T r="small" color={look.soft}>Monday 18 January</T>
      <T r="title" header>Good to see you</T>
      <T style={st.lead}>Your plan waited. If this is right, Form works out an easier start from it.</T>
      <View style={[st.gap, { backgroundColor: look.quiet }]}>
        <T r="strong">Time off</T>
        <View style={s.between}><Round icon="minus" label="One day fewer" onPress={() => story.change({ days: Math.max(1, days - 1) })} testID="days-less" /><View style={s.fill} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${days} days`}><T r="number" center>{String(days)}</T><T center>{days === 1 ? 'day' : 'days'}</T></View><Round icon="plus" label="One day more" onPress={() => story.change({ days: Math.min(60, days + 1) })} testID="days-more" /></View>
      </View>
      <Row wrap gap={8} style={st.why}>{(Object.keys(because) as Because[]).map((x) => <Chip key={x} role="radio" label={because[x]} on={why === x} onPress={() => story.change({ because: x, pace: 'usual' })} testID={`because-${x}`} />)}</Row>
      <T live>{`${wayBack(days, 'usual', ill).length - 1 || 1} easier ${wayBack(days, 'usual', ill).length - 1 === 1 ? 'workout' : 'workouts'} first, then your usual. ${ill ? 'After being ill, no step is skipped.' : 'If one feels easy, you can skip the next.'}`}</T>
    </Page>
  );
}
function Round({ icon, label, onPress, testID }: { icon: 'plus' | 'minus'; label: string; onPress: () => void; testID: string }) {
  const look = useLook();
  return <Press label={label} onPress={onPress} testID={testID} style={[st.round, { backgroundColor: look.card }]}><Icon name={icon} size={24} color={look.ink} /></Press>;
}
/** Squat weight before, during and after: the time off is a named, filled stretch between the two, never a drop to zero. */
function Chart({ steps, at, shown, skipped, onPick, label }: { steps: readonly Step[]; at: number; shown: number; skipped: readonly number[]; onPick: (i: number) => void; label: string }) {
  const look = useLook(), glide = useGlide(), roomy = useRoomy(), tall = 128, h = (kg: number) => (kg / 16) * tall;
  return (
    <View style={st.chart}>
      <T r="small" color={look.soft}>Goblet squat, kg</T>
      <View style={[st.bars, { minHeight: tall + 34 }]}>
        {roomy ? null : [14, 16].map((kg, i) => i === 0 && steps.length > 4 ? null : <View key={i} style={st.past}><View style={[st.bar, { height: h(kg), backgroundColor: look.edge }]}><T r="smallStrong" most={1.1} color={look.on} center>{String(kg)}</T></View><T r="label" most={1.1} color={look.soft} center>{i ? 'Mon\n11' : 'Sat\n9'}</T></View>)}
        <View style={st.off}><View style={[st.bar, st.offBar, { height: h(11), backgroundColor: look.quiet }]}><T r="smallStrong" most={1.2} center>{label}</T></View><T r="label" most={1.1} color={look.soft} center>{' \n '}</T></View>
        {steps.map((step, i) => {
          const kg = step.moves[0].kg!, on = i === shown, past = i < at && !skipped.includes(i), passed = i < at && !past;
          return (
            <Press key={i} role="tab" on={on} label={`Step ${i + 1}, ${step.day}, ${kg} kilos${past ? ', done' : passed ? ', skipped' : ''}`} onPress={() => onPick(i)} testID={`step-${i + 1}`} style={st.step}>
              <View style={[st.bar, { height: h(kg), backgroundColor: past ? look.edge : on ? look.accent : tint.step }, glide('height, background-color')]}>{past ? <View style={st.tick}><Icon name="check" size={18} color={look.on} /></View> : <T r="smallStrong" most={1.1} color={on ? look.on : look.ink} center>{String(kg)}</T>}</View>
              <T r="label" most={1.1} color={on ? look.ink : look.soft} center>{step.day.replace(' ', '\n')}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  lead: { marginTop: sp[8] }, gap: { borderRadius: sp[24], padding: sp[18], marginTop: sp[18] }, round: { width: sp[60], height: sp[60], borderRadius: sp[30], alignItems: 'center' }, why: { marginTop: sp[16], marginBottom: sp[12] },
  rate: { marginTop: sp[20], gap: sp[10] }, rateRow: { borderRadius: sp[20], paddingHorizontal: sp[20], paddingVertical: sp[14] }, chart: { marginTop: sp[14] }, bars: { flexDirection: 'row', alignItems: 'flex-end', gap: sp[6], marginTop: sp[6] }, past: { flex: 1, gap: sp[6] }, step: { flex: 1.15, gap: sp[6], justifyContent: 'flex-end' }, off: { flex: 1.7, gap: sp[6] },
  bar: { borderRadius: sp[12], paddingTop: sp[8] }, offBar: { justifyContent: 'center', paddingTop: 0, paddingHorizontal: sp[4] }, tick: { alignItems: 'center' }, detail: { marginTop: sp[18], gap: sp[2] }, move: { minHeight: sp[36] }, sub: { marginTop: sp[16], marginBottom: sp[8] },
});
