// 8. Clinical. No illnesses to tick: six moments from an ordinary day, and what happens in them. The words for the doctor use
// the same moments, and half a year later each one is compared with last time. Pattern from how a good first visit starts.
import { useState } from 'react';
import { BACK, changed, LATER, limit, openFollowUp, partsName, planFor, reduce, SAMPLE, SAY, topic, unanswered, verdict, whoFor, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Pick, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage, stoppedLine, stoppedWho } from '../parts';

type At = 'home' | 'day' | 'now' | 'say' | 'seen' | 'record' | 'workout' | 'signs' | 'stop';
const notYet: State = { ...reduce(SAMPLE.wait, { type: 'seen', said: 'not-yet' }), undo: null };
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'day', s: SAMPLE.empty }, clear: { at: 'home', s: SAMPLE.clear }, first: { at: 'say', s: SAMPLE.wait }, wait: { at: 'home', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'day', s: SAMPLE.knee }, workout: { at: 'workout', s: SAMPLE.knee }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'home', s: notYet }, private: { at: 'record', s: SAMPLE.wait },
};

type Moment = { id: string; name: string; hint: string; fine: string; of: readonly { id: TopicId; say: string }[] };
const DAY: readonly Moment[] = [
  { id: 'stairs', name: 'Climbing stairs', hint: 'Or resting, or any time lately.', fine: 'Nothing much', of: [{ id: 'chest', say: 'My chest hurts or feels tight' }] },
  { id: 'up', name: 'Getting up quickly', hint: 'Or any time lately.', fine: 'Nothing much', of: [{ id: 'faint', say: 'I get dizzy, or I’ve fainted' }] },
  { id: 'carry', name: 'Carrying the shopping', hint: 'Knees, hips, shoulders, back, an old break.', fine: 'Nothing much', of: [{ id: 'joint', say: 'A joint or my back complains' }] },
  { id: 'checkup', name: 'At a check-up', hint: 'What they’d ask you about.', fine: 'Nothing in particular', of: [{ id: 'heart', say: 'My heart or blood pressure' }, { id: 'condition', say: 'A condition or a medicine' }] },
  { id: 'year', name: 'This past year', hint: 'Something you’re still getting over.', fine: 'Neither of these', of: [{ id: 'operation', say: 'An operation' }, { id: 'pregnancy', say: 'A pregnancy or a birth' }] },
  { id: 'alone', name: 'Exercising on your own', hint: 'What a doctor, nurse or therapist has said.', fine: 'Nobody told me not to', of: [{ id: 'supervised', say: 'I was told to have someone there' }] },
];
/** How each moment sounds when it is said to a doctor. */
const TELL: Record<TopicId, string> = {
  chest: 'On the stairs, or at other times, my chest hurts or feels tight', faint: 'I get dizzy, or I’ve fainted', joint: 'Something hurts when I carry the shopping', heart: 'At check-ups they ask about my heart or blood pressure',
  condition: 'At check-ups they ask about a condition or a medicine', operation: 'I’m still getting over an operation', pregnancy: 'I’m pregnant or gave birth this past year', supervised: 'I was told to have someone there when I exercise',
};
const yes = (s: State, id: TopicId) => s.answers[id] === 'yes' || s.answers[id] === 'unsure';
/** What someone said about a moment, or null while it is still open. */
const lineFor = (m: Moment, s: State): string | null => {
  const some = m.of.filter((x) => yes(s, x.id)); if (some.length) return some.every((x) => s.answers[x.id] === 'unsure') ? 'Not sure' : m.id === 'carry' && s.parts.length ? `My ${partsName(s)} ${s.parts.length > 1 ? 'complain' : 'complains'}` : some.map((x) => x.say).join('. ');
  return m.of.every((x) => s.answers[x.id] === 'no') ? m.fine : null;
};

export default function V8({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), roomy = useRoomy(), [open, setOpen] = useState<string | null>(start === 'ask' ? 'stairs' : null);
  const v = verdict(s), wait = v === 'wait', held = wait || v === 'area', left = unanswered(s), follow = openFollowUp(s), again = !!s.sent, out = planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase());

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage title="What isn’t normal for you?" onBack={() => back?.()} backLabel="It’s normal for me, go back" onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('home')} />;
  if (at === 'workout') return <SetScreen stat onEnd={() => reset('home')} signal={<Btn kind="quiet" label="This isn’t normal for me" icon="octagon-alert" onPress={() => go('signs')} testID="asq-wrong" />} />;
  if (at === 'say') return (
    <Screen name="say" top={<Bar onBack={back ?? (() => reset('home'))} />} foot={<Btn label="Tell Form what they said" onPress={() => go('seen')} testID="asq-seen-open" />}>
      <Box g={8}><T k="title" header>{`Tell ${whoFor(s)} about your day.`}</T><T c="soft">Read it out, or show it.</T></Box>
      <Box r={22} bg="panel" p={18}><SayThis s={s} title={null} about={(Object.keys(TELL) as TopicId[]).filter((id) => yes(s, id)).map((id) => (s.answers[id] === 'unsure' ? `I’m not sure about ${topic(id).about}` : TELL[id]))} /></Box>
      <T c="soft">{SAY.notForm}</T>
    </Screen>
  );
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('home'))} />}><Box g={8}><T k="title" header>What did they say?</T><T c="soft">Their answer goes on your plan. Yours stay with you.</T></Box><SeenForm bg="panel" onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('home'); }} /></Screen>;
  if (at === 'record') return (
    <Screen name="record" top={<Bar onBack={back ?? (() => reset('home'))} />}>
      <Box g={8}><T k="title" header>What Form knows about your day</T>{s.sent ? <T c="soft">{`From ${s.sent.slice(4)}. Tap one if it’s different now.`}</T> : null}</Box>
      <UndoLine s={s} act={act} />
      {s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box g={4}>{DAY.map((m) => { const line = lineFor(m, s); return <Tap key={m.id} onPress={() => { setOpen(m.id); go('day'); }} testID={`asq-known-${m.id}`} py={6}><T k="strong">{m.name}</T><T c="soft">{line ?? 'Not answered'}</T></Tap>; })}</Box>}
      <Private s={s} act={act} onGone={() => { setOpen(null); reset('home'); }} />
    </Screen>
  );

  if (at === 'day') {
    const fine = (m: Moment) => { for (const x of m.of) act({ type: 'answer', id: x.id, value: 'no' }); if (!m.of.some((x) => s.waiting.includes(x.id))) setOpen(again ? null : DAY.find((o) => o.id !== m.id && lineFor(o, s) === null)?.id ?? null); };
    const say = (m: Moment, id: TopicId) => { act({ type: 'answer', id, value: yes(s, id) ? 'no' : 'yes' }); for (const x of m.of) if (x.id !== id && s.answers[x.id] === undefined) act({ type: 'answer', id: x.id, value: 'no' }); };
    const unsure = (m: Moment) => { for (const x of m.of) if (s.answers[x.id] !== 'yes') act({ type: 'answer', id: x.id, value: 'unsure' }); };
    const save = () => { act({ type: 'send', on: again ? LATER : undefined }); setOpen(null); reset('home'); };
    return (
      <Screen name="day" px={20} g={short ? 10 : 16} top={<Bar onBack={back ?? (() => reset('home'))} right={<NowLink onPress={() => go('now')} />} />} foot={
        follow ? <Btn label="One more tap above" off onPress={() => undefined} /> : again ? <Btn label={changed(s) ? 'Save what’s different' : `Same as ${s.sent!.split(' ')[2]}`} onPress={() => { if (changed(s)) save(); else reset('home'); }} testID="asq-send" />
          : left.length ? <Btn label={left.length === 8 ? 'All of that is fine' : 'The rest is fine'} onPress={() => { act({ type: 'none' }); setOpen(null); }} testID="asq-none" /> : <Btn label="That’s my day" onPress={save} testID="asq-send" />}>
        <Box g={4} px={4}><T k="title" header>{again ? 'How is an ordinary day now?' : 'An ordinary day'}</T>{short ? null : <T c="soft">{again ? `What you said on ${s.sent!.slice(4)} is still here. Tap what’s different.` : 'What happens in each of these? Not sure counts too.'}</T>}</Box>
        <UndoLine s={s} act={act} />
        <Box g={6}>{DAY.map((m) => { const on = open === m.id, line = lineFor(m, s), some = m.of.some((x) => yes(s, x.id)); return (
          <Box key={m.id} r={22} bg={on ? 'panel' : some ? 'accentSoft' : 'clear'} px={on || some ? 16 : 4}>
            <Tap onPress={() => setOpen(on ? null : m.id)} open={on} testID={`asq-moment-${m.id}`} min={short && !line ? 44 : 52} py={6}>
              <Box row={!roomy} al={roomy ? 'flex-start' : 'center'} g={roomy ? 2 : 12}><Box f={!roomy}><T k="strong">{m.name}</T>{on ? <T k="small" c="soft">{m.hint}</T> : line ? <T k="small" c={some ? 'ink' : 'soft'}>{line}</T> : null}</Box>{on ? <I n="chevron-up" c="soft" size={20} /> : line ? <I n="check" c="accent" size={20} /> : <I n="chevron-down" c="soft" size={20} />}</Box>
            </Tap>
            {on ? <Enter><Box g={12} pb={16}>
              <Box row={!roomy} wrap g={8}>
                <Pick label={m.fine} bg="tint" on={line === m.fine} onPress={() => fine(m)} testID={`asq-fine-${m.id}`} />
                {m.of.map((x) => <Pick key={x.id} role="checkbox" label={x.say} bg="tint" on={s.answers[x.id] === 'yes'} onPress={() => say(m, x.id)} testID={`asq-say-${x.id}`} />)}
                <Pick label="Not sure" bg="tint" on={m.of.some((x) => s.answers[x.id] === 'unsure')} onPress={() => unsure(m)} testID={`asq-unsure-${m.id}`} />
              </Box>
              {m.of.filter((x) => yes(s, x.id)).map((x) => <Enter key={x.id}>{s.kept.includes(x.id) ? <T k="small" c="care">{SAY.kept(x.id)}</T> : s.waiting.includes(x.id) ? <T k="small" c="soft">{`${topic(x.id).who.replace(/^./, (c) => c.toUpperCase())} can change this one, not a tap.`}</T> : <Follow id={x.id} s={s} act={act} onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />}</Enter>)}
            </Box></Enter> : null}
          </Box>); })}</Box>
      </Screen>
    );
  }

  const notNow = wait && s.seen && s.seen.said !== 'go' && s.seen.said !== 'limits', part = s.parts.length ? partsName(s) : 'joint';
  const title = !again && !wait ? 'How is an ordinary day?' : s.reports.length ? stoppedWho(s) : notNow ? (s.seen!.said === 'not-yet' ? 'Not yet. Your plan keeps.' : 'Ask once more.') : wait ? 'One conversation first.' : 'Thursday, your first workout.';
  const lead = !again && !wait ? 'Six moments, from the stairs to a check-up. Then your first plan is yours.' : s.reports.length ? `${stoppedLine(s)} Workouts open when you’ve been seen.` : s.unnamed ? SAY.forgotClosed : notNow ? (s.seen!.said === 'not-yet' ? `They told you on ${BACK.slice(4)}. Your days are kept too, and nothing runs out.` : 'You didn’t get a clear answer. Take the same words, and ask for a yes, a no, or limits.') : wait ? `Your plan is made. Workouts open when ${whoFor(s)} has said yes.` : v === 'area' ? `Without ${out.join(' or ')} until someone has looked at your ${part}.` : 'Thirty-five minutes, starting light.';
  return (
    <Screen name="home" tab="today" onTab={() => reset('home')} g={24} top={<Bar title="form" right={<Me onPress={() => go('record')} flag={held} />} />}>
      <Box g={12} pt={short ? 4 : 16}><T k="display" header>{title}</T><T k="lead" c="soft">{lead}</T></Box>
      <UndoLine s={s} act={act} />
      {!again && !wait ? <Btn label="Start with the stairs" onPress={() => { setOpen('stairs'); go('day'); }} testID="asq-open" />
        : wait ? <Box g={4}>{s.unnamed || s.reports.length ? null : <Btn label={notNow && s.seen!.said === 'not-yet' ? 'They’ve said yes now' : 'What to say'} onPress={() => go(notNow && s.seen!.said === 'not-yet' ? 'seen' : 'say')} testID="asq-what" />}{s.unnamed || s.reports.length ? <Btn label="I’ve been seen" onPress={() => go('seen')} testID="asq-seen-open" /> : <Btn kind="plain" label={notNow && s.seen!.said === 'not-yet' ? 'Read what to say' : 'I’ve talked to them'} onPress={() => go(notNow && s.seen!.said === 'not-yet' ? 'say' : 'seen')} testID="asq-seen-open" />}</Box>
          : <Box g={4}><Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" />{v === 'area' ? <Btn kind="plain" label={`Someone looked at my ${part}`} onPress={() => go('seen')} testID="asq-seen-open" /> : null}</Box>}
      {wait ? <Meanwhile /> : (
        <Box g={16}>
          {again && (s.parts.length || s.seen?.limits.length) ? (
            <Box r={22} bg="panel" p={18} g={12}>
              <T k="smallStrong" c="soft">From your day</T>
              {s.parts.length ? <Box g={2}><T k="strong">{`Your ${part}, when you carry the shopping`}</T><T c="soft">{`${out.join(' and ').replace(/^./, (c) => c.toUpperCase())} left out.`}</T></Box> : null}
              {s.seen?.limits.map((id) => <Box key={id} g={2}><T k="strong">{limit(id).name}</T><T c="soft">{`${limit(id).effect} You were told on ${s.seen!.on.slice(4)}.`}</T></Box>)}
            </Box>
          ) : null}
          <Box g={10}><T k="head">Full-body strength</T>{planFor(s).filter((m) => !m.left).slice(0, short ? 3 : 7).map((m) => <Box key={m.name} row ju="space-between" g={8}><T>{m.name}</T><T k="small" c="soft">{m.more ? `${m.dose} + 1 set` : m.dose}</T></Box>)}</Box>
          {again ? <Box self="flex-start"><Btn kind="plain" small label="My days have changed" onPress={() => { setOpen(null); go('day'); }} testID="asq-changed" /></Box> : null}
        </Box>
      )}
    </Screen>
  );
}
