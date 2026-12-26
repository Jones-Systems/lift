import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { lookup, type Found } from '../data/lookup';
import { Mover } from '../figure/Mover';
import { useNav } from '../nav';
import { Round } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import { g } from './page.tokens';
import { h } from './home.tokens';
import { Sheet } from './Sheet';

const openers: [text: string, find: string][] = [
  ['I’m not feeling my best today', 'chair'], ['Something gentle for my back', 'back'], ['I only have a chair', 'chair'], ['Help me plan my week', 'week'],
];
/** The coach belongs to the host app. This stand-in has its openers and text box, and points into the library. */
export function CoachSheet({ about }: { about?: string }) {
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const [text, setText] = useState(about ?? '');
  const [asked, ask] = useState<{ words: string; found: Found[] } | null>(null);
  const send = (words: string, find = words) => { if (words.trim()) { ask({ words, found: lookup(find, 3) }); setText(''); } };
  return <Sheet title="Ask the coach" foot={<View style={[h.field, { backgroundColor: skin.quiet }]}>
    <TextInput value={text} onChangeText={setText} onSubmitEditing={() => send(text)} accessibilityLabel="Your message" placeholder="Type anything" placeholderTextColor={skin.soft} returnKeyType="send"
      style={[h.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
    <Round label="Send" icon="up" color={skin.action} ink={skin.onAction} onPress={() => send(text)} />
  </View>}>
    {asked ? <>
      <View style={[h.bubble, h.mine, { backgroundColor: skin.sunPale }]}><Words>{asked.words}</Words></View>
      <View style={[h.bubble, { backgroundColor: skin.quiet }]}><Words live>{asked.found.length ? 'Thanks for telling me. These might be a kind place to look:' : 'Thanks for telling me. In the full app your coach answers here.'}</Words></View>
      {asked.found.map(hit => <Tap key={hit.key} label={hit.title} onPress={() => nav.go(hit.route)}>
        <View style={h.hit}>
          <View style={h.hitArt}><Cutout flat shape={hit.item ? familyShape[hit.item.family] : 'leaf'} color={hit.item ? skin.papers[hit.item.family].sheet : skin.papers.back.pale} style={g.paper} />
            {hit.item ? <Mover item={hit.item} playing={!calm} label="" /> : <Icon name={hit.icon} color={skin.papers.back.deep} />}</View>
          <Words as="label" style={h.shrink}>{hit.title}</Words>
        </View>
      </Tap>)}
    </> : <>
      <Words soft>Say it your way, or start with one of these.</Words>
      {openers.map(([words, find], i) => <Tap key={words} label={words} onPress={() => send(words, find)}>
        <View style={[h.opener, { backgroundColor: Object.values(skin.papers)[i + 1].pale }]}><Words as="label">{words}</Words></View>
      </Tap>)}
    </>}
  </Sheet>;
}
