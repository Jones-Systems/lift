// 5. Refined. One page of plain sentences about you. You fill in the words that are true, read it back, and sign it.
// Later changes are added below it with a date; nothing is ever rubbed out. Pattern from a signed statement and its amendments.
import { useState, type ReactNode } from 'react';
import { changed, LATER, limit, openFollowUp, planFor, SAMPLE, SAY, told, topic, TOPICS, unanswered, verdict, whoFor, type Answer, type State, type TopicId } from '../state';
import { Bar, Box, Btn, Enter, Me, NowPage, Private, Screen, SetScreen, StopPage, T, Tap, UndoLine, useFlow, usePhone, type Starts, type VersionProps } from '../kit';
import { Follow, Meanwhile, SayThis, SeenForm, SignsPage, stoppedLine } from '../parts';

type At = 'home' | 'page' | 'now' | 'signed' | 'seen' | 'workout' | 'signs' | 'stop';
const START: Starts<At> = {
  find: { at: 'home', s: SAMPLE.empty }, ask: { at: 'page', s: SAMPLE.empty }, clear: { at: 'signed', s: SAMPLE.clear }, first: { at: 'signed', s: SAMPLE.wait }, wait: { at: 'home', s: SAMPLE.wait }, back: { at: 'seen', s: SAMPLE.wait },
  later: { at: 'signed', s: SAMPLE.open }, workout: { at: 'workout', s: SAMPLE.open }, stop: { at: 'stop', s: SAMPLE.stopped }, problem: { at: 'signed', s: { ...SAMPLE.wait, kept: ['heart'] } }, private: { at: 'signed', s: SAMPLE.wait },
};
/** Each sentence with its missing words, and the three ways to complete it. */
const LINES: Record<TopicId, { before: string; after: string; say: Record<Answer, string> }> = {
  chest: { before: 'I ', after: ' chest pain or tightness.', say: { no: 'don’t get', yes: 'do get', unsure: 'may have had' } },
  faint: { before: 'I ', after: ' dizzy spells or faints.', say: { no: 'don’t have', yes: 'do have', unsure: 'may have had' } },
  heart: { before: 'My heart and blood pressure ', after: '.', say: { no: 'are fine, as far as I know', yes: 'need looking after', unsure: 'are something I’m not sure about' } },
  condition: { before: 'I ', after: ' a long-term condition or a regular medicine.', say: { no: 'don’t have', yes: 'have', unsure: 'may have' } },
  operation: { before: 'I’m ', after: ' an operation.', say: { no: 'not getting over', yes: 'still getting over', unsure: 'perhaps still getting over' } },
  pregnancy: { before: 'I ', after: '.', say: { no: 'am not pregnant and haven’t just given birth', yes: 'am pregnant, or gave birth recently', unsure: 'am not sure whether I’m pregnant' } },
  joint: { before: 'My joints, bones and back ', after: '.', say: { no: 'are fine for this', yes: 'need some care', unsure: 'may need some care' } },
  supervised: { before: '', after: ' to exercise only with someone there.', say: { no: 'Nobody has told me', yes: 'I have been told', unsure: 'I’m not sure if I was told' } },
};

export default function V5({ start }: VersionProps) {
  const { at, s, act, go, back, reset } = useFlow<At>(START, start), { look, scale } = usePhone(), [now, setNow] = useState<TopicId | null>(start === 'ask' ? 'chest' : null), [amend, setAmend] = useState(start === 'later'), [folded, setFolded] = useState(start !== 'later' && start !== 'private');
  const v = verdict(s), wait = v === 'wait' || v === 'area', left = unanswered(s), at0 = now ?? left[0] ?? null, f = look.type.head, by = Math.min(scale, 1.7);
  const out = planFor(s).filter((m) => m.left).map((m) => m.name.toLowerCase());

  if (at === 'now') return <NowPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w }); go('stop'); }} />;
  if (at === 'signs') return <SignsPage onBack={() => back?.()} onPick={(w) => { act({ type: 'report', warning: w, at: '10:42' }); go('stop'); }} />;
  if (at === 'stop') return <StopPage s={s} onClose={() => reset('home')} />;
  if (at === 'workout') return <SetScreen onEnd={() => reset('home')} signal={<Btn kind="plain" label="I need to stop. Something’s wrong." onPress={() => go('signs')} testID="asq-wrong" />} />;
  if (at === 'seen') return <Screen name="seen" top={<Bar onBack={back ?? (() => reset('home'))} />}><Box g={8}><T k="title" header>What were you told?</T><T c="soft">It’s added to your page in your own name, with today’s date.</T></Box><SeenForm save="Add it to my page" onSave={(said, limits) => { act({ type: 'seen', said, limits }); setFolded(true); reset('signed'); }} /></Screen>;

  /** The page as running text. The missing words are the only things to tap. */
  const page = (tap: boolean): ReactNode => (
    <T k="head" style={{ lineHeight: f.line * by * 1.32 }}>{TOPICS.map((x) => {
      const a = s.answers[x.id], l = LINES[x.id], on = tap && at0 === x.id;
      return <T key={x.id} k="head" c={a || on ? 'ink' : 'soft'} style={{ lineHeight: f.line * by * 1.32 }}>{l.before}<T k="head" testID={`asq-word-${x.id}`} c={on || a ? 'accent' : 'soft'} under style={[{ lineHeight: f.line * by * 1.32 }, on ? { backgroundColor: look.color.accentSoft } : null]} onPress={tap ? () => setNow(x.id) : undefined}>{a ? l.say[a] : '\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0'}</T>{l.after} </T>;
    })}</T>
  );

  if (at === 'page' || amend) {
    const id = at0, l = id ? LINES[id] : null, a = id ? s.answers[id] : undefined, follow = openFollowUp(s), changing = !!s.sent, fill = (value: Answer) => { act({ type: 'answer', id: id!, value }); if (value === 'no' || topic(id!).waits === 'always' || (value === 'unsure' && id !== 'joint')) setNow(TOPICS.find((x) => x.id !== id && !s.answers[x.id])?.id ?? null); else setNow(id); };
    const asking = id && (a === 'yes' || a === 'unsure') && now === id && !s.waiting.includes(id), done = !left.length && !follow;
    return (
      <Screen name="page" top={<Bar onBack={amend ? () => setAmend(false) : back ?? (() => reset('home'))} right={changing ? null : <Tap onPress={() => go('now')} px={12} testID="asq-now"><T k="smallStrong" c="stop">Unwell now?</T></Tap>} />} footBg="panel" foot={
        <Box g={10}>
          {done && !now ? <Btn label={changing ? (changed(s) ? 'Sign the change' : 'Leave it as it is') : 'This is true today'} onPress={() => { if (changing && !changed(s)) { setAmend(false); return; } act({ type: 'send', on: changing ? LATER : undefined }); setAmend(false); setFolded(true); reset('signed'); }} testID="asq-sign" />
            : asking && !(topic(id).waits === 'always') ? <Enter key={`${id}-more`}><Box g={12}><Follow id={id} s={s} act={act} /><Btn label="Go on" off={follow === id} onPress={() => setNow(null)} testID="asq-go-on" /></Box></Enter>
              : l ? <Enter key={id}><Box g={8}>{(['no', 'yes', 'unsure'] as const).map((o) => <Tap key={o} role="radio" on={a === o} onPress={() => fill(o)} testID={`asq-say-${o}`} px={20} min={48} r={24} bg={a === o ? 'accent' : 'tint'}><T k="strong" c={a === o ? 'onAccent' : 'ink'}>{l.say[o].charAt(0).toUpperCase() + l.say[o].slice(1)}</T></Tap>)}
                {left.length === TOPICS.length ? <Btn kind="plain" label="Fill it all in as “fine, as far as I know”" onPress={() => { act({ type: 'none' }); setNow(null); }} testID="asq-all-fine" /> : null}</Box></Enter> : null}
        </Box>}>
        <Box g={8}><T k="title" header>{changing ? 'What has changed?' : 'About my health'}</T><T c="soft">{changing ? 'Tap the words that aren’t true any more.' : left.length === TOPICS.length ? 'Fill in the missing words, one at a time.' : left.length ? `${left.length} left. Tap any words to change them.` : 'Read it once more. Tap any words to change them.'}</T></Box>
        <UndoLine s={s} act={act} />
        {page(true)}
        {s.kept.length ? <Box live><T c="care">{SAY.kept(s.kept[0])}</T></Box> : null}
      </Screen>
    );
  }

  if (at === 'signed') {
    const first = s.waiting[0], waitLine = s.reports.length ? `${stoppedLine(s)} I’ll be seen before I train again.` : s.unnamed ? 'Someone should see me before I start.' : v === 'area' ? `I’ll have my ${s.parts.join(' and ') || 'joint'} looked at. Until then I leave out ${out.join(' and ')}.` : first ? `Before I start, I’ll talk to ${whoFor(s).replace('your', 'my')} about ${topic(first).about.replace('your', 'my')}.` : '';
    return (
      <Screen name="signed" top={<Bar onBack={back ?? (() => reset('home'))} />} foot={wait ? <Btn label={s.reports.length || s.unnamed ? 'I’ve been seen' : 'I’ve talked to them'} onPress={() => go('seen')} testID="asq-seen-open" /> : <Btn label="Go to Today" onPress={() => reset('home')} testID="asq-done" />}>
        <T k="title" header>{waitLine || (s.seen ? 'I was told to go ahead.' : 'Nothing here changes my plan.')}</T>
        <UndoLine s={s} act={act} />
        {s.unnamed ? <T k="lead">{SAY.forgotClosed}</T> : (
          <Box g={4}>
            <Tap onPress={() => setFolded(!folded)} open={!folded} testID="asq-fold"><Box row wrap ju="space-between" al="center" g={8}><T k="strong">My page</T><T k="small" c="accent">{folded ? 'Read it' : 'Fold it'}</T></Box><T k="small" c="soft">{`Signed on ${(s.sent ?? '').slice(4)}`}</T></Tap>
            {folded ? null : <Enter>{page(false)}</Enter>}
          </Box>
        )}
        {s.kept.length ? <Box g={4}><T k="small" c="soft">Added 26 January</T><T k="lead">{`I wrote that ${topic(s.kept[0]).about.replace('your', 'my')} is fine now.`}</T><T c="care">{SAY.kept(s.kept[0])}</T></Box> : null}
        {s.seen ? <Box g={4}><T k="small" c="soft">{`Added ${s.seen.on.slice(4)}`}</T><T k="lead">{s.seen.said === 'go' ? 'I was told to go ahead.' : s.seen.said === 'limits' ? `I was told to go ahead, with this: ${s.seen.limits.map((x) => limit(x).name.toLowerCase()).join(', ')}.` : s.seen.said === 'not-yet' ? 'I was told not yet.' : 'I didn’t get a clear answer yet.'}</T></Box> : null}
        {wait && !s.unnamed ? <Box p={20} r={24} bg="wash"><SayThis s={s} /></Box> : null}
        {s.unnamed ? null : <Btn kind="plain" label="Something has changed" onPress={() => { setNow(null); setAmend(true); }} testID="asq-changed" />}
        <Private s={s} act={act} line="This page is yours. Nobody else can open it, and Form never shows it to other people." onGone={() => reset('home')} />
      </Screen>
    );
  }

  const asked = v !== 'ask';
  return (
    <Screen name="home" tab="today" onTab={() => reset('home')} g={24} top={<Bar title="form" right={<Me onPress={() => go(asked ? 'signed' : 'page')} flag={wait} />} />}>
      <Box g={12} pt={16}><T k="display" header>{!asked ? 'One page before you begin.' : wait ? 'In good time.' : 'Thursday, your first workout.'}</T><T k="lead" c="soft">{!asked ? 'Eight short sentences about your health. You fill in the words that are true.' : wait ? (told(s).length || s.reports.length ? 'Your plan is ready and it keeps. One conversation comes first.' : 'Someone should see you first. Your plan keeps.') : out.length ? `Without ${out.join(' and ')}, as you were told.` : 'Thirty-five minutes, starting light.'}</T></Box>
      {!asked ? <Btn label="Open the page" onPress={() => go('page')} testID="asq-open" /> : wait ? <Btn label="Read what to say" onPress={() => go('signed')} testID="asq-what" /> : <Btn label="Start the workout" onPress={() => go('workout')} testID="asq-start" />}
      {wait ? <><Btn kind="plain" label="I’ve been seen" onPress={() => go('seen')} testID="asq-seen-open" /><Meanwhile /></> : <Box g={8}><T k="head">Full-body strength</T><T c="soft">{planFor(s).filter((m) => !m.left).slice(0, 5).map((m) => m.name).join(', ')}.</T></Box>}
    </Screen>
  );
}
