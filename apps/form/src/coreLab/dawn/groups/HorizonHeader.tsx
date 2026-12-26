import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { Horizon } from './Horizon';
import { horizon, scenery } from './horizon.tokens';
import { goal, visibleCheckIns, type Room } from './model';

// Where each crew's sun last stood, so coming back from Manage finds it up and only a new hello moves it.
const stood = new Map<string, number>();
/** Call when someone leaves a room, so the sun comes up again the next time they open it. */
export const forgetSun = (id: string) => { stood.delete(id); };

function SkyButton({ theme, label, icon, color, onPress, trailing = false, bare = false }: {
  theme: Theme; label: string; icon: IconName; color: string; onPress(): void; trailing?: boolean;
  /** Only the picture, larger, where big text would push the name off a small screen. The label is still spoken. */
  bare?: boolean;
}) {
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} style={[styles.button, trailing && styles.trailing]}>
      <Icon name={icon} size={bare ? 30 : trailing ? 19 : 22} color={color} />
      {!bare && <Words theme={theme} role="strong" color={color} style={styles.buttonText}>{label}</Words>}
    </PressFeedback>
  );
}

function Status({ theme, icon, label, color }: { theme: Theme; icon: IconName; label: string; color: string }) {
  return (
    <View style={styles.status}>
      <Icon name={icon} size={15} color={color} />
      <Words theme={theme} role="note" color={color}>{label}</Words>
    </View>
  );
}

export function HorizonHeader({ theme, room, back, backLabel, manage }: {
  theme: Theme; room: Room; back(): void; backLabel: string; manage(): void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = useStudioFontScale();
  const large = scale > 1.3;
  const short = width < 360 || height < 640;
  const size = short ? horizon.short : horizon.tall;
  const clear = short ? horizon.words.short : horizon.words.tall;
  const { text, sky } = scenery(theme.id, room.group.art);
  const count = visibleCheckIns(room).length;
  const id = room.group.id;
  const [from] = useState(() => stood.get(id) ?? 0);
  useEffect(() => { stood.set(id, count); }, [id, count]);
  return (
    <View style={{ minHeight: size.height }}>
      {Platform.OS !== 'web' && <View style={[styles.above, { backgroundColor: sky }]} />}
      <Horizon theme={theme} art={room.group.art} count={count} goal={goal} short={short} from={from} birds={!large} />
      <View style={[styles.nav, { minHeight: size.nav }]}>
        <SkyButton theme={theme} label={backLabel} icon="chevron-left" color={text} onPress={back} />
        <SkyButton theme={theme} label="Manage" icon="settings-2" color={text} onPress={manage} trailing bare={scale * 320 > width * 1.7} />
      </View>
      <View style={[styles.words, { paddingBottom: size.hills - v3.space.s14 }]}>
        <Words theme={theme} role="headline" color={text}
          style={[large ? styles.nameLarge : short ? styles.nameShort : styles.name, !large && { paddingRight: clear }]}>{room.group.title}</Words>
        <View style={[styles.facts, { paddingRight: clear }]}>
          <Words theme={theme} role="note" color={text}>You’re {room.alias}</Words>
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
  words: { paddingLeft: v3.space.s20, paddingRight: v3.space.s4 },
  name: { fontSize: horizon.title.size, lineHeight: horizon.title.line, letterSpacing: horizon.title.track },
  nameShort: { fontSize: horizon.title.sizeShort, lineHeight: horizon.title.lineShort, letterSpacing: horizon.title.track },
  nameLarge: { fontSize: horizon.title.sizeLarge, lineHeight: horizon.title.lineLarge, letterSpacing: horizon.title.track },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s12, alignItems: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: horizon.gap },
});
