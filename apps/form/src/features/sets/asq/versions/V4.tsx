// 4. Standard. A note for the doctor writes itself while you answer, with blanks for what they say. Filling the blanks opens the plan.
// Pattern from travel and pre-visit papers: one sheet you take along, complete there and bring back.
import { useState } from 'react';
import { LIMITS, noteFor, openFollowUp, planFor, SAMPLE, SAY, topic, TOPICS, verdict, whoFor, type LimitId, type Said, type State } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Pick, Picks, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, YES_NO, type Starts, type VersionProps } from '../kit';
import { Follow, LimitPicks, Meanwhile, SignsPage } from '../parts';

type At = 'home' | 'write' | 'now' | 'note' | 'show' | 'empty' | 'mine' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'write', s: SAMPLE.empty }, clear: { at: 'empty', s: SAMPLE.clear }, first: { at: 'note', s: SAMPLE.wait }, wait: { at: 'home', s: SAMPLE.wait }, back: { at: 'note', s: SAMPLE.wait },
  later: { at: 'mine', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'note', s: SAMPLE.wait }, private: { at: 'mine', s: SAMPLE.wait },
};
const SAID_SHORT: Record<Said, string> = { go: 'Go ahead', limits: 'Go ahead, with limits', 'not-yet': 'Not yet', unclear: 'No clear answer' };

export default function V4({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), roomy = useRoomy();
  const [i, setI] = useState(start === 'ask' ? 2 : 0), [said, setSaid] = useState<Said | null>(start === 'problem' ? 'unclear' : null), [limits, setLimits] = useState<readonly LimitId[]>([]), [copy, setCopy] = useState(false), [own, setOwn] = useState<string[]>([]);
  const n = noteFor(s), wait = verdict(s) === 'wait' || verdict(s) === 'area', who = s.reports.length || s.unnamed ? 'your doctor' : whoFor(s), lines = [...n.about, ...own], left = planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase());

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage lead="Whatever you tap goes on a note, with the time and the set." onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => { setSaid(null); setOwn([`At 10:42, in the second set of chair squats, 8 reps at 15 lb`]); reset('home'); }} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('home')} signal={<Tap onPress={() => go('signs')} testID="asq-wrong" row al="center" ju="center" g={8} min={48} r={24} bg="careSoft"><I n="square-pen" c="care" size={20} /><T k="strong" c="care">Stop, and write down why</T></Tap>} />;

  if (at === 'write') {
    const x = TOPICS[Math.min(i, TOPICS.length - 1)], a = s.answers[x.id], follow = (a === 'yes' || a === 'unsure') && openFollowUp(s) === x.id, more = a === 'yes' && (x.waits !== 'always' || x.id === 'chest' || x.id === 'faint');
    const next = () => { if (i + 1 < TOPICS.length) setI(i + 1); else { act({ type: 'none' }); act({ type: 'send' }); go(lines.length ? 'note' : 'empty'); } };
    return (
      <Screen name="write" px={0} g={0} top={<Bar onBack={i ? () => setI(i - 1) : back ?? (() => reset('home'))} title={`${i + 1} of ${TOPICS.length}`} right={i ? null : <NowLink onPress={() => go('now')} />} />} foot={a && more ? <Btn label={i + 1 < TOPICS.length ? 'Next' : 'Finish the note'} off={follow} onPress={next} testID="asq-next" /> : <Box g={8}>{YES_NO.map((o) => <Btn key={o.id} kind={o.id === 'no' ? 'main' : 'quiet'} label={o.name} testID={`asq-${o.id}`} onPress={() => { act({ type: 'answer', id: x.id, value: o.id }); if (o.id === 'no' || (o.id === 'unsure' && x.waits !== 'area') || (o.id === 'yes' && x.id === 'supervised')) next(); }} />)}</Box>}>
        {/* The note stands at the top the whole time, and only a yes adds to it. */}
        <Box px={20} testID="asq-note-live"><Box bg="wash" r={24} p={20} g={8} min={roomy ? 0 : short ? 120 : 200}>
          <T k="smallStrong" c="soft">{lines.length ? `For ${who}` : 'Your note'}</T>
          {lines.length ? lines.map((l) => <Enter key={l}><T k={short ? 'body' : 'lead'}>{l}.</T></Enter>) : <T c="soft">{roomy ? 'Empty so far.' : 'Still empty. Only a yes or a not sure writes something here. If it stays empty, you don’t need it.'}</T>}
        </Box></Box>
        <Enter key={x.id} style={{ flex: 1 }}><Box f px={24} g={12} ju="center"><T k="title" header>{x.ask}</T>{a && more ? <Follow id={x.id} s={s} act={act} onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} /> : <T k="lead" c="soft">{x.hint}</T>}</Box></Enter>
      </Screen>
    );
  }
  if (at === 'empty') return <Screen name="empty" foot={<Btn label="Go to Today" onPress={() => reset('home')} testID="asq-done" />}><Box f ju="center" g={12}><T k="display" header>Nothing to write down.</T><T k="lead" c="soft">So there’s no note, and your first workout is open for Thursday. Form can’t check your health. If you have doubts, ask someone who can.</T></Box></Screen>;

  // The phone, handed over: only the note, large, nothing private besides.
  if (at === 'show') return <Screen name="show" bg="panel" foot={<Btn kind="quiet" label="Take the phone back" onPress={() => back?.()} testID="asq-show-close" />}><Box pt={12} g={20}><T k="title">{n.hello}</T>{lines.map((l) => <T key={l} k="title">{l}.</T>)}<Box g={12}>{n.questions.map((q) => <T key={q} k="title" c="accent">{q}</T>)}</Box></Box></Screen>;

  if (at === 'note') {
    const save = () => { if (!said) return; act({ type: 'seen', said, limits }); if (said === 'go' || said === 'limits') reset('home'); };
    return (
      <Screen name="note" top={<Bar onBack={back ?? (() => reset('home'))} right={<Btn kind="plain" small icon="eye" label="Show it" onPress={() => go('show')} testID="asq-show" />} />} foot={said ? <Btn label={said === 'go' || said === 'limits' ? 'Done, open my workouts' : 'Keep this on the note'} off={said === 'limits' && !limits.length} onPress={save} testID="asq-seen-save" /> : <Btn label="Show it to them" onPress={() => go('show')} testID="asq-show-main" />}>
        <Box g={4}><T k="title" header>{`Take this to ${who}.`}</T><T c="soft">Workouts open when the blanks are filled in.</T></Box>
        <Box bg="wash" r={24} p={20} g={16}>
          <Box g={6}><T>{n.hello}</T>{lines.map((l) => <T key={l} k="strong">{l}.</T>)}</Box>
          <Box g={8}>{n.questions.map((q) => <T key={q}>{q}</T>)}</Box>
          <Box g={8} pt={4}>
            <T k="smallStrong" c="soft">What they said</T>
            <Picks name="What they said" bg="panel" of={(Object.keys(SAID_SHORT) as Said[]).map((id) => ({ id, name: SAID_SHORT[id] }))} at={said} onPick={(x) => { setSaid(x); if (x !== 'limits') setLimits([]); }} testID="asq-said" />
          </Box>
          {said === 'limits' ? <Enter><Box g={8}><T k="smallStrong" c="soft">What to leave out or keep light</T><LimitPicks at={limits} onChange={setLimits} bg="panel" />{limits.length ? <T k="small" c="soft">{limits.map((id) => LIMITS.find((l) => l.id === id)!.effect).join(' ')}</T> : null}</Box></Enter> : null}
          {said === 'not-yet' ? <Enter><T>Then the plan waits, and nothing is lost. Keep the note. You can fill this in again any time.</T></Enter> : null}
          {said === 'unclear' ? <Enter><Box g={8}><T>That happens. It stays closed for now. Ask just this, in person or by phone:</T><T k="head">“Is it all right for me to start light strength training?”</T><T c="soft">A nurse or pharmacist can often help you get an answer.</T></Box></Enter> : null}
        </Box>
        <UndoLine s={s} act={act} />
        <Box row wrap g={8}><Btn kind="quiet" small icon="copy" label={copy ? 'Words copied' : 'Copy the words'} onPress={() => setCopy(true)} /></Box>
        {copy ? <Box live><T k="small" c="soft">Paste them into a message yourself. Form never sends this to anyone.</T></Box> : null}
      </Screen>
    );
  }

  if (at === 'mine') return (
    <Screen name="mine" top={<Bar onBack={back ?? (() => reset('home'))} />}>
      <Box g={6}><T k="title" header>Your notes</T><T c="soft">One for each time something needed asking.</T></Box>
      <UndoLine s={s} act={act} />
      {s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box bg="wash" r={24} p={20} g={8}><Box row wrap ju="space-between" g={8}><T k="strong">{s.sent?.slice(4) ?? 'January 12'}</T><T k="small" c="soft">{s.seen ? SAID_SHORT[s.seen.said] : 'Blanks still open'}</T></Box>{lines.map((l) => <T key={l}>{l}.</T>)}{s.seen?.limits.map((l) => <T key={l} k="strong">{LIMITS.find((o) => o.id === l)!.name}.</T>)}{wait ? <Btn kind="plain" small label="Open the note" onPress={() => go('note')} /> : null}</Box>}
      <Box g={12}><T k="head">Has something changed?</T><T c="soft">Tap it and a new note starts. The old one stays.</T><Box row wrap g={8}>{TOPICS.map((x) => <Pick key={x.id} role="button" label={x.name} onPress={() => { act({ type: 'answer', id: x.id, value: null }); setI(TOPICS.indexOf(x)); act({ type: 'answer', id: x.id, value: 'yes' }); go('write'); }} testID={`asq-new-note-${x.id}`} />)}</Box></Box>
      <Private s={s} act={act} line="Only you can see your notes. Form never sends one. You show it, or copy it, yourself." onGone={() => reset('home')} />
    </Screen>
  );

  const asked = verdict(s) !== 'ask';
  return (
    <Screen name="home" tab="today" onTab={() => reset('home')} top={<Bar title="form" right={<Me onPress={() => go('mine')} flag={wait} />} />}>
      <Box g={8} pt={short ? 0 : 12}><T k="display" header>{!asked ? 'First, a short note.' : wait ? 'Your note goes first.' : 'Ready for Thursday.'}</T><T k="lead" c="soft">{!asked ? 'Eight questions about your health. If something needs asking, Form writes down what to ask.' : wait ? `Then the plan. It’s made, and it waits for you.` : left.length ? `Left out, as they told you: ${left.join(' and ')}.` : 'Nothing to leave out.'}</T></Box>
      <UndoLine s={s} act={act} />
      {wait ? (
        <Enter><Tap onPress={() => go('note')} testID="asq-note-open" bg="wash" r={24} p={20} label="Open your note"><Box g={8}>
          <Box row ju="space-between" al="center"><T k="smallStrong" c="soft">{`For ${who}`}</T><I n="chevron-right" c="soft" size={20} /></Box>
          {lines.map((l) => <T key={l} k="lead">{l}.</T>)}{lines.length ? null : <T k="lead">You deleted what it said. Someone should still see you first.</T>}
          <Box row wrap g={8} pt={8}>{['What they said', 'What to leave out'].map((x) => <Box key={x} g={4} f minW={120}><Box h={28} /><Box h={2} bg="soft" /><T k="small" c="soft">{x}</T></Box>)}</Box>
        </Box></Tap></Enter>
      ) : <Btn label={asked ? 'Start the workout' : 'Begin'} onPress={() => go(asked ? 'workout' : 'write')} testID="asq-begin" />}
      {wait ? <Btn label="Fill in what they said" onPress={() => go('note')} testID="asq-seen-open" /> : null}
      {asked ? (wait ? <Meanwhile /> : <Btn kind="plain" label="My health changed" onPress={() => go('mine')} testID="asq-changed" />) : <Box g={6}><T k="head">Then: full-body strength</T><T c="soft">{planFor(s).slice(0, 5).map((m) => m.name).join(', ')} and more. 35 minutes, three days a week.</T></Box>}
      {wait && lines.length ? <T k="small" c="soft">{topicNote(s)}</T> : null}
    </Screen>
  );
}
const topicNote = (s: State): string => (s.waiting[0] ? `It waits because of ${topic(s.waiting[0]).about}. Only you can see that.` : 'Only you can see this note.');
