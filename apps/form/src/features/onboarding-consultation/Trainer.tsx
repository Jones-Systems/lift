// The trainer's side of the table: the sage screens, where something is explained and the person answers to it.
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { useFlow } from './flow';
import { AHEAD, ASKED, daysPhrase, joined, ready, RED_FLAGS, signOf, soreNouns, wantOf, type Answers, type ScreenId } from './model';
import type { SourceId } from './sources';
import { gutter, useLook } from './theme';
import { Answer, Button, Laid, rise, Spoken, T, TextLink } from './ui';
import { dim, space } from './tokens';

function Page({ children, footer, low }: { children: ReactNode; footer: ReactNode; low?: boolean }) {
  const f = useFlow();
  return (
    <>
      <ScrollView testID="consult-scroll" style={p.fill} contentContainerStyle={[p.scroll, low && p.low]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      <View style={[p.footer, { paddingBottom: f.bottom + 14 }]}>{footer}</View>
    </>
  );
}

function Welcome() {
  const f = useFlow(), { height } = useLook();
  return (
    <Page low footer={(
      <>
        <Button testID="consult-begin" label="Begin the consultation" onPress={f.next} />
        <Button testID="consult-sign-in" kind="quiet" label="I already have an account" onPress={() => f.open({ title: 'Sign in', testID: 'consult-sign-in-sheet', body: <SignIn /> })} />
      </>
    )}>
      <T role="heading" style={[p.wordmark, { top: f.top + (height < 620 ? 16 : 30) }]}>form</T>
      <View style={[p.welcome, height < 620 && p.welcomeShort]}>
        <Spoken><T role="display" accessibilityRole="header">Let’s start with a proper conversation.</T></Spoken>
        <Spoken order={1}><T role={height < 620 ? 'note' : 'voice'} tone="soft">A few good questions, about five minutes, and a written summary that becomes your plan.</T></Spoken>
        <Spoken order={2}><T role="body" tone="soft">Form is an app for strength, made for ages 35 to 75. There’s no person at the other end, and it doesn’t replace your doctor.</T></Spoken>
      </View>
    </Page>
  );
}
function SignIn() {
  const f = useFlow();
  return <><T role="body">Sign-in would open here. In this preview nothing is sent and no account is checked.</T><Button testID="consult-sign-in-back" label="Start the consultation instead" onPress={() => { f.close(); f.go('reading'); }} /></>;
}

function Sign() {
  const f = useFlow(), want = wantOf(f.a), chosen = f.a.sign !== null ? want.signs[f.a.sign] : null, missing = ready('sign', f.a);
  return (
    <Page footer={<Button testID="consult-continue" label={missing ?? (f.returning ? 'Done' : 'Continue')} disabled={!!missing} onPress={f.next} />}>
      <View style={p.gutter}>
        <Spoken><T role="question" accessibilityRole="header">How would you know it was working?</T></Spoken>
        <Spoken order={1}><T role="body" tone="soft">Not a number. Something you’d notice in an ordinary week.</T></Spoken>
      </View>
      <View style={p.list} accessibilityRole="radiogroup">
        {want.signs.map((x, i) => <Answer key={x.short} order={i} voice testID={`sign-${i}`} title={x.short} selected={f.a.sign === i} onPress={() => f.set({ sign: i })} />)}
      </View>
      {chosen ? (
        <View style={[p.gutter, p.scene]} key={chosen.short} accessibilityLiveRegion="polite">
          <Spoken><T role="voice" testID="consult-scene">{chosen.scene}</T></Spoken>
          <Spoken order={2}><T role="body" tone="soft">When? First the movements feel familiar and steadier. Days like this one take longer, and people differ widely, so we’ll watch for it and not promise a date.</T></Spoken>
          <TextLink testID="consult-sign-source" label="How much people differ" onPress={() => f.cite(['spread'], 'We ask you about this every few weeks, so progress is judged by your week as well as by the weights.')} />
        </View>
      ) : null}
    </Page>
  );
}

/** A range drawn to scale, growing from its low end to its high end. */
function RangeLine({ from, to, max, unit, mark }: { from: number; to: number; max: number; unit: string; mark?: { at: number; label: string } }) {
  const { c, reduce } = useLook(), grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { grow.value = reduce ? 1 : withDelay(180, withTiming(1, { duration: 900, easing: rise })); }, [grow, reduce]);
  const bar = useAnimatedStyle(() => ({ width: `${((to - from) / max) * 100 * grow.value}%` }));
  return (
    <View style={p.range} accessible accessibilityLabel={`From ${from} to ${to}${unit}${mark ? `, ${mark.label}` : ''}`}>
      <View style={p.rangeEnds}><T role="heading">{`${from}${unit}`}</T>{mark ? <T role="label" tone="glow">{mark.label}</T> : null}<T role="heading">{`${to}${unit}`}</T></View>
      <View style={[p.rangeTrack, { backgroundColor: c.deepLine }]}>
        <Reanimated.View style={[p.rangeFill, { left: `${(from / max) * 100}%`, backgroundColor: c.glow }, bar]} />
        {mark ? <View style={[p.rangeMark, { left: `${(mark.at / max) * 100}%`, backgroundColor: c.deep }]} /> : null}
      </View>
    </View>
  );
}

function Ahead() {
  const f = useFlow(), { c, reduce, width, large } = useLook(), [at, setAt] = useState(0), stop = AHEAD[at];
  const cell = (width - gutter * 2) / AHEAD.length, x = useSharedValue(0);
  useEffect(() => { x.value = withTiming(at, { duration: reduce ? 0 : 460, easing: rise }); }, [at, reduce, x]);
  const lamp = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * cell }] }));
  return (
    <Page footer={<Button testID="consult-continue" label="Continue" onPress={f.next} />}>
      <View style={p.gutter}>
        <Spoken><T role="question" accessibilityRole="header">What to expect</T></Spoken>
        <Spoken order={1}><T role="body" tone="soft">{`${f.a.days.length ? `Training on ${daysPhrase(f.a.days)}, ` : ''}this is how it usually goes.`.replace(/^this/, 'This')}</T></Spoken>
      </View>
      <View style={[p.stops, large && p.stopsWrap]} accessibilityRole="tablist">
        {large ? null : <><View style={[p.stopLine, { backgroundColor: c.deepLine }]} /><Reanimated.View style={[p.stopLamp, { width: cell }, lamp]}><View style={[p.lamp, { backgroundColor: c.glow }]} /></Reanimated.View></>}
        {AHEAD.map((s, i) => (
          <Pressable key={s.id} testID={`ahead-${s.id}`} accessibilityRole="tab" accessibilityState={{ selected: at === i }} aria-selected={at === i} onPress={() => setAt(i)} style={[p.stop, large ? p.stopWide : p.fill]}>
            {large ? null : <View style={p.dotSpace}><View style={[p.dot, { backgroundColor: at === i ? c.glow : c.onDeepSoft }]} /></View>}
            <T role="label" tone={at === i ? 'glow' : 'soft'} style={large ? undefined : p.center}>{s.tab}</T>
          </Pressable>
        ))}
      </View>
      <View style={[p.gutter, p.scene]} key={stop.id} accessibilityLiveRegion="polite">
        <Laid><T role="heading">{stop.title}</T></Laid>
        {stop.id === 'months' ? <RangeLine from={18} to={254} max={254} unit=" days" mark={{ at: 60, label: 'often about two months' }} /> : null}
        {stop.id === 'later' ? <RangeLine from={0} to={250} max={250} unit="%" /> : null}
        <Spoken order={1}><T role="voice">{stop.text}</T></Spoken>
        {stop.source ? <TextLink testID="consult-ahead-source" label="Where this comes from" onPress={() => f.cite([stop.source as SourceId])} /> : null}
        {at < AHEAD.length - 1 ? <View style={p.then}><Button testID="ahead-next" kind="second" label={`Then: ${AHEAD[at + 1].tab.toLowerCase()}`} onPress={() => setAt(at + 1)} /></View> : null}
      </View>
    </Page>
  );
}

export function UrgentCare() {
  return (
    <>
      <T role="body">Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>
      {RED_FLAGS.map((flag) => <View key={flag} style={p.flag}><T role="body" tone="green" accessibilityElementsHidden>•</T><T role="body" style={p.fill}>{flag}</T></View>)}
      <T role="detail" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</T>
    </>
  );
}
function Pause() {
  const f = useFlow();
  return (
    <Page footer={<Button testID="consult-continue" label="I’ll have it checked" onPress={f.next} />}>
      <View style={[p.gutter, p.scene]}>
        <Spoken><T role="question" accessibilityRole="header">Let’s get that checked first.</T></Spoken>
        <Spoken order={1}><T role="voice">{soreNouns(f.a) ? `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${soreNouns(f.a)}.` : 'A new change in balance should be checked by a clinician before you train.'}</T></Spoken>
        <Spoken order={2}><T role="body" tone="soft">We’ll finish your plan now, so it’s ready when you are. Before the first session opens, we’ll ask whether you’ve been seen.</T></Spoken>
        <TextLink testID="consult-urgent" icon="info" label="When to get urgent care" onPress={() => f.open({ title: 'Get help now', body: <UrgentCare />, testID: 'consult-urgent-sheet' })} />
      </View>
    </Page>
  );
}

/** A study, what it found, and the line it became in this person's plan. */
function Trace({ study, found, plan, source, order }: { study: string; found: string; plan: string; source: SourceId; order: number }) {
  const f = useFlow(), { c, reduce } = useLook(), grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { grow.value = reduce ? 1 : withDelay(150 + order * 260, withTiming(1, { duration: 520, easing: rise })); }, [grow, order, reduce]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  return (
    <View style={p.trace}>
      <View style={p.traceRail}><View style={[p.traceDot, { borderColor: c.glow }]} /><Reanimated.View style={[p.traceLine, { backgroundColor: c.glow }, line]} /><View style={[p.traceDot, { borderColor: c.glow, backgroundColor: c.glow }]} /></View>
      <View style={p.traceText}>
        <View><TextLink testID={`trace-${source}`} label={study} onPress={() => f.cite([source])} /><T role="body" tone="soft">{found}</T></View>
        <View><T role="label" tone="glow">In your plan</T><T role="note">{plan}</T></View>
      </View>
    </View>
  );
}
function Reply({ id, a }: { id: string; a: Answers }) {
  const f = useFlow();
  if (id === 'how') return (
    <>
      <T role="body" tone="soft">We start from published research, turn each finding into a simple rule, and fit the rule to what you told us.</T>
      <Trace order={0} source="who" study="A World Health Organization guideline" found="Strengthen all major muscle groups, two days a week or more." plan={`Each session works legs, back and chest${a.days.length ? `, on ${daysPhrase(a.days)}` : ''}.`} />
      <Trace order={1} source="spread" study="A study of 585 adults" found="The same program gave very different results." plan="Your weights follow your own log, never an average." />
      <T role="body" tone="soft">Every exercise says what it rests on: research, something you told us, or our own judgment.</T>
    </>
  );
  if (id === 'hard') return (
    <>
      <T role="body">Less than you might fear. Every set stops while you could still do one or two more. In a small eight-week trial of people who already trained, that built about as much thigh muscle as going to the limit.</T>
      <TextLink testID="reply-hard-source" label="Where this comes from" onPress={() => f.cite(['effort'], 'Each set in your plan has a number of repetitions you should be able to pass by one or two. If you can’t, the next set gets lighter.')} />
    </>
  );
  if (id === 'pain') return (
    <>
      <T role="body">Effort is normal, and you may be a little sore for a day or two. Sharp pain isn’t: stop that movement and tell us where. We’ll offer another that does the same job if there is one, or leave it out. Across 378 trials, exercise programs didn’t raise the risk of serious harm, though minor complaints were somewhat more common.</T>
      <TextLink testID="reply-pain-source" label="Where this comes from" onPress={() => f.cite(['harm'])} />
      <TextLink testID="reply-urgent" label="When to get urgent care" onPress={() => f.open({ title: 'Get help now', body: <UrgentCare />, testID: 'consult-urgent-sheet' })} />
    </>
  );
  if (id === 'unknown') return <T role="body">Quite a lot. We can’t see you move, so we can’t correct your form. We can’t say how quickly you’ll improve. We don’t diagnose, treat or replace a clinician. And no guideline or study we cite has tested or endorsed Form itself.</T>;
  return <T role="body">They shape your plan and stay on this phone until you choose to save them. Answers about your body and health are kept with the plan only if you say so, and you can delete them. In this preview, nothing is saved or sent at all.</T>;
}
function Questions() {
  const f = useFlow(), { c } = useLook(), [openId, setOpen] = useState<string | null>(null);
  return (
    <Page footer={<Button testID="consult-continue" label={openId ? 'Write up my summary' : 'No questions, write it up'} onPress={f.next} />}>
      <View style={p.gutter}>
        <Spoken><T role="voice" testID="consult-joined">{joined(f.a)}</T></Spoken>
        <Spoken order={1}><T role="question" accessibilityRole="header" style={p.asking}>Before we write this up, what would you like to ask?</T></Spoken>
      </View>
      <View style={p.asked}>
        {ASKED.map((x, i) => {
          const on = openId === x.id;
          return (
            <Laid key={x.id} order={i}>
              <View style={[p.askedItem, on && { backgroundColor: c.deepLift }]}>
                <Pressable testID={`asked-${x.id}`} accessibilityRole="button" accessibilityState={{ expanded: on }} aria-expanded={on} onPress={() => setOpen(on ? null : x.id)} style={p.askedHead}>
                  <T role="voice" style={p.fill}>{x.ask}</T><Icon name={on ? 'chevron-up' : 'chevron-down'} size="standard" color={c.glow} />
                </Pressable>
                {on ? <View style={p.reply} testID={`reply-${x.id}`}><Reply id={x.id} a={f.a} /></View> : null}
              </View>
            </Laid>
          );
        })}
      </View>
    </Page>
  );
}

export const TRAINER: Partial<Record<ScreenId, ComponentType>> = { welcome: Welcome, sign: Sign, ahead: Ahead, 'careful-pause': Pause, questions: Questions };
export { signOf };

const p = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, scroll: { paddingTop: space.s18, paddingBottom: space.s24, gap: space.s18 }, low: { flexGrow: 1, justifyContent: 'flex-end' }, footer: { paddingHorizontal: gutter, paddingTop: space.s10, gap: space.s8 },
  asking: { marginTop: space.s8 }, gutter: { paddingHorizontal: gutter, gap: space.s10 }, list: { paddingHorizontal: gutter - 14, gap: space.s4 }, scene: { gap: space.s14 },
  wordmark: { position: 'absolute', left: gutter }, welcome: { paddingHorizontal: gutter, gap: space.s18, paddingTop: dim.trainer.welcome.paddingTop }, welcomeShort: { gap: space.s10, paddingTop: space.s40 },
  stops: { flexDirection: 'row', marginHorizontal: gutter }, stopsWrap: { flexWrap: 'wrap', gap: space.s6 }, stop: { minHeight: dim.trainer.stop.minHeight, alignItems: 'center', gap: space.s4 }, stopWide: { width: dim.trainer.stopWide.width, minHeight: dim.trainer.stopWide.minHeight, alignItems: 'flex-start', justifyContent: 'center' },
  stopLine: { position: 'absolute', left: dim.trainer.stopLine.left, right: dim.trainer.stopLine.right, top: dim.trainer.stopLine.top, height: dim.trainer.stopLine.height }, stopLamp: { position: 'absolute', left: 0, top: dim.trainer.stopLamp.top, height: dim.trainer.stopLamp.height, alignItems: 'center' }, lamp: { width: dim.trainer.lamp.width, height: dim.trainer.lamp.height, borderRadius: dim.trainer.lamp.borderRadius },
  dotSpace: { height: dim.trainer.dotSpace.height, justifyContent: 'center' }, dot: { width: dim.trainer.dot.width, height: dim.trainer.dot.height, borderRadius: dim.trainer.dot.borderRadius },
  range: { gap: space.s8 }, rangeEnds: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }, rangeTrack: { height: dim.trainer.rangeTrack.height, borderRadius: dim.trainer.rangeTrack.borderRadius }, rangeFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: dim.trainer.rangeFill.borderRadius }, rangeMark: { position: 'absolute', top: dim.trainer.rangeMark.top, width: dim.trainer.rangeMark.width, height: dim.trainer.rangeMark.height, borderRadius: dim.trainer.rangeMark.borderRadius },
  then: { alignSelf: 'flex-start' }, flag: { flexDirection: 'row', gap: space.s10 },
  asked: { paddingHorizontal: gutter - 14, gap: space.s4 }, askedItem: { borderRadius: dim.trainer.askedItem.borderRadius, paddingHorizontal: space.s14 }, askedHead: { minHeight: dim.trainer.askedHead.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, reply: { gap: space.s14, paddingBottom: space.s18 },
  trace: { flexDirection: 'row', gap: space.s12 }, traceRail: { width: dim.trainer.traceRail.width, alignItems: 'center', paddingTop: space.s12, paddingBottom: space.s30 }, traceDot: { width: dim.trainer.traceDot.width, height: dim.trainer.traceDot.height, borderRadius: dim.trainer.traceDot.borderRadius, borderWidth: dim.trainer.traceDot.borderWidth }, traceLine: { flex: 1, width: dim.trainer.traceLine.width, transformOrigin: 'top' }, traceText: { flex: 1, gap: space.s12 },
});
