// 8. Clinical. Answers and plan on one screen: change an answer and watch what it changes, before you accept it.
// Pattern from reviewing a change before it goes in: before, after, and the reason beside every line.
import { useState } from 'react';
import { BACK, changed, LATER, limit, NOW, openFollowUp, planFor, preview, SAMPLE, SAY, told, topic, TOPICS, unanswered, verdict, whoFor, WORKOUTS_IN_PLAN, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Picks, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, useRoomy, YES_NO, type Starts, type VersionProps } from '../kit';
import { Follow, SayThis, SeenForm, SignsPage, stoppedLine } from '../parts';

type At = 'plan' | 'now' | 'seen' | 'changes' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'plan', s: SAMPLE.empty }, ask: { at: 'plan', s: SAMPLE.empty }, clear: { at: 'plan', s: SAMPLE.clear }, first: { at: 'plan', s: SAMPLE.wait }, wait: { at: 'plan', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'changes', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'plan', s: { ...SAMPLE.wait, kept: ['heart'] } }, private: { at: 'changes', s: SAMPLE.wait },
};
const SHORT: Record<TopicId, string> = { chest: 'Chest pain', faint: 'Dizzy, fainting', heart: 'Heart, pressure', condition: 'Condition, medicine', operation: 'Operation', pregnancy: 'Pregnancy, birth', joint: 'Joint, bone, back', supervised: 'Not to train alone' };

export default function V8({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), roomy = useRoomy(), [edit, setEdit] = useState<TopicId | null>(start === 'problem' ? 'heart' : null), [why, setWhy] = useState<string | null>(null), [say, setSay] = useState(start === 'first');
  const live = s.sent && !changed(s) ? verdict(s) : told(s).length || !unanswered(s).length ? preview(s) : 'ask', wait = live === 'wait', lines = planFor(s), out = lines.filter((m) => m.left).length, follow = openFollowUp(s), left = unanswered(s);
  // Something new that has not been accepted yet.
  const dirty = !s.sent || changed(s);

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage title="Stopped at 4:12. What is it?" lead="Your sets so far are saved." onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => { setEdit(null); reset('plan'); }} />;
  if (at === 'workout') return <SetScreen stat onEnd={() => reset('plan')} signal={<Box row g={8}><Box f ju="center"><T k="small" c="soft">{s.seen?.limits.length ? `${s.seen.limits.map((x) => limit(x).name).join('. ')}. You were told on ${s.seen.on.slice(4).replace('January', 'Jan')}.` : 'Stop any time. Your sets are saved.'}</T></Box><Btn small kind="quiet" label="Stop" icon="octagon-alert" onPress={() => go('signs')} testID="asq-wrong" /></Box>} />;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('plan'))} />}><Box g={6}><T k="title" header>What did they say?</T><T c="soft">Each limit becomes a line in your plan, with its source.</T></Box><SeenForm save="Apply to the plan" bg="panel" onSave={(said, limits) => { act({ type: 'seen', said, limits }); setSay(false); reset('plan'); }} /></Screen>;
  if (at === 'changes') return (
    <Screen name="changes" g={24} top={<Bar onBack={back ?? (() => reset('plan'))} />}>
      <Box g={6}><T k="title" header>What changed, and why</T><T c="soft">Every change to your plan that came from your health.</T></Box>
      <UndoLine s={s} act={act} />
      {s.unnamed ? <T>{SAY.forgotClosed}</T> : <Box g={20}>
        {[...(s.seen ? [{ on: s.seen.on, from: 'What you were told', line: out ? `${out} of 7 movements left out` : 'All 7 movements open' }] : []), { on: s.sent ?? NOW, from: told(s).length ? told(s).map((id) => topic(id).name).join(', ') : 'Nothing applied', line: told(s).length ? `${WORKOUTS_IN_PLAN} workouts put on hold` : 'No change' }].map((x) => <Box key={x.on} row g={16}><Box w={64}><T k="smallStrong" c="soft">{x.on.slice(4).replace('January', 'Jan')}</T></Box><Box f g={2}><T k="strong">{x.line}</T><T c="soft">{x.from}</T></Box></Box>)}
      </Box>}
      <Box r={22} bg="panel" p={18} g={12}><T k="strong">{`Still right on ${LATER.slice(4)}?`}</T><T c="soft">If something is new, change the answer and look at the plan before you accept it.</T><Btn small label="Change an answer" onPress={() => { setEdit('condition'); reset('plan'); }} testID="asq-changed" /></Box>
      <Private s={s} act={act} line="Only you can see where a change came from. In a shared plan it reads “left out”." onGone={() => { setEdit(null); reset('plan'); }} />
    </Screen>
  );

  const set = (id: TopicId) => { setWhy(null); setEdit(edit === id ? null : id); };
  const stats = [[wait || live === 'ask' ? '0' : String(7 - out), 'movements open'], [wait ? String(WORKOUTS_IN_PLAN) : '0', 'workouts on hold'], [String(8 - left.length), 'of 8 answered']] as const;
  return (
    <Screen name="plan" tab="plan" onTab={() => reset('plan')} px={20} g={short ? 12 : 16} top={<Bar title="Plan" right={<Box row g={8} al="center">{s.sent ? null : <NowLink onPress={() => go('now')} />}<Me onPress={() => go('changes')} flag={!!s.sent && wait} /></Box>} />} foot={
      !s.sent && left.length === 8 ? <Btn label="None of the eight apply" onPress={() => act({ type: 'none' })} testID="asq-none" />
        : dirty ? <Btn label={follow ? `One more tap: ${SHORT[follow].toLowerCase()}` : left.length ? `No to the other ${left.length}` : s.sent ? 'Accept the change' : wait ? 'Accept, and put it on hold' : 'Use this plan'} onPress={() => { if (follow) { setEdit(follow); return; } if (left.length) { act({ type: 'none' }); return; } act({ type: 'send', on: s.sent ? LATER : undefined }); setEdit(null); }} testID="asq-send" />
          : wait || live === 'area' ? <Btn label="Enter what they said" onPress={() => go('seen')} testID="asq-seen-open" /> : <Btn label="Start workout 1" onPress={() => go('workout')} testID="asq-start" />}>
      <Box row g={8} live>{stats.map(([n, name], i) => <Box key={name} f g={0}><T k="num" c={i === 1 && wait ? 'care' : 'ink'}>{n}</T><T k="small" c="soft" most={1.3}>{name}</T></Box>)}</Box>
      <UndoLine s={s} act={act} />
      {/* The inputs. */}
      <Box row wrap g={6} testID="asq-grid">{TOPICS.map((x) => { const a = s.answers[x.id], yes = a === 'yes' || a === 'unsure', on = edit === x.id; return (
        <Tap key={x.id} onPress={() => set(x.id)} label={`${x.name}: ${a === 'no' ? 'no' : a === 'yes' ? 'yes' : a === 'unsure' ? 'not sure' : 'not answered'}`} open={on} testID={`asq-cell-${x.id}`} px={14} min={44} r={22} bg={yes ? (s.waiting.includes(x.id) || (!s.sent && x.waits === 'always') ? 'careSoft' : 'accentSoft') : 'panel'} edge={on ? 'accent' : 'clear'} thick style={{ width: roomy ? '100%' : '48.9%' }}>
          <Box row al="center" g={6} ju="space-between"><T k="small" c={a ? 'ink' : 'soft'} style={{ flexShrink: 1 }}>{SHORT[x.id]}</T>{a === 'no' ? <T k="small" c="soft">No</T> : a === 'yes' ? <T k="smallStrong">Yes</T> : a === 'unsure' ? <T k="smallStrong">?</T> : null}</Box>
        </Tap>); })}</Box>
      {edit ? <Enter key={edit}><Box r={22} bg="panel" p={16} g={12} testID="asq-editor">
        <T k="strong">{topic(edit).ask}</T>
        <Picks name={topic(edit).name} of={YES_NO} at={s.answers[edit]} even onPick={(a) => { act({ type: 'answer', id: edit, value: a }); if (a === 'no' && !s.sent) { const n = TOPICS.find((x) => x.id !== edit && !s.answers[x.id]); setEdit(n?.id ?? null); } }} testID="asq-set" />
        {s.kept.includes(edit) ? <T k="small" c="care">{SAY.kept(edit)}</T> : s.waiting.includes(edit) ? <T k="small" c="soft">{`On hold since ${s.sent?.slice(4)}. ${topic(edit).who.replace(/^./, (c) => c.toUpperCase())} can change that, not this switch.`}</T> : s.answers[edit] && s.answers[edit] !== 'no' ? <Follow id={edit} s={s} act={act} onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} /> : null}
      </Box></Enter> : null}
      {/* The output. */}
      {wait ? <Enter><Box r={22} bg="careSoft" p={16} g={6}><T k="strong">{s.reports.length ? stoppedLine(s) : `${WORKOUTS_IN_PLAN} workouts on hold`}</T><T k="small">{s.unnamed ? SAY.forgotClosed : s.reports.length ? 'They open when someone has seen you and you’ve entered what they said.' : `They open with one thing: what ${s.sent ? whoFor(s) : 'someone who can examine you'} says.`}</T>{s.sent && !s.unnamed && !s.reports.length ? <Box self="flex-start"><Btn kind="plain" small label={say ? 'Fold the words' : 'What to say'} onPress={() => setSay(!say)} testID="asq-what" /></Box> : null}{say && s.sent ? <Enter><SayThis s={s} title={null} /></Enter> : null}</Box></Enter> : null}
      <Box>{lines.map((m) => (
        <Tap key={m.name} onPress={() => setWhy(why === m.name ? null : m.name)} open={why === m.name} testID={`asq-move-${m.name}`} px={10} r={16} min={44} bg={m.left || m.more ? 'accentSoft' : 'clear'} mb={2}>
          <Box row al="center" ju="space-between" g={8}><T k="strong" c={m.left || wait ? 'soft' : 'ink'} strike={m.left} style={{ flexShrink: 1 }}>{m.name}</T><T k="small" c={m.left || m.more ? 'accent' : 'soft'}>{m.left ? m.because : m.more ? `${m.dose} + 1 set` : m.dose}</T></Box>
          {why === m.name ? <Box pb={10}><T k="small" c="soft">{m.left ? `Left out because of ${m.because?.toLowerCase()}${s.seen?.limits.length ? `, which you were told on ${BACK.slice(4)}` : ''}.` : m.more ? `${m.because}, so your workout stays about as long.` : `No answer changes this one. ${m.cue}`}</T></Box> : null}
        </Tap>))}</Box>
    </Screen>
  );
}
