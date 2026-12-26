// Looking inside before deciding. The door opens wide, a little of the conversation shows what it feels like, and nothing is posted.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, s } from '../../groups/ui';
import { Action, Back, Type } from '../../kit';
import { AliasPicker } from './AliasPicker';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Scene, skyOf } from './DirectoryScene';
import { JoinChoice } from './JoinChoice';
import { Switch } from './ManageSwitch';
import { Words } from './lettering';
import { aliases, join, type Alias, type Listing, type Message, type Room } from './model';
import { Rise } from './motion';
import type { Common } from './shared';

function Opening({ theme, group, faces, back }: { theme: Theme; group: Listing; faces: Room['roster']; back(): void }) {
  const reduced = useReduceMotion();
  const { short, gutter } = useRoom();
  const wide = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    wide.value = reduced ? 1 : withSpring(1, { stiffness: 95, damping: 17, mass: 1 });
    return () => cancelAnimation(wide);
  }, [reduced, wide]);
  const opening = useAnimatedStyle(() => {
    const radius = Math.max(0, 1 - wide.value) * door.arch.big;
    return { borderTopLeftRadius: radius, borderTopRightRadius: radius, transform: [{ scaleX: 0.8 + 0.2 * Math.min(1, wide.value) }] };
  });
  const { night } = skyOf(theme, group.art);
  return (
    <View>
      <Animated.View style={[styles.opening, opening]}>
        <Scene theme={theme} art={group.art} ground={theme.paper} faces={faces}
          face={short ? door.face.headerShort : door.face.header} height={short ? door.scene.headerShort : door.scene.header} />
      </Animated.View>
      <View style={[styles.nav, { left: gutter }]}>
        <Back theme={night ? { ...theme, ink: door.onHill } : theme} onPress={back} />
      </View>
    </View>
  );
}

/** Words from people already there, exactly as the chat shows them. Read only. */
function Glimpse({ theme, messages }: { theme: Theme; messages: Message[] }) {
  return (
    <View style={styles.glimpse} accessibilityLabel="A little of the conversation">
      {messages.map((message, i) => message.author !== 'me' && (
        <Rise key={message.id} index={i} distance={8} tilt={i % 2 ? 2 : -2} style={i % 2 ? styles.later : undefined}>
          <View style={styles.said} accessible accessibilityLabel={`${message.author} said: ${message.text}`}>
            <Face who={message.author} size={door.face.chat} />
            <View style={[styles.bubble, { backgroundColor: crew.color.sand }]}>
              <Words theme={theme} style={styles.words}>
                <Words theme={theme} role="strong" style={styles.words}>{message.author}  </Words>{message.text}
              </Words>
            </View>
          </View>
        </Rise>
      ))}
    </View>
  );
}

export function Preview({ theme, group, creating = false, back, admit }: Common & {
  group: Listing; creating?: boolean; back(): void; admit(room: Room): void;
}) {
  const { large } = useRoom();
  const [alias, choose] = useState<Alias>(aliases[0]);
  const [listed, setListed] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [sample] = useState(() => creating ? undefined : join(group, aliases[0]));
  const faces = sample?.roster ?? [];
  const words = sample?.messages.filter(m => m.text && !m.workout).slice(0, 2) ?? [];
  const label = creating ? 'Create group' : 'Join group';
  const open = group.access === 'Open' ? 'Open to anyone' : 'Invite only';
  return (
    <Frame theme={theme} testID="groups-admission"
      header={<Opening theme={theme} group={group} faces={faces} back={back} />}
      dock={
        <View style={[styles.dock, large && styles.stacked]}>
          <Action theme={theme} fill={!large} label="Not now" kind="tonal" onPress={back} />
          <Action theme={theme} fill={!large} label={label} testID="groups-admit" onPress={() => admit(join(group, alias, { listed, quiet, creating }))} />
        </View>
      }>
      <View style={styles.title}>
        <Type theme={theme} role="display">{group.title}</Type>
        <Caption theme={theme} icon={group.access === 'Open' ? 'users-round' : 'lock'}>
          {open} · {creating ? 'just you to begin with' : `${faces.length} people so far`} · 18+
        </Caption>
        <Type theme={theme} style={styles.about}>{group.about}</Type>
      </View>
      {words.length > 0 && <Glimpse theme={theme} messages={words} />}
      <View style={s.section}>
        <Type theme={theme} role="title">Who will you be here?</Type>
        <AliasPicker theme={theme} alias={alias} choose={choose} label="Your alias in this group" />
      </View>
      {!creating && <View style={s.section}>
        <Type theme={theme} role="title">How would you like to be here?</Type>
        <JoinChoice theme={theme} quiet={quiet} choose={setQuiet} label="How would you like to be here?" />
      </View>}
      <Switch theme={theme} label="List my alias in People" on={listed} change={setListed}
        detail="Optional. Anything you post shows your alias either way, even to people who join later." />
      <Caption theme={theme} icon="shield-check">
        {creating ? 'Creating a group never shares a workout or posts a message.' : 'Joining never shares a workout or posts a message.'}
        {' '}Everyone here is fictional, and nothing leaves this device.
      </Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({
  opening: { overflow: 'hidden' },
  nav: { position: 'absolute', top: v3.offset.pt4 },
  title: { gap: v3.space.s2 },
  about: { paddingTop: v3.space.s6 },
  glimpse: { gap: v3.space.s8 },
  later: { paddingLeft: v3.space.s22 },
  said: { flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s8 },
  bubble: { flexShrink: 1, borderRadius: crew.radius.bubble, borderBottomLeftRadius: crew.radius.tail, paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s8 },
  words: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21 },
  dock: { flexDirection: 'row', gap: v3.space.s10 },
  stacked: { flexDirection: 'column-reverse' },
});
