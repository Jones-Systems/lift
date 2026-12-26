import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Type } from '../../kit';
import { Horizon } from './Horizon';
import { horizon, scenery } from './horizon.tokens';
import { goal, visibleCheckIns, type Room } from './model';

// Where each crew's sun last stood, so coming back from Manage finds it up and only a new hello moves it.
const stood = new Map<string, number>();
/** Call when someone leaves a room, so the sun comes up again the next time they open it. */
export const forgetSun = (id: string) => { stood.delete(id); };

function SkyButton({ theme, label, icon, color, onPress, trailing = false }: {
  theme: Theme; label: string; icon: IconName; color: string; onPress(): void; trailing?: boolean;
}) {
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} style={[styles.button, trailing && styles.trailing]}>
      <Icon name={icon} size={trailing ? 19 : 22} color={color} />
      <Type theme={theme} role="strong" color={color} style={styles.buttonText}>{label}</Type>
    </PressFeedback>
  );
}

function Status({ theme, icon, label, color }: { theme: Theme; icon: IconName; label: string; color: string }) {
  return (
    <View style={styles.status}>
      <Icon name={icon} size={15} color={color} />
      <Type theme={theme} role="caption" color={color}>{label}</Type>
    </View>
  );
}

export function HorizonHeader({ theme, room, back, backLabel, manage }: {
  theme: Theme; room: Room; back(): void; backLabel: string; manage(): void;
}) {
  const { width, height } = useWindowDimensions();
  const short = width < 360 || height < 640;
  const size = short ? horizon.short : horizon.tall;
  const { text, sky } = scenery(theme.id, room.group.art);
  const count = visibleCheckIns(room).length;
  const id = room.group.id;
  const [from] = useState(() => stood.get(id) ?? 0);
  useEffect(() => { stood.set(id, count); }, [id, count]);
  return (
    <View style={{ minHeight: size.height }}>
      {Platform.OS !== 'web' && <View style={[styles.above, { backgroundColor: sky }]} />}
      <Horizon theme={theme} art={room.group.art} count={count} goal={goal} short={short} from={from} />
      <View style={[styles.nav, { minHeight: size.nav }]}>
        <SkyButton theme={theme} label={backLabel} icon="chevron-left" color={text} onPress={back} />
        <SkyButton theme={theme} label="Manage" icon="settings-2" color={text} onPress={manage} trailing />
      </View>
      <View style={[styles.words, { paddingBottom: size.hills - v3.space.s14, paddingRight: short ? horizon.words.short : horizon.words.tall }]}>
        <Type theme={theme} role="display" color={text} style={short ? styles.nameShort : styles.name}>{room.group.title}</Type>
        <View style={styles.facts}>
          <Type theme={theme} role="caption" color={text}>You’re {room.alias}</Type>
          {room.quiet && <Status theme={theme} icon="eye" label="Just reading" color={text} />}
          {room.muted && <Status theme={theme} icon="bell-off" label="Off Today" color={text} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  above: { position: 'absolute', left: 0, right: 0, top: -horizon.above, height: horizon.above },
  nav: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: v3.space.s12 },
  button: { flexDirection: 'row', alignItems: 'center', minHeight: v3.size.pt46, minWidth: v3.size.pt46, paddingRight: v3.space.s8 },
  trailing: { gap: v3.space.s6, paddingLeft: v3.space.s8 },
  buttonText: { fontSize: v3.typeSize.pt17, flexShrink: 1 },
  words: { paddingLeft: v3.space.s20 },
  name: { fontSize: horizon.title.size, lineHeight: horizon.title.line, letterSpacing: horizon.title.track },
  nameShort: { fontSize: horizon.title.sizeShort, lineHeight: horizon.title.lineShort, letterSpacing: horizon.title.track },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s12, alignItems: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: horizon.gap },
});
