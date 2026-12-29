import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import type { Route } from '../contract';
import { care, mentionsPain } from '../data/care';
import { lookup, type Found } from '../data/lookup';
import { movementById } from '../data/movements';
import { useNav } from '../nav';
import { Round, TextLink } from '../paper/controls';
import { Icon, type Glyph } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { Person } from '../paper/Person';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import { h } from './home.tokens';
import { Sheet } from './Sheet';

type Way = { label: string; icon: Glyph; route: Route };
type Reply = { text: string; found?: Found[]; ways?: Way[] };
const people = (...ids: string[]): Found[] => ids.map(id => ({ key: id, title: movementById[id].name, about: '', item: movementById[id], icon: 'library', route: { screen: 'movement', id } }));
const injuryNote: Way = { label: 'Returning after an injury', icon: 'learn', route: { screen: 'learn', id: 'quick' } };

/** Answers written by hand for the suggestions, so none of them depends on a search. */
const openers: [text: string, reply: Reply][] = [
  ['I’m not feeling my best today', { text: 'Rest counts too, and your plan will wait. If you’d still like to move a little, these are gentle.', found: people('standing-march', 'wall-push-up', 'side-leg-lift') }],
  ['This isn’t working for me', { text: 'Thank you for saying so. We can change it. You can swap any movement in your plan, or look through the gentler ones.',
    ways: [{ label: 'Change my workout', icon: 'workout', route: { screen: 'workout' } }, { label: 'See gentle movements', icon: 'library', route: { screen: 'library', level: 1 } }] }],
  ['I only have a chair', { text: 'A chair is plenty. Start with these.', found: people('sit-to-stand', 'calf-raise', 'side-leg-lift') }],
  ['Help me plan my week', { text: 'A good week starts with the days you really have. This is a short read about that.', found: lookup('movement week', 5).filter(hit => hit.route.screen === 'article').slice(0, 1) }],
];
function answer(words: string): Reply {
  if (mentionsPain(words)) return { text: care(words), ways: [injuryNote] };
  const found = lookup(words, 3);
  return found.length ? { text: 'These may help.', found } : { text: 'I don’t have an answer for that in this preview. In the full app, your coach replies here.' };
}

/** The coach belongs to the host app. This stand-in has its suggestions and text box, and points into the library. */
export function CoachSheet({ about }: { about?: string }) {
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  // Opened from a pause with one of the suggestions, the answer is already there.
  const known = openers.find(([words]) => words === about);
  const [text, setText] = useState(known ? '' : about ?? '');
  const [asked, ask] = useState<{ words: string; reply: Reply } | null>(known ? { words: known[0], reply: known[1] } : null);
  const send = (words: string, reply = answer(words)) => { if (words.trim()) { ask({ words, reply }); setText(''); } };
  return <Sheet title="Ask the coach" foot={<View style={[h.field, { backgroundColor: skin.quiet }]}>
    <TextInput value={text} onChangeText={setText} onSubmitEditing={() => send(text)} accessibilityLabel="Your message" placeholder="Type your question" placeholderTextColor={skin.soft} returnKeyType="send"
      style={[h.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
    <Round label="Send" icon="up" color={skin.action} ink={skin.onAction} onPress={() => send(text)} />
  </View>}>
    {asked ? <>
      <View style={[h.bubble, h.mine, { backgroundColor: skin.sunPale }]}><Words>{asked.words}</Words></View>
      <View style={[h.bubble, { backgroundColor: skin.quiet }]}><Words live>{asked.reply.text}</Words></View>
      {!!asked.reply.ways?.length && <View>{asked.reply.ways.map(way => <TextLink key={way.label} label={way.label} icon={way.icon} onPress={() => nav.go(way.route)} />)}</View>}
      {asked.reply.found?.map(hit => <Tap key={hit.key} label={hit.title} onPress={() => nav.go(hit.route)}>
        <View style={h.hit}>
          {hit.item ? <Person item={hit.item} playing={!calm} style={h.hitArt} /> : <View style={h.hitArt}><Icon name={hit.icon} color={skin.action} size={28} /></View>}
          <Words as="label" style={h.shrink}>{hit.title}</Words>
        </View>
      </Tap>)}
      <TextLink label="Ask something else" icon="back" onPress={() => ask(null)} />
    </> : <>
      <Words soft>Ask in your own words, or start with one of these.</Words>
      {openers.map(([words, reply]) => <Tap key={words} label={words} onPress={() => send(words, reply)}>
        <View style={[h.opener, { backgroundColor: skin.quiet }]}><Words as="label">{words}</Words></View>
      </Tap>)}
    </>}
  </Sheet>;
}
