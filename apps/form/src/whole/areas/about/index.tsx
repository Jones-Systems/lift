// What Coach knows about you, from the first conversation and everything said since. Read it, change it, or tell Coach more.
// The list, the box and the talking page are the same ones first launch uses.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../core/store';
import type { Screens } from '../../core/screen';
import { carryOn, keep, keptOf, tell } from '../../first/on20/keep';
import { ABOUT_LINE, AboutList } from '../../first/on20/AboutYou';
import { Composer } from '../../first/on20/parts';
import { Talking } from '../../first/on20/Talking';
import { Page, Txt } from '../../kit';
import { useSpot } from '../../place';

/** Keeps what was said, says so with Undo, and opens the help page for a warning sign. */
function useTell() {
  const { s, change, go, say } = useForm();
  return (words: string) => { const told = tell(s, words); if (told.known) { const known = told.known; change(told.reply, (f) => keep(f, known)); } else say(told.reply); if (told.urgent) go('get-help'); return !!told.known; };
}
function About() {
  const { s, change, go } = useForm(), kept = keptOf(s), [draft, setDraft] = useState(''), telling = useTell();
  return <Page testID="about-you" title="About you" footer={<Composer value={draft} onChange={setDraft} hint="Tell me something new" onSend={() => { if (telling(draft)) setDraft(''); }} onTalk={() => go('tell-coach')} />}>
    <Txt tone="soft">{kept.planned ? ABOUT_LINE : 'Coach knows your workouts, but you haven’t told it about yourself yet. Talk or type below.'}</Txt>
    <AboutList session={carryOn(kept)} onChange={(next, said) => change(said === 'Changed.' ? 'Changed. Your plan follows.' : said, (f) => keep(f, next.known))} />
  </Page>;
}
const fill = { flex: 1 } as const;
function Tell() {
  const { s, back } = useForm(), { top, bottom } = useSpot(), session = carryOn(keptOf(s)), telling = useTell();
  return <View testID="tell-coach" style={fill}><Talking ask={session.ask} known={session.known} units={session.units} speech="My right wrist is sore too." who="Sample voice" top={top} bottom={bottom} onDone={(words) => { back(); telling(words); }} onType={back} onWho={() => undefined} /></View>;
}
export const screens: Screens = {
  'about-you': { title: 'About you', Component: About, place: 'page', tab: 'more', lift: 76 },
  'tell-coach': { title: 'Talk to Coach', Component: Tell, place: 'cover', tab: 'more', under: 'about-you' },
};
