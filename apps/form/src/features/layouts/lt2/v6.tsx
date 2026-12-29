// 6. One question at a time. The app asks; the answers sit under the thumb and shape the day.
// New here: a short check on how you feel, which changes what is proposed.
import { useState } from 'react';
import { View } from 'react-native';
import { canStart, hasRecords, isMissed, isOn, NAME, planFor, setsIn, weekday, weight, workoutDay } from './model';
import { Changed, Contents, Cue, DayDetail, Ease, Fig, Log, Main, Masthead, Page, Quiet, StartButton, T, Tap, useCurrent, useLt2, useRest, Week, WorkoutBar, mmss } from './ui';

export function Answer({ label, more, onPress, testID }: { label: string; more?: string; onPress: () => void; testID?: string }) {
  const { look, short } = useLt2();
  return <Tap testID={testID} onPress={onPress} style={{ minHeight: short ? 56 : 66, borderRadius: 33, backgroundColor: look.raised, paddingHorizontal: 26, paddingVertical: 8, marginTop: 10 }}><T r="head" size={22} >{label}</T>{more ? <T r="small" soft>{more}</T> : null}</Tap>;
}
type Step = 'time' | 'feel' | 'plan' | 'moved';
export function Today() {
  const { s, act, look, short, top, bottom } = useLt2(), [step, setStep] = useState<Step>('time'), on = isOn(s), missed = isMissed(s), next = workoutDay(s), other = s.selected !== s.today;
  const question = !canStart(s) ? 'Today is done. Is there anything else?' : step === 'moved' ? `It is on ${weekday(next ?? s.today)} now.` : !on && step === 'time' ? (missed ? `${weekday(s.today - 1)} went by. What shall we do about it?` : `Today is for rest. How would you like to spend it?`) : step === 'time' ? (hasRecords(s) ? 'Good morning, Alex. How much time do you have?' : 'Welcome, Alex. How much time do you have for the first one?') : step === 'feel' ? 'And how do you feel today?' : `Then ${NAME.toLowerCase()}, for ${s.minutes} minutes.`;
  const time = (minutes: 20 | 35) => { act({ type: 'minutes', minutes }); setStep('feel'); };
  return (
    <View style={{ flex: 1, backgroundColor: look.tint, paddingTop: top, paddingBottom: Math.max(14, bottom) }}>
      <Masthead /><Week style={{ paddingHorizontal: 14 }} />
      <View style={{ flex: 1, paddingHorizontal: 24 }}><View style={{ flex: 1 }}><Page tone={look.tint} pad={0} topPad={0}>
        {other ? <Ease on={s.selected} style={{ paddingTop: 24 }}><DayDetail day={s.selected} /><Quiet label="Back to today" onPress={() => act({ type: 'home' })} /></Ease> : <View style={{ flex: 1 }}>
          <Ease on={question} style={{ flex: 1, justifyContent: 'center', paddingVertical: 12 }}><T r="hero" size={short ? 30 : 38}>{question}</T>
            {step === 'plan' && canStart(s) ? <><T r="lede" soft style={{ marginTop: 8 }}>{`${planFor(s.minutes).length} movements, ${setsIn(planFor(s.minutes))} sets.`}</T><Contents style={{ marginTop: 12 }} /></> : null}<Changed place="length" /><Changed place="day" /></Ease>
          <Ease on={`a${step}${on}`} from={16}>
            {!canStart(s) ? <><Answer testID="lt2-snack" label="A three-minute snack" onPress={() => act({ type: 'snack' })} /><Answer label="See what was recorded" onPress={() => act({ type: 'panel', panel: 'recorded' })} /></>
              : step === 'moved' ? <Answer label="A three-minute snack instead" onPress={() => act({ type: 'snack' })} />
              : step === 'time' && !on ? <>{missed ? <Answer label="Do it today" onPress={() => setStep('feel')} /> : <Answer testID="lt2-snack" label="With a three-minute snack" onPress={() => act({ type: 'snack' })} />}<Answer label={missed ? 'Leave it, carry on with the plan' : 'By resting'} more={next ? `The next workout is on ${weekday(next)}` : undefined} onPress={() => (missed ? act({ type: 'let-go' }) : next && act({ type: 'select', day: next }))} />{missed ? null : <Answer label="With a workout after all" onPress={() => setStep('feel')} />}</>
              : step === 'time' ? <><Answer testID="lt2-a-35" label="35 minutes" more="The whole workout" onPress={() => time(35)} /><Answer testID="lt2-a-20" label="About 20" more="Three movements, two sets each" onPress={() => time(20)} /><Answer testID="lt2-snack" label="Only a few" more="A three-minute snack, no equipment" onPress={() => act({ type: 'snack' })} /><Quiet testID="lt2-none" center label="None today" style={{ marginTop: 4 }} onPress={() => { act({ type: 'reschedule', from: s.today, to: s.today + 1 }); setStep('moved'); }} /></>
              : step === 'feel' ? <><Answer testID="lt2-fresh" label="Fresh" onPress={() => setStep('plan')} /><Answer label="As usual" onPress={() => setStep('plan')} /><Answer testID="lt2-tired" label="A little tired" more="I will keep it to 20 minutes" onPress={() => { act({ type: 'minutes', minutes: 20 }); setStep('plan'); }} /><Quiet center label="Change my first answer" style={{ marginTop: 4 }} onPress={() => setStep('time')} /></>
              : <><StartButton /><Quiet testID="lt2-again" center label="Change my answers" onPress={() => setStep('time')} /></>}
          </Ease>
        </View>}
      </Page></View></View>
    </View>
  );
}
/** Do the set, then say how it went. */
export function Workout() {
  const { s, act, short, H } = useLt2(), { m, set, plan, complete } = useCurrent(), [ask, setAsk] = useState<'do' | 'how' | 'edit'>(complete ? 'edit' : 'do'), rest = useRest();
  const keep = () => { act({ type: 'log', now: Date.now() }); setAsk('do'); };
  return (
    <Page foot={ask === 'edit' ? <Log sets={false} /> : ask === 'how' ? <><Main testID="lt2-log" label={`Yes, ${s.reps} at ${weight(s.kg, m.each)}`} onPress={keep} /><Quiet testID="lt2-different" center label="It was different" onPress={() => setAsk('edit')} /></>
      : <><View style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>{s.notice ? <Changed place="set" /> : null}</View><Main testID="lt2-done" label="I have done this set" onPress={() => setAsk('how')} /><View style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T r="small" soft>{rest !== null ? `Rest, ${mmss(rest)}. Go on when you are ready.` : set < m.sets ? `After this, set ${set + 1}.` : plan[s.move + 1] ? `After this, ${plan[s.move + 1].name.toLowerCase()}.` : 'This is the last one.'}</T></View></>}>
      <WorkoutBar />
      <T r="lede" soft>{`${m.name}, set ${set} of ${m.sets}`}</T>
      <Ease on={`${ask}${m.id}`} style={{ flex: 1 }}>
        {ask === 'do' ? <><T r="hero" size={short ? 30 : 38}>{`${s.reps} repetitions, ${weight(s.kg, m.each)}.`}</T><Fig style={{ flex: 1, minHeight: short ? 150 : H * 0.3, marginHorizontal: -24 }} /><Cue style={{ minHeight: 88 }} /></>
          : <><T r="hero" size={short ? 30 : 38} style={{ marginTop: 6 }}>{ask === 'how' ? `Was that ${s.reps} at ${weight(s.kg, m.each)}?` : 'What did you do?'}</T>{ask === 'edit' ? <Quiet label="Back to the movement" onPress={() => setAsk('do')} /> : <><T r="lede" soft style={{ marginTop: 8 }}>Only the sets you confirm are kept.</T><Quiet label="Not yet" onPress={() => setAsk('do')} /></>}</>}
      </Ease>
    </Page>
  );
}
