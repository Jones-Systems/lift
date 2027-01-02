import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Action } from '../../kit';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { Opened } from './HorizonScroll';
import type { Identity } from './model';
import { Rise } from './motion';

function Soft({ children }: { children: ReactNode }) {
  return <Opened style={styles.whole}><Rise distance={30}><View style={styles.soft}>{children}</View></Rise></Opened>;
}

/** Says who just came in, with a way to get to know them. */
export function JoinedLine({ theme, who, person }: { theme: Theme; who: Identity; person(): void }) {
  return (
    <Opened style={styles.whole}><Rise distance={30}>
      <View style={[styles.soft, styles.line]} accessibilityLiveRegion="polite" aria-live="polite">
        <Words theme={theme} style={s.shrink}>{who} is here.</Words>
        <Link theme={theme} label="See their page" onPress={person} />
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
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, rowGap: v3.space.s2, paddingVertical: v3.space.s14 },
});
