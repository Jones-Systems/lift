// 1. The app is free and Coach is the membership. Everything about membership is settled in the conversation with Coach:
// trying, paying, a payment that failed, leaving. Coach's name opens the details, as a contact does in a messaging app.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, Credit, DayEnd, k, Page, Person, Placeholder, Say, T, Tap, useBig, useKept, useRoom, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { between, date, fullDate, hasMembership, longDate, MOVES, plus, price, SEE_SOMEONE, setsOf, soundsHurt, TODAY, trialDay, TRIAL_DAYS, type Life, type MoveId } from './model';
import { share, u } from './tokens';

type Msg = { id: number; me?: boolean; text: string; /** Pick the change yourself, in the conversation. */ pick?: boolean };
type Reply = { say: string; go: string };
type Plan = { squat: MoveId; short: boolean };

const RACK = 'The squat rack is taken', SHORT = 'I only have 20 minutes';
const OFFER: Reply[] = [{ say: 'Try Coach for two weeks', go: 'terms-trial' }, { say: 'I’ll change things myself', go: 'self' }];
const BY_HAND = 'Making changes for you is part of membership now. Doing it yourself is quick, though. Pick one and it goes in:';
const STAYS = 'Your plan, your history, every movement and all safety guidance stay with you.';

/** What Coach opens with when there is something to say. */
function opening(l: Life, opens: VersionProps['opens']): { text: string; replies: Reply[] } | null {
  if (opens === 'home' && l.stage !== 'problem') return null;
  switch (l.stage) {
    case 'trial': return l.day < plus(l.firstCharge!, -3) ? { text: `I’m here until ${date(l.firstCharge!)}. I’ll write to you on ${date(plus(l.firstCharge!, -3))}, before anything is charged.`, replies: [{ say: RACK, go: 'rack' }, { say: SHORT, go: 'short' }] }
      : { text: `Your two weeks end on ${longDate(l.firstCharge!)}. If you do nothing, Apple charges ${price(l)} from that day. If you’d rather stop, tell me now or any time before Monday evening.`, replies: [{ say: 'Keep going', go: 'keep-trial' }, { say: 'Stop before I pay', go: 'leave' }] };
    case 'member': return opens === 'leaving' ? { text: `All right. I’d stop on ${longDate(l.next!)}, the day you’ve paid to. ${STAYS} I can also leave you a page of notes, so you know what I would have done next.`, replies: [{ say: 'Stop, and leave me the notes', go: 'stop' }, { say: 'Stay after all', go: 'stay' }] }
      : { text: `Thank you. Your first payment went through today. The next one is on ${longDate(l.next!)}.`, replies: [{ say: RACK, go: 'rack' }, { say: 'What do I pay?', go: 'terms' }] };
    case 'problem': return { text: `Apple couldn’t take this month’s payment. It’s often an expired card. Nothing changes until ${longDate(l.until!)}, so there’s time.`, replies: [{ say: 'Fix the card', go: 'card' }, { say: 'Let it end', go: 'leave' }] };
    case 'ending': return { text: `I’m here until ${longDate(l.until!)}. There are no more payments.`, replies: [{ say: 'Show me the notes', go: 'notes' }, { say: 'Keep Coach after all', go: 'keep' }] };
    case 'left': return opens === 'back' || opens === 'notice' && l.notice === 'back' ? { text: 'Good to see you. You logged 26 workouts while I was away, and I’ve read them. Nothing starts or costs anything unless you ask.', replies: [{ say: 'What did you notice?', go: 'noticed' }, { say: 'Ask you to come back', go: 'join' }] }
      : { text: `As agreed, I’ve stopped. ${STAYS} My notes are here whenever you want them.`, replies: [{ say: 'Show me the notes', go: 'notes' }, { say: 'Thanks', go: 'thanks' }] };
    default: return null;
  }
}

function Notes() {
  const skin = useSkin();
  return (
    <Arrive style={[s.notes, { backgroundColor: skin.sheet, borderColor: skin.line }]}>
      <T k="head" header>Notes to train on with</T>
      <T>Back squat: when all three sets of 8 feel steady two weeks running, add 5 lb.</T>
      <T>Romanian deadlift: stay at 85 lb until your lower back never tires first.</T>
      <T>Rows and calves: they’re keeping up. Leave them as they are.</T>
      <T>Every sixth week, do one set less of everything.</T>
      <T k="note" tone="soft">Yours to keep, with or without membership. When to stop a movement is in every movement’s page.</T>
    </Arrive>
  );
}

function Coach({ life, send, opens, onBack, plan, setPlan }: VersionProps & { onBack: () => void; plan: Plan; setPlan: (p: Plan) => void }) {
  const skin = useSkin(), insets = useSafeAreaInsets(), room = useRoom(), scroll = useRef<ScrollView>(null), member = hasMembership(life);
  const [asked, setAsked] = useKept('coach-asked', 0), [notes, setNotes] = useKept('coach-notes', false);
  const [about, setAbout] = useState(opens === 'membership'), counter = useRef(1);
  const [talk, setTalk] = useState<Msg[]>(() => { if (opens === 'limit') return [{ id: -2, me: true, text: RACK }, { id: -1, text: BY_HAND, pick: true }]; const o = opening(life, opens); return o ? [{ id: 0, text: o.text }] : [{ id: 0, text: member ? 'What’s different today?' : 'What’s different today? The first change is on me. After that, Coach is membership, and changing things yourself stays free.' }]; });
  const [replies, setReplies] = useState<Reply[]>(() => opens === 'limit' ? OFFER : opening(life, opens)?.replies ?? [{ say: RACK, go: 'rack' }, { say: SHORT, go: 'short' }]);
  const [undo, setUndo] = useState<{ text: string; back: Plan } | null>(null);
  useScreen(about ? 'About Coach' : 'Coach');
  const say = (mine: string | null, text: string, next: Reply[], more: Partial<Msg> = {}) => { setTalk((m) => [...m, ...(mine ? [{ id: counter.current++, me: true, text: mine }] : []), { id: counter.current++, text, ...more }]); setReplies(next); };

  const change = (mine: string, next: Plan, did: string) => {
    if (!member && asked > 0) { setUndo(null); say(mine, BY_HAND, OFFER, { pick: true }); return; }
    setUndo({ text: did, back: plan }); setPlan(next); setAsked((n) => n + 1);
    say(mine, member ? 'Done. The rest of today stays as it was.' : 'Done, and today is ready to go. From the next change on, Coach is membership. You can always change things yourself, free.', member ? [{ say: 'Back to today', go: 'back' }, { say: SHORT, go: 'short' }] : OFFER);
  };
  const act = (go: string, mine: string) => {
    if (go === 'rack') change(mine, { ...plan, squat: 'reverse-lunge' }, 'Back squat is now reverse lunge, 3 sets of 8.');
    else if (go === 'short') change(mine, { ...plan, short: true }, 'Today is now three movements, two sets each.');
    else if (go === 'terms-trial') say(mine, `Two weeks free, until ${longDate(plus(life.day, TRIAL_DAYS))}. Then ${price(life)}, a placeholder price. I’ll write to you three days before, and you can stop with one tap here.`, [{ say: 'Start the two weeks', go: 'start' }, { say: 'Not now', go: 'self' }]);
    else if (go === 'terms') { setAbout(true); }
    else if (go === 'start') send({ do: 'ask', ask: life.since ? 'buy' : 'start' });
    else if (go === 'join') say(mine, `It would be ${price(life)}, from today. A placeholder price, and the same as before. Your plan stays exactly as you left it.`, [{ say: 'Come back', go: 'start' }, { say: 'Not now', go: 'self' }]);
    else if (go === 'self') say(mine, 'That works well. Tap any movement in today’s list to change it. I’m here if you’d like company.', [{ say: 'Back to today', go: 'back' }, { say: RACK, go: 'rack' }]);
    else if (go === 'keep-trial') say(mine, `Good. Nothing to do. You’ll see the payment here on ${date(life.firstCharge!)}.`, [{ say: 'Back to today', go: 'back' }, { say: SHORT, go: 'short' }]);
    else if (go === 'leave') say(mine, `All right. I’d stop on ${longDate(life.next ?? life.until!)}. ${STAYS} I can also leave you a page of notes, so you know what I would have done next.`, [{ say: 'Stop, and leave me the notes', go: 'stop' }, { say: 'Stay after all', go: 'stay' }]);
    else if (go === 'stop') { setNotes(true); send({ do: 'ask', ask: 'stop' }); }
    else if (go === 'stay') say(mine, 'Then nothing changes.', [{ say: 'Back to today', go: 'back' }, { say: RACK, go: 'rack' }]);
    else if (go === 'card') send({ do: 'ask', ask: 'card' });
    else if (go === 'keep') send({ do: 'ask', ask: 'keep' });
    else if (go === 'notes') { setNotes(true); say(mine, 'Here they are, at the top of our conversation.', [{ say: 'Back to today', go: 'back' }, { say: 'Thanks', go: 'thanks' }]); }
    else if (go === 'noticed') say(mine, 'You kept your squat at 95 lb and did every set. Your rows went from 55 to 60 lb. You skipped calf raises nine times, so I’d move them to the start.', [{ say: 'Ask you to come back', go: 'join' }, { say: 'I’ll do that myself', go: 'self' }]);
    else if (go === 'thanks') say(mine, 'Train well.', [{ say: 'Back to today', go: 'back' }, { say: 'What do I pay?', go: 'terms' }]);
    else if (go === 'back') onBack();
  };
  const hear = (text: string) => {
    if (soundsHurt(text)) say(text, SEE_SOMEONE, [{ say: 'Leave that movement out today', go: 'short' }, { say: 'Back to today', go: 'back' }]);
    else if (/rack|taken|busy|swap/i.test(text)) act('rack', text);
    else if (/minute|short|quick|time/i.test(text)) act('short', text);
    else if (/cancel|stop|leave|quit/i.test(text)) { if (member && life.stage !== 'ending') act('leave', text); else say(text, 'There’s nothing to stop. You aren’t paying anything.', [{ say: 'Back to today', go: 'back' }, { say: 'What’s free?', go: 'terms' }]); }
    else if (/pay|price|cost|free/i.test(text)) { say(text, member ? 'It’s all on this page. Tap my name to see it any time.' : `The app is free for good. I’m ${price(life)} after two free weeks, a placeholder price.`, member ? [{ say: 'Show the details', go: 'terms' }, { say: 'Back to today', go: 'back' }] : OFFER); }
    else say(text, 'I can change today’s plan or sort out your membership. Which is it?', [{ say: RACK, go: 'rack' }, { say: 'Membership', go: 'terms' }]);
  };
  // What Apple's page came back with is said by Coach, in the conversation.
  useEffect(() => {
    if (!life.said) return;
    if (life.stage === 'ending') say(null, `Stopped. There are no more payments. I’m here until ${longDate(life.until!)}, and my notes are above.`, [{ say: 'Undo, keep Coach', go: 'keep' }, { say: 'Back to today', go: 'back' }]);
    else say(null, life.said, life.stage === 'trial' && !undo ? [{ say: RACK, go: 'rack' }, { say: SHORT, go: 'short' }] : [{ say: 'Back to today', go: 'back' }, { say: SHORT, go: 'short' }]);
    send({ do: 'heard' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [life.said]);
  const under = !member ? (asked ? 'You use Form free' : 'The first change is free') : life.stage === 'trial' ? `Day ${trialDay(life)} of ${TRIAL_DAYS}, free` : life.stage === 'problem' ? `Here until ${date(life.until!)}, payment needed` : life.stage === 'ending' ? `Here until ${date(life.until!)}` : `Member, next payment ${date(life.next!)}`;
  return (
    <View testID="v1-coach" style={[k.fill, { backgroundColor: skin.paper, paddingTop: Math.min(insets.top, room.top) }]}>
      <View style={[s.head, { borderColor: skin.line }]}>
        <Tap id="v1-back" label="Back to today" onPress={onBack} style={s.headBack}><Icon name="chevron-left" size={u[24]} color={skin.ink} /></Tap>
        <Tap id="v1-about" label={`Coach. ${under}. ${about ? 'Hide' : 'Show'} details`} onPress={() => setAbout(!about)} style={s.headName}>
          <View style={k.fill}><T k="head">Coach</T><T k="note" tone={life.stage === 'problem' ? 'care' : 'soft'}>{under}</T></View>
          <Icon name={about ? 'chevron-up' : 'chevron-down'} size={u[24]} color={skin.soft} />
        </Tap>
      </View>
      {about ? <About life={life} send={send} act={(go, mine) => { setAbout(false); act(go, mine); }} /> : (
        <>
          <ScrollView ref={scroll} style={k.fill} contentContainerStyle={s.talk} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
            {notes ? <Notes /> : null}
            {talk.map((m) => (
              <Arrive key={m.id} style={m.me ? s.mine : s.coach}>
                <View style={m.me ? [s.bubble, { backgroundColor: skin.quiet }] : null}><T k={m.me ? 'body' : 'lead'}>{m.text}</T></View>
                {m.pick ? <Pick plan={plan} onPick={(id) => { setUndo({ text: `${MOVES[id].name} is in for today.`, back: plan }); setPlan({ ...plan, squat: id }); }} /> : null}
              </Arrive>
            ))}
            {undo ? <Changed key={undo.text} text={undo.text} id="v1-undo" onUndo={() => { setPlan(undo.back); setUndo(null); }} /> : null}
            <Arrive key={`r${talk.length}`} style={s.replies}>{replies.map((r) => <Tap key={r.say} id={`v1-reply-${r.go}`} onPress={() => act(r.go, r.say)} style={[s.reply, { backgroundColor: skin.tint }]}><T k="strong" tone="action">{r.say}</T></Tap>)}</Arrive>
          </ScrollView>
          <View style={[s.dock, { paddingBottom: Math.min(insets.bottom, room.bottom) }]}>
            <Say id="v1-say" hint="Write to Coach" onSend={hear} />
          </View>
        </>
      )}
    </View>
  );
}

/** Doing it yourself, right where you asked. */
function Pick({ plan, onPick }: { plan: Plan; onPick: (id: MoveId) => void }) {
  const skin = useSkin(), big = useBig(), choices: MoveId[] = ['reverse-lunge', 'push-up', 'back-squat'];
  return (
    <View style={[s.pick, big && k.wrap]}>
      {choices.map((id) => (
        <Tap key={id} id={`v1-pick-${id}`} role="radio" on={plan.squat === id} label={MOVES[id].name} onPress={() => onPick(id)} style={[s.pickOne, big && s.pickBig]}>
          <Person move={id} style={[s.pickArt, plan.squat === id && { borderWidth: u[3], borderColor: skin.action }]} /><T k="note" style={k.center}>{MOVES[id].name}</T>
        </Tap>
      ))}
    </View>
  );
}

/** Coach's details: plan, date, price, change, restore and Apple. */
function About({ life, send, act }: { life: Life; send: VersionProps['send']; act: (go: string, mine: string) => void }) {
  const member = hasMembership(life), skin = useSkin(), yearly = life.every === 'year';
  return (
    <ScrollView style={k.fill} contentContainerStyle={s.about}>
      <T k="title" header>{life.stage === 'trial' ? 'Trying Coach' : life.stage === 'ending' ? 'Coach is ending' : life.stage === 'problem' ? 'A payment is waiting' : member ? 'Coach is with you' : 'Coach isn’t on'}</T>
      <T k="lead">{life.stage === 'trial' ? `Free until ${longDate(life.firstCharge!)}. Then ${price(life)}, unless you stop first.`
        : life.stage === 'member' ? `${price(life)}. Next payment ${longDate(life.next!)}. Since ${date(life.since!)}.`
          : life.stage === 'problem' ? `${price(life)} didn’t go through. Coach stays until ${longDate(life.until!)}.`
            : life.stage === 'ending' ? `The last day is ${fullDate(life.until!)}. No more payments.` : `Coach reads your training and changes your plan with you. ${price(life)} after two free weeks.`}</T>
      {life.stage === 'problem' ? <Btn id="v1-card" label="Fix the card" onPress={() => send({ do: 'ask', ask: 'card' })} /> : null}
      {!member ? <Btn id="v1-try" label={life.since ? 'Ask Coach back' : 'Try two weeks free'} onPress={() => act(life.since ? 'join' : 'terms-trial', life.since ? 'Ask you to come back' : 'Try Coach for two weeks')} /> : null}
      <View style={[s.free, { backgroundColor: skin.quiet }]}><T k="strong">Free, with or without Coach</T><T>Your plan, logging, all your history, how to do every movement and when to stop.</T></View>
      <View>
        {member && life.stage !== 'ending' ? <Btn id="v1-every" kind="bare" icon="calendar-days" label={yearly ? `Pay monthly instead, ${price(life, 'month')}` : `Pay yearly instead, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : null}
        {life.stage === 'ending' ? <Btn id="v1-keep" kind="bare" icon="undo-2" label="Keep Coach after all" onPress={() => send({ do: 'ask', ask: 'keep' })} /> : null}
        <Btn id="v1-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} />
        {member && life.stage !== 'ending' ? <Btn id="v1-stop" kind="bare" icon="external-link" label="Stop Coach, with Apple" onPress={() => act('leave', 'I’d like to stop.')} /> : null}
      </View>
      {life.said ? <Changed text={life.said} /> : null}
      <Placeholder />
    </ScrollView>
  );
}

function Screen(props: VersionProps) {
  const { life, send, opens } = props, member = hasMembership(life), skin = useSkin(), room = useRoom();
  const [plan, setPlan] = useKept<Plan>(`coach-plan-${life.day}`, { squat: 'back-squat', short: false }), [kept, setKept] = useKept('coach-asked', opens === 'limit' ? 1 : 0);
  const [at, setAt] = useState<'today' | 'coach'>(opens === 'home' && life.stage !== 'problem' ? 'today' : 'coach'), [own, setOwn] = useState<MoveId | null>(null);
  useEffect(() => { if (opens === 'limit' && !kept) setKept(1); }, [opens, kept, setKept]);
  useScreen(at === 'today' ? 'Today' : 'Coach');
  if (at === 'coach') return <Coach {...props} plan={plan} setPlan={setPlan} onBack={() => setAt('today')} />;
  const moves = TODAY.map((id) => (id === 'back-squat' ? plan.squat : id)).slice(0, plan.short ? 3 : 4);
  return (
    <Page id="v1-today" gap={u[16]} foot={(
      <>
        <Tap id="v1-ask" label="Tell Coach what’s different today" onPress={() => setAt('coach')} style={[s.ask, { borderColor: skin.line, backgroundColor: skin.sheet }]}>
          <Icon name="message-circle" size={u[22]} color={skin.action} /><T style={k.fill} tone="soft">{life.stage === 'trial' ? `Coach is here until ${date(life.firstCharge!)}` : 'Tell Coach what’s different today'}</T>
        </Tap>
        <DayEnd send={send} />
      </>
    )}>
      <View><T tone="soft">{longDate(life.day)}</T><T k="title" header>Legs and back</T></View>
      <View style={room.small ? s.listSmall : s.list}>
        {moves.map((id, i) => {
          const m = MOVES[id], coached = member && id === 'back-squat';
          return (
            <View key={id}>
              <Tap id={`v1-move-${i}`} label={`${m.name}. Change it yourself`} onPress={() => setOwn(own === id ? null : id)} style={s.row}>
                <Person move={id} style={[s.thumb, room.small && s.thumbSmall]} />
                <View style={k.fill}><T k="strong">{m.name}</T><T k="note" tone="soft">{plan.short ? setsOf({ ...m, sets: 2 }) : setsOf(m)}</T>{coached ? <T k="note" tone="action">Coach: stay at 95, then add 5 lb</T> : null}</View>
              </Tap>
              {own === id ? <Arrive style={s.own}><T k="note" tone="soft">Change it yourself, free:</T><Pick plan={plan} onPick={(pick) => { setPlan({ ...plan, squat: pick }); setOwn(null); }} /></Arrive> : null}
            </View>
          );
        })}
      </View>
      {plan.short || plan.squat !== 'back-squat' ? <Changed text="Changed for today." id="v1-reset" undo="Put back" onUndo={() => setPlan({ squat: 'back-squat', short: false })} /> : null}
      <Credit />
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: u[1], paddingRight: u[14] }, headBack: { width: u[48], height: u[64], alignItems: 'center' }, headName: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: u[64], gap: u[8] },
  talk: { padding: u[22], gap: u[18] }, replies: { gap: u[8], alignItems: 'flex-start' }, mine: { alignItems: 'flex-end' }, coach: { gap: u[12], paddingRight: u[24] }, bubble: { borderRadius: u[20], paddingHorizontal: u[16], paddingVertical: u[10], maxWidth: share.most },
  dock: { paddingHorizontal: u[16], paddingTop: u[8], gap: u[10] }, reply: { borderRadius: u[22], paddingHorizontal: u[16], paddingVertical: u[8] },
  pick: { flexDirection: 'row', gap: u[4] }, pickOne: { flex: 1, gap: u[4], justifyContent: 'flex-start' }, pickArt: { height: u[96] }, pickBig: { minWidth: u[132] },
  notes: { borderWidth: u[1], borderRadius: u[20], padding: u[18], gap: u[8] }, about: { padding: u[22], gap: u[18] }, free: { borderRadius: u[20], padding: u[16], gap: u[4] },
  ask: { flexDirection: 'row', alignItems: 'center', gap: u[10], borderWidth: u[1], borderRadius: u[28], paddingHorizontal: u[18], minHeight: u[54] }, list: { gap: u[8] }, listSmall: { gap: u[2] }, row: { flexDirection: 'row', alignItems: 'center', gap: u[14], paddingVertical: u[4], justifyContent: 'flex-start' }, thumb: { width: u[96], height: u[88] }, thumbSmall: { width: u[80], height: u[64] }, own: { gap: u[8], paddingVertical: u[8] },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: 'Coach', body: `Your two weeks end on ${longDate(l.firstCharge!)}. Then ${price(l)}, unless you stop.` };
    case 'paid': return { title: 'Coach', body: 'Your first payment went through. I’m here whenever you need a change.' };
    case 'problem': return { title: 'Coach', body: `This month’s payment didn’t go through. Nothing changes until ${date(l.until!)}.` };
    case 'ended': return { title: 'Coach', body: 'I’ve stopped, as agreed. My notes and all your history are here.' };
    case 'back': return { title: 'Coach', body: `It has been ${Math.round(between(plus(l.day, -96), l.day) / 30)} months. Your training is all here.` };
    default: return null;
  }
};
export const version = { title: '1. Standard: Coach is the membership', skin: 'standard' as const, notice, Screen };
