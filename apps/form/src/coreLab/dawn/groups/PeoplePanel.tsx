import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Action } from '../../kit';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { Opened } from './HorizonScroll';
import type { Identity, Room } from './model';
import { Rise } from './motion';

function Soft({ children }: { children: ReactNode }) {
  return <Opened style={styles.whole}><Rise distance={30}><View style={styles.soft}>{children}</View></Rise></Opened>;
}

/** A line each sample person might write about themselves. Nothing about bodies, weights or how often they come. */
const about: Partial<Record<Identity, string>> = {
  Acorn: 'Up early most days, and usually has the coffee on.',
  Sunbeam: 'Back after a long break, and taking it one morning at a time.',
  'Red Kite': 'Partial to slow, steady sets and a long stretch.',
  Otter: 'Firmly in favor of rest days.',
  Bumblebee: 'New here, and happy to listen in.',
};

/** One person, close up. How they are today lives in Together, so it is not repeated here. */
export function PersonPanel({ theme, room, who, block, close }: { theme: Theme; room: Room; who: Identity; block(): void; close(): void }) {
  const you = who === room.alias;
  const joined = room.news.find(item => item.text === `${who} joined the crew.`)?.when;
  const [asking, ask] = useState(false);
  if (asking) return (
    <Soft key="block">
      <Words theme={theme} role="title">Block {who}?</Words>
      <Words theme={theme}>Hides {who} and everything they write from you in this group. You can undo it here or in Manage.</Words>
      <Action theme={theme} kind="outline" icon="ban" label={`Block ${who}`} onPress={block} />
      <Action theme={theme} kind="quiet" label="Not now" onPress={() => ask(false)} />
    </Soft>
  );
  return (
    <Soft key="person">
      <View style={styles.top}>
        <View style={s.fill}><Words theme={theme} role="title">{who}{you ? ' (you)' : ''}</Words></View>
        <Link theme={theme} label="Close" onPress={close} />
      </View>
      <Words theme={theme}>{you ? 'This is how the crew sees you: your name here and your picture, nothing more.' : about[who] ?? `Part of ${room.group.title}.`}</Words>
      {!you && <View style={styles.foot}>
        <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>{joined ? joined === 'Just now' ? 'Just joined' : `Joined on ${joined}` : `Part of ${room.group.title}`}</Words>
        <PressFeedback accessibilityLabel={`Block ${who}`} onPress={() => ask(true)} style={styles.quiet}>
          <Icon name="ban" size={17} color={theme.muted} />
          <Words theme={theme} role="noteStrong" color={theme.muted}>Block</Words>
        </PressFeedback>
      </View>}
    </Soft>
  );
}

/** Says what just happened and gives it straight back if it was a slip. */
export function BlockedLine({ theme, who, undo }: { theme: Theme; who: Identity; undo(): void }) {
  return (
    <Opened style={styles.whole}><Rise distance={30}>
      <View style={[styles.soft, styles.line]} accessibilityLiveRegion="polite" aria-live="polite">
        <Words theme={theme} style={s.shrink}>{who} is blocked in this group.</Words>
        <Link theme={theme} label="Undo" icon="undo-2" onPress={undo} />
      </View>
    </Rise></Opened>
  );
}

/** Asks before the demo changes, right where the new face will appear. */
export function InvitePanel({ theme, who, add, close }: { theme: Theme; who: Identity; add(): void; close(): void }) {
  return (
    <Soft>
      <View style={s.row}>
        <Face who={who} size={64} />
        <View style={s.fill}>
          <Words theme={theme} role="title">Add {who}?</Words>
          <Words theme={theme}>A sample adult who joins the crew and writes in Chat.</Words>
        </View>
      </View>
      <Caption theme={theme} icon="lock">No invitation is sent. Only this demo changes.</Caption>
      <Action theme={theme} label={`Add ${who}`} onPress={add} />
      <Action theme={theme} kind="quiet" label="Not now" onPress={close} />
    </Soft>
  );
}

const styles = StyleSheet.create({
  whole: { width: '100%', paddingVertical: v3.space.s12 },
  soft: { backgroundColor: v3.color.edge, borderRadius: crew.radius.card, padding: v3.space.s18, gap: v3.space.s10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6, minHeight: v3.size.touchMinimum, paddingHorizontal: v3.space.s8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, rowGap: v3.space.s2, paddingVertical: v3.space.s14 },
});
