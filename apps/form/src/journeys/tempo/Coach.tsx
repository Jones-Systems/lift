import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import type { Journey } from '../model';
import type { Routine } from '../port';
import { coachMotion, coachStyle as c } from './coach.tokens';
import { asksToStop, helpLine } from './CoachSafety';
import { Beats, Fling, Offer, Release } from './CoachMotion';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Toss } from './PlanMotion';
import { answer, dayFor, greeting, helpFor, lighter, lighterDone, mentioned, nextDay, openers, openWorkout, today } from './replies';
import { useStage } from './stage';
import { JustChanged } from './WeekStrip';
import { targetsFor, useExtras, type CoachAction, type Message } from './store';
import { color, s, type } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

/** `call` rings for help and outranks everything; `main` is the one to lead with. */
type Button = { label: string; icon: SymbolName; run(): void; rank?: 'call' | 'main' };
/** Turns a reply's suggestions into buttons, leaving out anything that cannot be done right now. */
type Taken = { label: string; said: string; undo(): void };
function useButtons(j: Journey, made: (taken: Taken) => void) {
  const stage = useStage(), extras = useExtras();
  const { active, paused, plan, sample, prefs } = j.data;
  const schedule = j.data.schedule;
  // Undo runs later, against the calendar as it is by then.
  const live = useRef(schedule?.undo);
  live.current = schedule?.undo;
  const stopped = (message: Message): Button[] => {
    const line = helpLine(message.text);
    if (!line) return [];
    return [{ label: `Call ${line}`, icon: 'phone', rank: 'call', run: () => void Linking.openURL('tel:' + line).catch(() => undefined) }];
  };
  return (message: Message): Button[] => [...stopped(message), ...(message.actions ?? []).flatMap((action: CoachAction): Button[] => {
    // When Coach has asked someone to stop, stopping is the main button.
    const rank = asksToStop(message.text) ? 'main' as const : undefined;
    if (action === 'resume') return active ? [
      ...active.sets.length ? [{ label: 'Finish here', icon: 'check' as const, rank, run: () => j.go('finish') }] : [],
      { label: 'Leave it for later', icon: 'clock', rank: active.sets.length ? undefined : rank, run: j.leave }]
      : paused && !asksToStop(message.text) ? [{ label: 'Resume workout', icon: 'play', run: j.begin }] : [];
    if (action === 'guide') {
      const guide = mentioned(message.text, j);
      return guide ? [{ label: 'Show me ' + guide.name.toLowerCase(), icon: 'play', run: () => j.go('guide', { guide }) }] : [];
    }
    if (action === 'progress') return active ? [] : [{ label: 'See my progress', icon: 'progress', run: () => j.select('progress') }];
    if (openWorkout(j) || !sample || !plan) return [];
    const said = extras.chat.slice(0, extras.chat.findIndex(item => item.id === message.id)).reverse().find(item => item.from === 'you')?.text ?? '';
    const day = action === 'move-day' ? dayFor(said, j) ?? nextDay(j) : dayFor(said, j), soon = (date: string) => date === today(j);
    switch (action) {
      case 'swap': return [{ label: 'Edit today’s workout', icon: 'swap', run: stage.edit }];
      case 'shorter': return plan.minutes > 5 ? [{ label: 'Shorten to 5 min', icon: 'short', run: () => j.go('shorten') }] : [];
      case 'move-day': return day ? [{ label: soon(day.date) ? 'Move my workout' : `Move ${dayText(day.date, { weekday: 'long' })}’s workout`, icon: 'plan', run: () => j.go('reschedule', { date: day.date }) }] : [];
      case 'rest-day': return day ? [{ label: soon(day.date) ? 'Take a rest day' : `Make ${dayText(day.date, { weekday: 'long' })} a rest day`, icon: 'check', run() {
        if (!schedule || schedule.busy) return;
        schedule.change({ kind: 'skip', fromDate: day.date });
        const name = soon(day.date) ? 'Today' : dayText(day.date, { weekday: 'long' });
        extras.say({ from: 'coach', text: `Done. ${name} is a rest day now, and your other days stay as they are.` });
        made({ label: 'Take that back', said: `${name} is back on your calendar.`, undo: () => live.current?.() });
      } }] : [];
      case 'lighter': {
        const changes = lighter(j, extras);
        return changes.length ? [{ label: 'Use lighter weights', icon: 'down', run() {
          const before = changes.map(({ move }) => ({ move, targets: targetsFor(move, extras) }));
          changes.forEach(({ move, targets }) => extras.setTargets(move, targets));
          extras.say({ from: 'coach', ...lighterDone(changes, prefs.unit) });
          made({ label: 'Put the weights back', said: 'Your weights are back where they were.', undo: () => before.forEach(({ move, targets }) => extras.setTargets(move, targets)) });
        } }] : [];
      }
    }
  })];
}

function Said({ message, fresh, buttons, place }: { message: Message; fresh: boolean; buttons: Button[]; place?: React.Ref<View> }) {
  if (message.from === 'you') return <Fling fresh={fresh} style={c.you}>
    <View style={[c.back, c.youBack]} />
    <View style={c.words} accessible accessibilityLabel={'You said, ' + message.text}><T style={s.white}>{message.text}</T></View>
  </Fling>;
  return <View ref={place} collapsable={false}>
    <Release fresh={fresh} style={c.coach} back={[c.back, c.coachBack]}>
      <View style={c.words} accessible accessibilityLabel={'Coach said, ' + message.text} accessibilityLiveRegion={fresh ? 'polite' : 'none'}><T>{message.text}</T></View>
    </Release>
    {buttons.length > 0 && <View style={c.actions}>
      {buttons.map((button, i) => button.rank === 'call'
        ? <Squeeze key={button.label} accessibilityRole="button" accessibilityLabel={button.label} onPress={button.run} style={c.call}>
          <Icon name={button.icon} tint={color.surface} /><T kind="action" style={s.white}>{button.label}</T>
        </Squeeze>
        : <Offer key={button.label} index={i + 1}><Action kind={button.rank ? 'primary' : 'chip'} icon={button.icon} label={button.label} onPress={button.run} /></Offer>)}
    </View>}
  </View>;
}

function Ideas({ ideas, ask }: { ideas: string[]; ask(text: string): void }) {
  return <ScrollView horizontal style={s.fit} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="ideas"
    contentContainerStyle={c.ideas} accessibilityLabel="Ideas to ask">
    {ideas.map((idea, i) => <Toss key={idea} index={i}>
      <Squeeze accessibilityRole="button" accessibilityLabel={idea} onPress={() => ask(idea)} style={c.idea}><T kind="label">{idea}</T></Squeeze>
    </Toss>)}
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

/** The two questions most likely right now, large; the rest are one tap away. */
function Openers({ ideas, ask }: { ideas: string[]; ask(text: string): void }) {
  const [all, show] = useState(false);
  return <View style={c.openers} testID="openers">
    {ideas.slice(0, 2).map((idea, i) => <Arrive key={idea} index={i}>
      <Squeeze accessibilityRole="button" accessibilityLabel={idea} onPress={() => ask(idea)} style={c.lead}>
        <T kind="sub" style={s.fill}>{idea}</T><Icon name="next" size={20} tint={color.action} />
      </Squeeze>
    </Arrive>)}
    {all ? <View style={c.more}>
      {ideas.slice(2).map((idea, i) => <Toss key={idea} index={i}>
        <Squeeze accessibilityRole="button" accessibilityLabel={idea} onPress={() => ask(idea)} style={c.idea}><T kind="label">{idea}</T></Squeeze>
      </Toss>)}
    </View> : <Action kind="link" icon="down" label="More questions" onPress={() => show(true)} style={s.start} />}
  </View>;
}

function Hello({ j, big, plan }: { j: Journey; big: boolean; plan: Routine | null }) {
  const stage = useStage();
  const { title, line } = greeting(j);
  const open = openWorkout(j);
  return <View style={[c.hello, !big && c.helloSmall]}>
    <T kind={big ? 'title' : 'sub'} accessibilityRole="header">{title}</T>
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
  const [undo, setUndo] = useState<Taken | null>(null);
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
  const buttons = useButtons(j, setUndo);
  const put = undo ? [{ label: undo.label, icon: 'replay' as const, run() {
    undo.undo();
    setUndo(null);
    extras.say({ from: 'coach', text: undo.said });
  } }] : [];
  const empty = !chat.length;
  const asked = chat.filter(message => message.from === 'you').pop()?.text;
  // Once Coach has asked someone to stop, this page no longer offers a way into a workout.
  const stop = chat.some(message => message.from === 'coach' && asksToStop(message.text));
  const urgent = last?.from === 'coach' && !!helpLine(last.text);
  const ideas = stop && active ? ['Can I stop early?', 'Can I finish another day?'].filter(idea => idea !== asked) : stop ? ['Can I take a rest day?', 'What did I do last time?', 'What’s next this week?'].filter(idea => idea !== asked) : openers(j, stuck).filter(idea => idea !== asked);

  return <KeyboardAvoidingView style={c.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page id="tempo-coach" tab={!active} scrollRef={scroll} footer={<View ref={dock} collapsable={false} style={c.dock}>
      {!empty && !urgent && <Ideas key={ideas[0]} ideas={ideas} ask={ask} />}
      <Write send={ask} />
      {active ? <Action kind={stop ? 'link' : 'primary'} icon="back" label="Back to workout" onPress={() => j.go('workout')} style={c.return} /> : <View style={c.dockEnd} />}
    </View>}>
      <View ref={body} collapsable={false} style={c.body} onLayout={follow}>
        <View style={c.head}>
          <T kind="page" accessibilityRole="header" testID="heading">Coach</T>
          {!active && <CircleButton icon="gear" label="Settings" onPress={() => j.go('settings')} />}
        </View>
        <JustChanged j={j} />
        <Hello j={j} big={empty} plan={stop ? null : paused?.routine ?? plan} />
        {empty && <Openers ideas={ideas} ask={ask} />}
        {empty && <T kind="small" style={[s.muted, c.note]}>A sample coach. What you write stays on this device.</T>}
        {!empty && <View style={c.thread}>
          <T kind="small" style={s.muted}>A sample coach, on this device only</T>
          {chat.map(message => <Said key={message.id} message={message} fresh={!opened.current.has(message.id)} place={message === last ? reply : undefined}
            buttons={message === last && !waiting ? [...buttons(message), ...put] : []} />)}
          {waiting && <View style={c.coach} accessible accessibilityLiveRegion="polite" accessibilityLabel="Coach is writing">
            <View style={[c.back, c.coachBack]} />
            <View style={c.thinking}><Beats /></View>
          </View>}
        </View>}
      </View>
    </Page>
  </KeyboardAvoidingView>;
}
