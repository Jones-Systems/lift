import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { people } from './horizon.tokens';
import type { Identity } from './model';
import { Rise } from './motion';

function Friend({ theme, who, you, size, press, tight }: {
  theme: Theme; who: Identity; you: boolean; size: number; press(): void;
  /** Large words on a small phone: a name stays in one piece. */
  tight: boolean;
}) {
  return (
    <PressFeedback accessibilityLabel={you ? `${who}, you` : who} accessibilityHint="Opens their page" onPress={press} style={styles.friend}>
      <View style={[styles.rim, { borderColor: you ? crew.color.own : theme.card }]}><Face who={who} size={size} /></View>
      <Words theme={theme} role="strong" style={[styles.name, tight && styles.tight]}>{who}{you ? ' (you)' : ''}</Words>
    </PressFeedback>
  );
}

/** Everyone who chose to be seen, gathered loosely the way people stand. The order says nothing about anyone. */
export function PeopleCluster({ theme, shown, alias, person, invite, panel }: {
  theme: Theme; shown: Identity[]; alias: Identity; person(who: Identity): void;
  /** Offers to add someone. Left out when there is nobody left to add. */
  invite?(): void;
  /** Opens right under the last row. */
  panel?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const large = useStudioFontScale() > 1.3;
  const size = width < 365 ? people.faceSmall : people.face;
  const lower = (i: number) => !large && i % 3 === 1 && styles.lower;
  return (
    <View style={styles.crowd}>
      <View style={styles.ground} pointerEvents="none" aria-hidden>
        <Svg width="100%" height="100%" viewBox="0 0 390 300" preserveAspectRatio="none">
          <Path d="M0 62C70 6 210 -14 390 40V262C300 306 120 300 0 244Z" fill={crew.color.warmSoft} />
        </Svg>
      </View>
      {shown.map((who, i) => (
          <Rise key={who} distance={44} style={[styles.spot, large && styles.half, lower(i)]}>
            <Friend theme={theme} who={who} you={who === alias} size={size} tight={large && width < 365} press={() => person(who)} />
          </Rise>
      ))}
      {invite && (
        <Rise distance={44} style={[styles.spare, large && styles.half, shown.length % 3 > 0 && lower(1)]}>
          <PressFeedback accessibilityLabel="Invite a sample member" onPress={invite} style={styles.friend}>
            <View style={[styles.empty, { width: size + people.ring * 2, height: size + people.ring * 2, borderColor: theme.card, backgroundColor: theme.soft }]}>
              <Icon name="plus" size={30} color={theme.action} />
            </View>
            <Words theme={theme} role="strong" color={theme.action} style={styles.name}>Invite a sample member</Words>
          </PressFeedback>
        </Rise>
      )}
      {panel}
    </View>
  );
}

const styles = StyleSheet.create({
  crowd: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: v3.space.s6, paddingTop: v3.space.s20, paddingBottom: v3.space.s36 },
  ground: { position: 'absolute', left: -people.bleed, right: -people.bleed, top: 0, bottom: 0 },
  spot: { width: people.third },
  half: { width: people.half },
  lower: { marginTop: people.drop },
  spare: { width: people.spare },
  friend: { alignItems: 'center', gap: v3.space.s6 },
  rim: { borderWidth: people.ring, borderRadius: crew.radius.pill },
  empty: { borderRadius: crew.radius.pill, borderWidth: people.ring, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, textAlign: 'center' },
  tight: { fontSize: v3.typeSize.pt15 },
});
