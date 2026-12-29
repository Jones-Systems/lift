// 1. Standard. One page: tick what is true, and the button always says what will happen before you press it.
// Pattern from checkouts: the total is in view while you still choose.
import { useState } from 'react';
import { canTrain, changed, FIRST_WORKOUT, LATER, MOVES, openFollowUp, planFor, preview, SAMPLE, SAY, told, TOPICS, topic, verdict, whoFor, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, I, Me, NowLink, NowPage, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage, stoppedLine, stoppedWho } from '../parts';

type At = 'home' | 'page' | 'offline' | 'now' | 'result' | 'seen' | 'mine' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'page', s: SAMPLE.empty }, clear: { at: 'result', s: SAMPLE.clear }, first: { at: 'result', s: SAMPLE.wait }, wait: { at: 'home', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'mine', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'offline', s: SAMPLE.pressure }, private: { at: 'mine', s: SAMPLE.wait },
};
const outNames = (s: State) => planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase()).join(' and ');

/** What happens if the page is sent as it stands. */
function outcome(s: State): { line: string; button: string; off?: boolean } {
  const open = openFollowUp(s), v = preview(s), some = told(s).length > 0;
  if (!some) return { line: `Nothing ticked: workouts open ${FIRST_WORKOUT}.`, button: 'None of these apply' };
  if (open) return { line: `One more tap under “${topic(open).name}”.`, button: 'Continue', off: true };
  if (v === 'wait') return { line: `Workouts wait until you’ve talked to ${whoFor(s)}. The rest of Form is open.`, button: 'Send my answers' };
  if (v === 'area') return { line: `Movements that load it wait. Everything else opens ${FIRST_WORKOUT}.`, button: 'Send my answers' };
  return { line: outNames(s) ? `Workouts open ${FIRST_WORKOUT}, without ${outNames(s)}.` : `Workouts open ${FIRST_WORKOUT}.`, button: 'Send my answers' };
}

export default function V1({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { short } = usePhone(), [kept, setKept] = useState<TopicId | null>(null);
  const tab = { tab: 'today' as const, onTab: () => reset('home') };

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('home')} />;
  if (at === 'signs') return <SignsPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('home')} signal={<Btn kind="quiet" small label="Something feels wrong" onPress={() => go('signs')} testID="asq-wrong" />} />;

  if (at === 'page' || at === 'offline' || at === 'mine') {
    const sent = !!s.sent, o = outcome(s), fresh = sent && changed(s);
    const send = () => { act({ type: 'none' }); act({ type: 'send', on: sent ? LATER : undefined }); go('result'); };
    return (
      <Screen name="page" g={8} top={<Bar onBack={back ?? (() => reset('home'))} right={sent ? null : <NowLink onPress={() => go('now')} />} />} foot={at === 'offline' ? (
        <Enter><Box g={8}><Box live g={2}><T k="strong" c="care">You’re offline.</T><T k="small" c="soft">Your answers are kept on this phone, and nothing is sent until you try again.</T></Box><Btn label="Try again" onPress={send} testID="asq-retry" /></Box></Enter>
      ) : sent ? (fresh ? <Box g={8}><T k="small" c="soft">{o.line}</T><Btn label="Save the change" onPress={send} off={o.off} testID="asq-send" /></Box> : undefined) : <Box g={8}><Box live><T k="small" c="soft">{o.line}</T></Box><Btn label={o.button} off={o.off} onPress={send} testID="asq-send" /></Box>}>
        <Box g={4} mb={4}>
          <T k="title" header>{sent ? 'Your health answers' : short ? 'Anything to plan around?' : 'Anything we should plan around?'}</T>
          <T c="soft">{sent ? `From ${s.sent!.slice(4)}. Tick anything that has changed.` : 'Tick what’s true for you. Not sure counts too.'}</T>
        </Box>
        <Box g={2}>{TOPICS.map((x) => {
          const a = s.answers[x.id], on = a === 'yes' || a === 'unsure';
          return (
            <Box key={x.id} r={24} bg={on ? 'accentSoft' : 'clear'} px={on ? 16 : 0}>
              <Tap role="checkbox" on={on} label={x.name} onPress={() => { setKept(on && s.waiting.includes(x.id) ? x.id : null); act({ type: 'answer', id: x.id, value: on ? (sent ? 'no' : null) : 'yes' }); }} testID={`asq-tick-${x.id}`} row al="center" ju="flex-start" g={14} min={48}>
                <Box w={26} h={26} r={999} edge={on ? 'accent' : 'soft'} thick bg={on ? 'accent' : 'clear'} al="center" ju="center">{on ? <I n="check" c="onAccent" size={16} /> : null}</Box>
                <T k="strong" style={{ flex: 1 }}>{x.name}</T>
              </Tap>
              {on ? <Enter><Box g={12} pb={16} pl={40}>
                {kept === x.id ? <Box live><T k="small" c="care">{SAY.kept(x.id)}</T></Box> : null}
                {s.waiting.includes(x.id) ? <T k="small" c="soft">{`Waiting for ${x.who}.`}</T> : s.settled.includes(x.id) && s.seen ? <T k="small" c="soft">{`On ${s.seen.on.slice(4)} you were told to go ahead${s.seen.limits.length ? ', with limits' : ''}.`}</T> : <>
                  <Box row wrap al="center" g={8}><T k="small" c="soft" style={{ flexGrow: 1, flexShrink: 1, flexBasis: '50%' }}>{x.hint}</T><Tap role="checkbox" on={a === 'unsure'} onPress={() => act({ type: 'answer', id: x.id, value: a === 'unsure' ? 'yes' : 'unsure' })} px={14} r={22} bg={a === 'unsure' ? 'accent' : 'panel'} testID={`asq-unsure-${x.id}`}><T k="smallStrong" c={a === 'unsure' ? 'onAccent' : 'ink'}>Not sure</T></Tap></Box>
                  <Follow id={x.id} s={s} act={act} bg="panel" onNow={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />
                </>}
              </Box></Enter> : null}
            </Box>
          );
        })}</Box>
        <Box pt={16}><Private s={s} act={act} compact={!sent} onGone={() => reset('home')} /></Box>
      </Screen>
    );
  }

  if (at === 'result') {
    const v = verdict(s), wait = v === 'wait' || v === 'area';
    return (
      <Screen name="result" bg="wash" foot={<><Btn label={wait ? 'Got it' : 'Go to Today'} onPress={() => reset('home')} testID="asq-done" />{wait ? <Btn kind="plain" label="I’ve already talked to them" onPress={() => go('seen')} testID="asq-already" /> : null}</>}>
        <Box pt={20} g={12}>
          <T k="display" header>{v === 'wait' ? `Talk to ${whoFor(s)} first.` : v === 'area' ? 'Most of it can start.' : `See you ${FIRST_WORKOUT}.`}</T>
          <T k="lead">{v === 'wait' ? 'Your plan is made and it keeps. Workouts open when they’ve said yes and you’ve told Form.' : v === 'area' ? `Without ${outNames(s)}, until someone has looked at it.` : v === 'around' ? `Your plan leaves out ${outNames(s)}.` : 'Nothing you ticked changes the plan. Form can’t check your health, so ask someone if you have doubts.'}</T>
        </Box>
        {wait ? <Box p={20} r={24} bg="panel"><SayThis s={s} /></Box> : null}
      </Screen>
    );
  }
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('home'))} />}><Box g={8}><T k="title" header>What did they say?</T><T c="soft">Form takes your word for it, and keeps to their limits.</T></Box><SeenForm onSave={(said, limits) => { act({ type: 'seen', said, limits }); reset('home'); }} /></Screen>;

  // Today, whatever the answers are.
  const v = verdict(s), open = canTrain(s), asked = v !== 'ask', waiting = v === 'wait' || v === 'area';
  return (
    <Screen name="home" {...tab} top={<Bar title="form" right={<Me onPress={() => go(s.sent ? 'mine' : 'page')} flag={waiting} />} />}>
      <Box g={8} pt={short ? 4 : 20}>
        <T k="display" header>{!asked ? 'Almost ready.' : v === 'wait' ? (s.reports.length ? stoppedWho(s) : 'Your plan keeps.') : v === 'area' ? 'Ready, with one gap.' : `${FIRST_WORKOUT} it is.`}</T>
        <T k="lead" c="soft">{!asked ? 'One page about your health, then your first plan is yours.' : v === 'wait' ? (s.reports.length ? stoppedLine(s) : s.unnamed ? 'You asked Form to forget why. Someone should still see you first.' : `Workouts open after you’ve talked to ${whoFor(s)} about ${topic(s.waiting[0]).about}.`) : outNames(s) ? `Left out for now: ${outNames(s)}.` : 'Your first workout is ready when you are.'}</T>
      </Box>
      <UndoLine s={s} act={act} />
      {!asked ? <Btn label="Answer the page" onPress={() => go('page')} testID="asq-open" /> : v === 'wait' ? <Box g={4}><Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'I’ve talked to them'} onPress={() => go('seen')} testID="asq-seen-open" />{s.unnamed ? null : <Btn kind="plain" label="What to say" onPress={() => go('result')} testID="asq-what" />}</Box> : <Box g={4}><Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" />{v === 'area' ? <Btn kind="plain" label="I’ve had it looked at" onPress={() => go('seen')} testID="asq-seen-open" /> : null}</Box>}
      {v === 'wait' ? <Meanwhile /> : (
        <Box g={10}>
          <Box row wrap al="baseline" ju="space-between" g={8}><T k="head">Full-body strength</T><T k="small" c="soft">35 min · Thursday</T></Box>
          <T c="soft">{planFor(s).filter((m) => !m.left).map((m) => m.name).slice(0, 5).join(', ')}{MOVES.length > 5 ? ' and more.' : '.'}</T>
          {open && !asked ? null : asked ? <Btn kind="plain" label="Something about my health changed" onPress={() => go('mine')} testID="asq-changed" /> : <T k="small" c="soft">You can look through it now. It opens after the page.</T>}
        </Box>
      )}
    </Screen>
  );
}
