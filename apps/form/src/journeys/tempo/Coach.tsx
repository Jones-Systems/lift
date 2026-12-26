import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import type { Journey } from '../model';
import type { Routine } from '../port';
import { Bands } from './Bands';
import { coachMotion, coachStyle as c, ideaTints } from './coach.tokens';
import { asksToStop } from './CoachSafety';
import { Beats, Bow, Fling, Lean, Offer, PluckedBand, Release } from './CoachMotion';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Toss } from './PlanMotion';
import { answer, greeting, helpFor, lighter, lighterDone, mentioned, nextDay, openers, openWorkout, today } from './replies';
import { useStage } from './stage';
import { targetsFor, useExtras, type CoachAction, type Message } from './store';
import { color, s, type } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

type Button = { label: string; icon: SymbolName; run(): void };
/** Turns a reply's suggestions into buttons, leaving out anything that cannot be done right now. */
function useButtons(j: Journey, made: (undo: () => void) => void) {
  const stage = useStage(), extras = useExtras();
  const { active, paused, plan, sample, prefs } = j.data;
  return (message: Message): Button[] => (message.actions ?? []).flatMap((action: CoachAction): Button[] => {
    if (action === 'resume') return active ? [
      ...active.sets.length ? [{ label: 'Finish here', icon: 'check' as const, run: () => j.go('finish') }] : [], { label: 'Leave it for later', icon: 'clock', run: j.leave }]
      : paused && !asksToStop(message.text) ? [{ label: 'Resume workout', icon: 'play', run: j.begin }] : [];
    if (action === 'guide') {
      const guide = mentioned(message.text, j);
      return guide ? [{ label: 'Show me ' + guide.name.toLowerCase(), icon: 'play', run: () => j.go('guide', { guide }) }] : [];
    }
    if (action === 'progress') return active ? [] : [{ label: 'See my progress', icon: 'progress', run: () => j.select('progress') }];
    if (openWorkout(j) || !sample || !plan) return [];
    const day = nextDay(j), soon = (date: string) => date === today(j);
    switch (action) {
      case 'swap': return [{ label: 'Edit today’s workout', icon: 'swap', run: stage.edit }];
      case 'shorter': return plan.minutes > 5 ? [{ label: 'Shorten to 5 min', icon: 'short', run: () => j.go('shorten') }] : [];
      case 'move-day': return day ? [{ label: soon(day.date) ? 'Move my workout' : `Move ${dayText(day.date, { weekday: 'long' })}’s workout`, icon: 'plan', run: () => j.go('reschedule', { date: day.date }) }] : [];
      case 'rest-day': return day ? [{ label: soon(day.date) ? 'Take a rest day' : `Make ${dayText(day.date, { weekday: 'long' })} a rest day`, icon: 'heart', run: () => j.go('week', { date: day.date }) }] : [];
      case 'lighter': {
        const changes = lighter(j, extras);
        return changes.length ? [{ label: 'Make today lighter', icon: 'down', run() {
          const before = changes.map(({ move }) => ({ move, targets: targetsFor(move, extras) }));
          changes.forEach(({ move, targets }) => extras.setTargets(move, targets));
          extras.say({ from: 'coach', ...lighterDone(changes, prefs.unit) });
          made(() => before.forEach(({ move, targets }) => extras.setTargets(move, targets)));
        } }] : [];
      }
    }
  });
}

function Said({ message, fresh, buttons, place }: { message: Message; fresh: boolean; buttons: Button[]; place?: React.Ref<View> }) {
  if (message.from === 'you') return <Fling fresh={fresh} style={c.you}>
    <Lean style={[c.back, c.youBack]} />
    <View style={c.words} accessible accessibilityLabel={'You said, ' + message.text}><T style={s.white}>{message.text}</T></View>
  </Fling>;
  return <View ref={place} collapsable={false}>
    <Release fresh={fresh} style={c.coach} back={[c.back, c.coachBack]}>
      <View style={c.words} accessible accessibilityLabel={'Coach said, ' + message.text} accessibilityLiveRegion={fresh ? 'polite' : 'none'}><T>{message.text}</T></View>
    </Release>
    {buttons.length > 0 && <View style={c.actions}>
      {buttons.map((button, i) => <Offer key={button.label} index={i + 1}><Action kind="chip" icon={button.icon} label={button.label} onPress={button.run} /></Offer>)}
    </View>}
  </View>;
}

function Ideas({ ideas, ask, deep }: { ideas: string[]; ask(text: string): void; deep: boolean }) {
  const rows = deep ? [ideas.filter((_, i) => i % 2 === 0), ideas.filter((_, i) => i % 2)] : [ideas];
  return <ScrollView horizontal style={s.fit} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="ideas"
    contentContainerStyle={[c.ideas, deep && c.ideasDeep]} accessibilityLabel="Ideas to ask">
    {rows.map((row, r) => <View key={r} style={[c.ideaRow, r > 0 && c.ideaShift]}>
      {row.map((idea, i) => <Toss key={idea} index={i + r}>
        <Squeeze accessibilityRole="button" accessibilityLabel={idea} onPress={() => ask(idea)} style={c.idea}>
          <View style={[c.ideaBack, { backgroundColor: ideaTints[(i + r * 2) % ideaTints.length] }]} />
          <T kind="label">{idea}</T>
        </Squeeze>
      </Toss>)}
    </View>)}
  </ScrollView>;
}

function Write({ send }: { send(text: string): void }) {
  const { scale } = useLayout();
  const [text, setText] = useState('');
  const [focused, focus] = useState(false);
  const ready = !!text.trim();
  const go = () => { if (!ready) return; send(text.trim()); setText(''); };
  return <View style={[c.write, focused && c.writing]}>
    <TextInput value={text} onChangeText={setText} onSubmitEditing={go} submitBehavior="submit" returnKeyType="send" enterKeyHint="send"
      onFocus={() => focus(true)} onBlur={() => focus(false)} maxLength={400} accessibilityLabel="Message your coach" placeholder="Ask your coach"
      placeholderTextColor={color.muted} testID="coach-input"
      style={[c.input, scale > 1 && { fontSize: type.body.fontSize * scale, lineHeight: type.body.lineHeight * scale },
        Platform.OS === 'web' && { outlineStyle: 'none' } as never]} />
    <Squeeze accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !ready }} aria-disabled={!ready} onPress={go} style={c.send}>
      <View style={[c.sendBack, !ready && c.sendOff]} />
      <View><Icon name="send" tint={ready ? color.surface : color.muted} /></View>
    </Squeeze>
  </View>;
}

/** The bands keep whatever room the conversation leaves, and bow out when it needs it all. */
function Art({ j }: { j: Journey }) {
  const [room, measure] = useState(0);
  const fits = room > coachMotion.artRoom;
  const [size, keep] = useState(0);
  useEffect(() => { if (fits) keep(room); }, [fits, room]);
  return <View style={c.art} onLayout={event => measure(event.nativeEvent.layout.height)}>
    {(fits || size > 0) && <Bow gone={!fits} size={fits ? undefined : size} done={() => keep(0)}><Bands days={Math.max(1, j.week.target)} quiet={j.quiet} /></Bow>}
  </View>;
}

function Hello({ j, big, plan }: { j: Journey; big: boolean; plan: Routine | null }) {
  const stage = useStage();
  const { title, line } = greeting(j);
  const open = openWorkout(j);
  return <View style={[c.hello, !big && c.helloSmall]}>
    <T kind={big ? 'title' : 'sub'}>{title}</T>
    <T>{line}</T>
    {!j.data.active && plan && <Arrive index={1} from="left" style={s.start}>
      <Action kind="chip" icon="play" label={open ? 'Resume workout' : 'Start workout'} onPress={open ? j.begin : stage.start} />
    </Arrive>}
  </View>;
}

export function CoachPage({ j }: { j: Journey }) {
  const stage = useStage(), extras = useExtras();
  const quiet = useReduceMotion();
  const { top } = useSafeAreaInsets();
  const { active, paused, plan } = j.data;
  const { chat } = extras;
  const last = chat[chat.length - 1];
  const waiting = last?.from === 'you';
  const [stuck, setStuck] = useState(stage.topic === 'not-working');
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const scroll = useRef<ScrollView>(null);
  const body = useRef<View>(null), reply = useRef<View>(null), dock = useRef<View>(null);
  const opened = useRef(new Set(chat.map(message => message.id)));
  const live = useRef({ j, extras });
  live.current = { j, extras };

  useEffect(() => {
    const { topic } = stage;
    if (!topic) return;
    const { ask, reply } = helpFor(topic);
    extras.say({ from: 'you', text: ask }, { from: 'coach', ...reply });
    setStuck(topic === 'not-working');
    stage.clearTopic();
  }, [stage.topic]);

  // Anything still unanswered gets one reply, even after leaving and coming back.
  useEffect(() => {
    if (!waiting) return;
    const reply = setTimeout(() => {
      const now = live.current, thread = now.extras.chat;
      const from = thread.map(message => message.from).lastIndexOf('coach') + 1;
      now.extras.say({ from: 'coach', ...answer(thread.slice(from).map(message => message.text).join('. '), now.j, now.extras) });
    }, quiet ? coachMotion.calm : coachMotion.beat);
    return () => clearTimeout(reply);
  }, [waiting, last?.id, quiet]);

  /** The newest message stays in view. A reply too long for the screen starts at its first line, so advice to stop is never missed. */
  const follow = () => {
    if (!chat.length) return;
    const end = () => scroll.current?.scrollToEnd({ animated: !quiet });
    if (waiting || !reply.current || !body.current || !dock.current) { end(); return; }
    const node = reply.current, page = body.current;
    dock.current.measureInWindow((_x, floor) => node.measureLayout(page, (_left, y, _width, tall) => {
      if (tall > floor - top) scroll.current?.scrollTo({ y, animated: !quiet });
      else end();
    }));
  };

  const ask = (text: string) => { setStuck(false); setUndo(null); extras.say({ from: 'you', text }); };
  const buttons = useButtons(j, run => setUndo(() => run));
  const put = undo ? [{ label: 'Put the weights back', icon: 'replay' as const, run() {
    undo();
    setUndo(null);
    extras.say({ from: 'coach', text: 'Your weights are back where they were.' });
  } }] : [];
  const empty = !chat.length;
  const asked = chat.filter(message => message.from === 'you').pop()?.text;
  const ideas = openers(j, stuck).filter(idea => idea !== asked);

  return <KeyboardAvoidingView style={c.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page id="tempo-coach" tab={!active} scrollRef={scroll} footer={<View ref={dock} collapsable={false} style={c.dock}>
      <PluckedBand mark={last?.id} waiting={waiting} />
      <Ideas key={ideas[0]} ideas={ideas} ask={ask} deep={empty} />
      <Write send={ask} />
      {active ? <Action kind="lime" icon="back" label="Back to workout" onPress={() => j.go('workout')} style={c.return} /> : <View style={c.dockEnd} />}
    </View>}>
      <View ref={body} collapsable={false} style={c.body} onLayout={follow}>
        <View style={c.head}>
          <T kind="page" accessibilityRole="header" testID="heading">Coach</T>
          {!active && <CircleButton icon="sliders" label="Settings" onPress={() => j.go('settings')} />}
        </View>
        <T kind="small" style={s.muted}>A sample coach, on this device only</T>
        <Hello j={j} big={empty} plan={paused?.routine ?? plan} />
        <Art j={j} />
        {!empty && <View style={c.thread}>
          {chat.map(message => <Said key={message.id} message={message} fresh={!opened.current.has(message.id)} place={message === last ? reply : undefined}
            buttons={message === last && !waiting ? [...buttons(message), ...put] : []} />)}
          {waiting && <View style={c.coach} accessible accessibilityLiveRegion="polite" accessibilityLabel="Coach is writing">
            <Lean style={[c.back, c.coachBack]} />
            <View style={c.thinking}><Beats /></View>
          </View>}
        </View>}
      </View>
    </Page>
  </KeyboardAvoidingView>;
}
