import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { p, Txt, useLarge } from './kit';
import { settle, useStill } from './motion';
import { u } from './setup.tokens';
import { Chosen, Group, Kit, Pick, Room, type Setup } from './setupParts';

export const kitNames: Record<Profile['equipment'], string> = { bodyweight: 'Just bodyweight', dumbbells: 'Dumbbells', gym: 'Full gym' };
const kits = ['bodyweight', 'dumbbells', 'gym'] as const;

/** Morning light through a tall round window, behind one of the three. */
function Arch({ at, column, tall }: { at: number; column: number; tall: number }) {
  const still = useStill();
  const place = useSharedValue(at);
  useEffect(() => { place.value = still ? at : withSpring(at, settle); }, [at, place, still]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: column * place.value }] }));
  return <Animated.View style={[s.arch, { left: u.kit.pad + column * 0.03, width: column * 0.94, height: tall, borderTopLeftRadius: column / 2, borderTopRightRadius: column / 2 }, slide]} />;
}

/** Three kinds of kit standing on one floor. An arch of morning light moves to the one that is chosen. */
export function KitFloor({ profile, update }: Setup) {
  const large = useLarge();
  const picture = (kind: Profile['equipment'], tall: number, on: boolean) => kind === 'bodyweight'
    ? <PaperFigure decorative movement="squat" size={tall * 0.92} state={on ? 'demo' : 'still'} style={{ marginBottom: -tall * 0.05 }} /> : <Kit kind={kind} height={tall * 0.78} />;
  const pick = (kind: Profile['equipment'], tall: number, style: StyleProp<ViewStyle>) => {
    const on = profile.equipment === kind;
    return (
      <Pick key={kind} label={kitNames[kind]} checked={on} choose={() => update({ equipment: kind })} testID={`intake-equipment-${kind}`} give={0.985} style={style}>
        <View style={[s.stand, large ? { width: tall } : { height: tall }]}>{picture(kind, tall, on)}</View>
        {large ? <><View style={s.fill}><Txt role="lead">{kitNames[kind]}</Txt></View><Chosen on={on} /></> : <View style={s.name}><Txt role="strong" center>{kitNames[kind]}</Txt></View>}
      </Pick>
    );
  };
  return (
    <>
      <Group label="Equipment" style={s.fill}>
        {large ? <View style={s.list}>{kits.map(kind => pick(kind, p.space.huge * 2, s.option))}</View> : (
          <Room least={u.kit.least} most={u.kit.most}>
            {({ width, height }) => {
              const column = (width - u.kit.pad * 2) / kits.length;
              const tall = height - u.kit.words;
              return (
                <>
                  <Arch at={kits.indexOf(profile.equipment)} column={column} tall={tall} />
                  <View style={[s.floor, { top: tall }]} />
                  <View style={[s.row, { height }]}>{kits.map(kind => pick(kind, tall, s.column))}</View>
                </>
              );
            }}
          </Room>
        )}
      </Group>
      <View style={s.units}>
        {profile.equipment !== 'bodyweight' ? <Units unit={profile.unit} change={unit => update({ unit })} /> : <Txt role="detail" color={p.theme.muted} center>A bit of floor and a wall are plenty.</Txt>}
      </View>
    </>
  );
}

const units = [{ value: 'lb', title: 'Pounds' }, { value: 'kg', title: 'Kilograms' }] as const;

/** Pounds or kilograms, with a runner's lane that slides from one to the other. */
function Units({ unit, change }: { unit: Profile['unit']; change(unit: Profile['unit']): void }) {
  const still = useStill();
  const [width, setWidth] = useState(0);
  const at = unit === 'kg' ? 1 : 0;
  const slide = useSharedValue(at);
  useEffect(() => { slide.value = still ? at : withSpring(at, settle); }, [at, slide, still]);
  const half = (width - u.units.inset * 2) / 2;
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: half * slide.value }] }));
  return (
    <Group label="Weight units" style={s.rail}>
      <View style={StyleSheet.absoluteFill} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[s.thumb, { width: half }, thumb]} />}
      </View>
      {units.map(item => (
        <Pick key={item.value} label={`${item.title}, ${item.value}`} checked={unit === item.value} choose={() => change(item.value)} testID={`intake-unit-${item.value}`} style={s.unit}>
          <Txt role="strong" center color={unit === item.value ? p.theme.ink : p.theme.muted}>{item.title}</Txt>
        </Pick>
      ))}
    </Group>
  );
}

const s = StyleSheet.create({
  fill: { flexGrow: 1, flexShrink: 1 },
  arch: { position: 'absolute', top: 0, backgroundColor: p.color.sun },
  floor: { position: 'absolute', left: 0, right: 0, height: u.kit.floor, backgroundColor: p.color.skyBed },
  row: { flexDirection: 'row', paddingHorizontal: u.kit.pad },
  column: { flex: 1 },
  stand: { alignItems: 'center', justifyContent: 'flex-end' },
  name: { alignItems: 'center', justifyContent: 'center', minHeight: u.kit.words, paddingTop: u.kit.floor },
  list: { gap: p.space.m, flexGrow: 1, justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  units: { minHeight: u.units.rail, justifyContent: 'center' },
  rail: { flexDirection: 'row', minHeight: u.units.rail, borderRadius: p.radius.pill, padding: u.units.inset, backgroundColor: p.theme.soft },
  thumb: { position: 'absolute', left: u.units.inset, top: u.units.inset, bottom: u.units.inset, borderRadius: p.radius.pill, backgroundColor: p.color.sun },
  unit: { flex: 1, minHeight: p.size.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p.space.s },
});
