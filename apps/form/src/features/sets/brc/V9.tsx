// 9. Clinical: the week as a budget of sets, the way a household budget moves money between envelopes. The answer is an
// amount, not a feeling: take sets off today, then let them go, move them to Saturday, or spread them over next week.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fullBody, MINUTES_PER_SET, recentSets, setsOf, upperBody, wayBack, type Hold, type Move, type Sign } from './data';
import { Btn, CarePage, Enter, GatePage, Go, Page, Press, Row, s, SignCheck, T, useGlide, useLook, useRoomy, useStage, useStory } from './kit';
import { part, sp, tint } from './tokens';
import { Icon } from '../../shared/icons';

const MON = 13, FULL = setsOf(fullBody), SAT = setsOf(upperBody), WEEK = MON + FULL + SAT, SAT_ROOM = 4;
type Where = 'go' | 'saturday' | 'spread';
type Story = { today: number; where: Where; set: boolean };
/** Sets come off the last movement first, then one from each, so the big movements keep theirs longest. */
export function trim(moves: readonly Move[], keep: number): Move[] {
  const left = moves.map((m) => m.sets);
  let over = left.reduce((a, b) => a + b, 0) - keep;
  while (over > 0 && left[left.length - 1] > 0) { left[left.length - 1] -= 1; over -= 1; }
  for (let i = left.length - 2; over > 0; i = i <= 0 ? left.length - 2 : i - 1) if (left[i] > 0) { left[i] -= 1; over -= 1; }
  return moves.map((m, i) => ({ ...m, sets: left[i] }));
}

export function V9({ state }: { state: string }) {
  const story = useStory<Story>({ today: state === 'less' || state === 'moved' ? 8 : state === 'zero' ? 0 : FULL, where: state === 'moved' ? 'saturday' : 'go', set: false });
  const [view, setView] = useState<'week' | 'check' | 'paused' | 'back'>(({ check: 'check', paused: 'paused', back: 'back' } as const)[state as 'check'] ?? 'week'), [care, setCare] = useState<Sign[]>(state === 'care' ? ['faint'] : []), look = useLook(), roomy = useRoomy(), { begin } = useStage(), [hold, setHold] = useState<Hold | null>(null);
  const { today, where, set } = story.now, free = FULL - today, toSat = where === 'saturday' ? Math.min(free, SAT_ROOM) : 0, sat = SAT + toSat, total = MON + today + sat, kept = trim(fullBody, today);
  const to = (n: number) => story.change({ today: Math.max(0, Math.min(FULL, n)), set: false });

  if (care.length) return <CarePage reported={care} onMistake={() => setCare([])} onDone={(next) => { setCare([]); setHold(next); setView('paused'); }} />;
  if (view === 'check') return <Page name="Ill: a quick check" onBack={() => setView('week')} backLabel="This week"><View style={s.gap16}><T r="title" header>Pausing for illness</T><SignCheck onDone={setCare} onNone={() => setView('paused')} /></View></Page>;
  if (view === 'paused') return (
    <Page name="Budget paused" tab="plan" foot={<><Btn label="I’m better, open it again" onPress={() => setView('back')} testID="reopen" />{hold ? null : <Go center label="Undo the pause" icon="undo-2" onPress={() => setView('week')} testID="undo-pause" />}</>}>
      <T r="title" header>Paused until you say</T>
      <T style={st.lead}>The weekly number is off. So are reminders. The 24 sets left this week are let go, not carried over.</T>
      <View style={st.history}><Bar label="28 Dec" n={34} /><Bar label="4 Jan" n={31} /><Bar label="11 Jan" n={MON} note="then paused" /><Bar label="18 Jan" n={null} note="Paused" /></View>
      <T color={look.soft}>Weeks before this are still in Progress, unchanged.</T>
    </Page>
  );
  if (view === 'back' && hold) return <GatePage hold={hold} onClear={() => setHold(null)} onWait={() => setView('paused')} />;
  if (view === 'back') return <Back onCare={setCare} onSerious={() => setHold('doctor')} onBack={() => setView('paused')} />;

  // At large text the control comes first, so taking sets off never needs a scroll.
  const control = (
      <View style={[st.control, { backgroundColor: look.quiet }]}>
        <T r="strong">How much feels right today?</T>
        <View style={[s.between, st.stepper]}>
          <Press label="Two sets fewer" onPress={() => to(today - 2)} disabled={today === 0} testID="fewer" style={[st.step, { backgroundColor: look.card }]}><Icon name="minus" size={26} color={look.ink} /></Press>
          <View style={st.count} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${today} sets today`}><T r="number" center>{String(today)}</T><T r="small" center>{today ? `sets, ${today * MINUTES_PER_SET} minutes` : 'a rest day'}</T></View>
          <Press label="Two sets more" onPress={() => to(today + 2)} disabled={today === FULL} testID="more" style={[st.step, { backgroundColor: look.card }]}><Icon name="plus" size={26} color={look.ink} /></Press>
        </View>
      </View>
  );
  return (
    <Page name={set ? `Budget: ${today} sets today` : free ? `Budget: ${free} sets freed` : 'The week in sets'} tab="plan" foot={set ? <Row><Btn kind="quiet" label="Undo" icon="undo-2" onPress={story.undo} style={s.fill} testID="undo" />{today ? <Btn label={`Start ${today * MINUTES_PER_SET} min`} onPress={() => begin({ moves: kept.filter((m) => m.sets), onCare: setCare })} style={s.fill} testID="start" /> : null}</Row> : free ? <Btn label={today ? `Set today to ${today} sets` : 'Make today a rest day'} onPress={() => story.change({ set: true })} testID="save" /> : <Btn label={`Start ${FULL * MINUTES_PER_SET} min`} onPress={() => begin({ moves: fullBody, onCare: setCare })} testID="start" />}>
      <View style={s.between}><T r="title" header live testID="total">{`${total} sets this week`}</T>{free ? <T struck color={look.soft}>{String(WEEK)}</T> : null}</View>
      {roomy ? control : null}
      <T color={look.soft} style={roomy ? st.lead : null}>{`Your last four full weeks: ${recentSets.join(', ')}.`}</T>
      <View style={st.days}>
        <Envelope label="Mon" note="done" n={MON} of={MON} tone="done" />
        <Envelope label="Today" note={today ? `${today * MINUTES_PER_SET} min` : 'rest'} n={today} of={FULL} tone="now" />
        <Envelope label="Sat" note={`${sat * MINUTES_PER_SET} min`} n={sat} of={SAT} tone="next" />
      </View>

      {roomy ? null : control}

      {free ? (
        <Enter key="free" style={st.free}>
          <T r="head">{set ? `${free} ${where === 'go' ? 'sets let go' : where === 'spread' ? 'sets spread over next week' : `freed, ${toSat} on Saturday`}` : `${free} sets freed`}</T>
          {set ? null : <View style={s.gap8}>{([['go', 'Let them go', 'Nothing to catch up on.'], ['saturday', `Move ${Math.min(free, SAT_ROOM)} to Saturday`, free > SAT_ROOM ? `Saturday takes ${SAT_ROOM} more at most. The rest are let go.` : 'Saturday gets a little longer.'], ['spread', 'Spread over next week', `${Math.ceil(free / 3)} more in each workout at most.`]] as const).map(([id, label, line]) => (
            <Press key={id} role="radio" on={where === id} onPress={() => story.change({ where: id, set: false })} testID={`where-${id}`} style={[st.choice, { backgroundColor: where === id ? look.accent : look.wash }]}><T r="strong" color={where === id ? look.on : look.ink}>{label}</T>{where === id ? <T r="small" color={look.on}>{line}</T> : null}</Press>
          ))}</View>}
          <T r="strong" style={st.sub}>What stays today</T>
          {today ? kept.map((m) => <View key={m.id} style={[s.between, st.move]}><T style={s.shrink} struck={!m.sets} color={m.sets ? look.ink : look.soft}>{m.name}</T>{roomy ? <T>{String(m.sets)}</T> : <Pips n={m.sets} of={fullBody.find((x) => x.id === m.id)!.sets} />}</View>) : <T>Nothing. That’s a rest day, and it counts as one.</T>}
        </Enter>
      ) : <T style={st.free} color={look.soft}>Take some off when you have less to give. You don’t have to say why.</T>}
      <Go label="I’m ill" onPress={() => setView('check')} testID="ill" />
    </Page>
  );
}

/** One day's sets as small marks. Sets taken away leave a light mark, so you see what changed. */
function Envelope({ label, note, n, of, tone }: { label: string; note: string; n: number; of: number; tone: 'done' | 'now' | 'next' }) {
  const look = useLook(), glide = useGlide(), color = tone === 'done' ? look.edge : tone === 'now' ? look.accent : tint.sets;
  return (
    <View style={st.day} accessible accessibilityLabel={`${label}: ${n} sets, ${note}`}>
      <View style={st.marks}>{Array.from({ length: Math.max(n, of) }, (_, i) => <View key={i} style={[st.mark, { backgroundColor: i < n ? color : look.quiet }, glide('background-color', 260)]} />)}</View>
      <T r="smallStrong" most={1.3}>{label}</T><T r="small" most={1.3} color={look.soft}>{note}</T>
    </View>
  );
}
function Pips({ n, of }: { n: number; of: number }) {
  const look = useLook();
  return <Row gap={5}>{Array.from({ length: of }, (_, i) => <View key={i} style={[st.pip, { backgroundColor: i < n ? look.accent : look.faint }]} />)}</Row>;
}
function Bar({ label, n, note }: { label: string; n: number | null; note?: string }) {
  const look = useLook();
  return <Row gap={12}><T r="small" style={st.barLabel} most={1.15}>{label}</T><View style={s.fill}><View style={[st.bar, { width: n === null ? '100%' : `${(n / 37) * 100}%`, backgroundColor: n === null ? look.quiet : look.accent }]}><T r="smallStrong" most={1.3} color={n === null ? look.ink : look.on}>{n === null ? note! : `${n} sets`}</T></View></View>{n !== null && note ? <T r="small" color={look.soft} most={1.3}>{note}</T> : null}</Row>;
}
function Back({ onSerious, onBack, onCare }: { onCare: (signs: Sign[]) => void; onSerious: () => void; onBack: () => void }) {
  const look = useLook(), { begin } = useStage(), steps = wayBack(6), [own, setOwn] = useState(false), [open, setOpen] = useState(false), days = own ? [MON, FULL, SAT] : steps.slice(0, 3).map((x) => x.sets), sum = days.reduce((a, b) => a + b, 0), names = ['Mon 18', 'Thu 21', 'Sat 23'];
  return (
    <Page name={own ? 'First week back: original plan' : 'First week back: a smaller budget'} onBack={open ? undefined : onBack} backLabel="Stay paused" foot={open ? <Row><Btn kind="quiet" label="Undo" icon="undo-2" onPress={() => setOpen(false)} style={s.fill} testID="undo-open" /><Btn label={`Start ${days[0] * MINUTES_PER_SET} min`} onPress={() => begin({ moves: own ? fullBody : steps[0].moves, onCare })} style={s.fill} testID="start-back" /></Row> : <Btn label={own ? 'Use my original plan' : `Open with ${sum} sets`} onPress={() => setOpen(true)} testID="open-budget" />}>
      <T r="title" header live>{open ? `Open again, ${sum} sets` : `${sum} sets for your first week`}</T>
      <T style={st.lead}>{open ? 'The first one waits until you start it. Nothing is counted against you if it moves.' : own ? 'The full number, with the weights you left with. After being ill, the smaller one is the better first try.' : `Not ${WEEK}. Weights start lighter too: squat with ${steps[0].moves[0].kg}\u00a0kg, not 16.`}</T>
      <View style={st.days}>{days.map((n, i) => <Envelope key={names[i]} label={names[i]} note={`${n * MINUTES_PER_SET} min`} n={n} of={[MON, FULL, SAT][i]} tone="now" />)}</View>
      {open ? null : <><Go label={own ? 'Smaller first week' : `My original plan, ${WEEK} sets`} onPress={() => setOwn(!own)} testID="original" /><Go label="It was a serious illness" onPress={onSerious} testID="serious" /></>}
    </Page>
  );
}

const st = StyleSheet.create({
  lead: { marginTop: sp[8] }, days: { flexDirection: 'row', gap: sp[18], marginTop: sp[18] }, day: { flex: 1, gap: sp[2] }, marks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: part.between, rowGap: sp[5], height: sp[64], alignContent: 'flex-end', marginBottom: sp[8] }, mark: { width: part.sixth, aspectRatio: 1, borderRadius: sp[6] },
  control: { borderRadius: sp[24], padding: sp[18], marginTop: sp[18], gap: sp[4] }, stepper: { gap: sp[8] }, step: { width: sp[60], height: sp[60], borderRadius: sp[30], alignItems: 'center' }, count: { flex: 1 },
  free: { marginTop: sp[20], gap: sp[12] }, choice: { borderRadius: sp[18], paddingHorizontal: sp[18], paddingVertical: sp[12], minHeight: sp[50] }, sub: { marginTop: sp[6] }, move: { minHeight: sp[34] }, pip: { width: sp[22], height: sp[12], borderRadius: sp[6] },
  history: { gap: sp[8], marginVertical: sp[24] }, barLabel: { width: sp[60] }, bar: { minHeight: sp[44], minWidth: sp[92], borderRadius: sp[14], paddingHorizontal: sp[12], justifyContent: 'center' },
});
