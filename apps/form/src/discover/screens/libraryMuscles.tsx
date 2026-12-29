import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MovementItem } from '../contract';
import { movementById, movements } from '../data/movements';
import { clipFor, clips } from '../figure/clips';
import { Mover } from '../figure/Mover';
import { personFor as castFor } from '../figure/body/cast';
import { personFor } from '../figure/people';
import { Choice } from '../paper/Choice';
import { Button, Round } from '../paper/controls';
import { Ground } from '../paper/Ground';
import { fold, Tap, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { useCalm, useSkin, Words } from '../theme';
import { l, size } from './library.tokens';
import { groupNames, groups, onSun, worksGroup, type Group } from './libraryLayout';
import { areaAt } from './libraryPoint';
import { useTurn } from './movementTurn';

/** One person standing easily per muscle group. The paint is kept with the figure's id, so each group needs its own. */
const standing = Object.fromEntries(groupNames.map(group => {
  let id = 'point-' + group;
  // The id also picks who stands there. Keep it the same person, in shorts, whichever name is tapped.
  for (let n = 0; (personFor(id) !== 2 || castFor(id).name !== 'c') && n < 400; n++) id += n % 10;
  clips[id] = clips['calf-raise'];
  const item: MovementItem = { ...movementById['calf-raise'], id, family: 'legs', main: [...groups[group].muscles], also: [] };
  return [group, item];
})) as Record<Group, MovementItem>;
const front = 20, behind = 200;

/** Find a movement by pointing: turn the person, tap their body or a name, and that muscle shows. */
export function PointToMuscle({ start, see, close }: { start: Group | null; see(group: Group): void; close(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const { top } = useSafeAreaInsets();
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, close);
  const [group, setGroup] = useState<Group | null>(start);
  const [warm, setWarm] = useState(start ? 1 : 0);
  const { turn, face, handlers, onPressIn, wasDrag } = useTurn(start ? groups[start].face : front);
  const panel = useRef<View>(null), stage = useRef<View>(null);
  useSheetFocus(panel, () => setOpen(false));
  // Which side is showing, however the person was turned.
  const [side, setSide] = useState<'front' | 'back'>('front');
  useEffect(() => {
    const look = () => { const away = Math.abs(((turn.value - front) % 360 + 540) % 360 - 180); setSide(away > 90 ? 'back' : 'front'); };
    look();
    turn.watch.add(look);
    return () => { turn.watch.delete(look); };
  }, [turn]);
  const count = useMemo(() => group ? movements.filter(item => worksGroup(item, group)).length : 0, [group]);
  // Each group is its own figure, so let it arrive unpainted and then warm up.
  useEffect(() => {
    if (!group) return;
    const wait = setTimeout(() => setWarm(1), 30);
    return () => clearTimeout(wait);
  }, [group]);
  const choose = (next: Group) => {
    // Someone pointing at the body can usually see the spot already. Turn only when it is round the other side.
    const away = Math.abs(((groups[next].face - turn.value) % 360 + 540) % 360 - 180);
    if (away > 75) face(groups[next].face);
    if (next !== group) { setWarm(calm ? 1 : 0); setGroup(next); }
  };
  const pointed = (event: GestureResponderEvent) => {
    if (wasDrag(event)) return;
    const { pageX, pageY } = event.nativeEvent;
    stage.current?.measureInWindow((x, y, w, h) => {
      const area = areaAt(clipFor('calf-raise'), turn.value, pageX - x, pageY - y, w, h);
      if (area) choose(area);
    });
  };
  const name = (n: Group) => {
    const on = n === group;
    return <Tap key={n} label={n} state={{ selected: on }} onPress={() => choose(n)} testID={'muscle-' + n}>
      <View style={[l.name, { backgroundColor: on ? skin.sun : skin.quiet }]}><Words as="label" color={on ? onSun(skin) : skin.ink}>{n}</Words></View>
    </Tap>;
  };
  return <Animated.View ref={panel} role="dialog" accessibilityLabel="Point to a muscle" accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)} style={[l.point, fold(value, 'bottom', 0, 1, 90)]}>
    <Ground tone="deep">
      <View style={[l.fill, { paddingTop: Math.max(top, size.top), paddingBottom: size.bar }]}>
        <View style={l.pointHead}>
          <Words as="title" style={l.shrink}>Which muscle?</Words>
          <Round label="Close" icon="close" size={21} onPress={() => setOpen(false)} />
        </View>
        <View style={l.fill}>
          <View {...handlers} style={l.turns}>
            {/* The names beside the person do the same for a keyboard or a screen reader. */}
            <Pressable ref={stage} collapsable={false} tabIndex={-1} accessible={false} style={l.fill} onPressIn={onPressIn} onPress={pointed} testID="body">
              <Mover hero item={standing[group ?? 'Shoulders']} playing={false} phase={0} turn={turn} warm={group ? warm : 0}
                label={group ? `A person with the ${group.toLowerCase()} marked` : 'A person standing. Drag to turn them.'} />
            </Pressable>
          </View>
          <View pointerEvents="box-none" style={[l.side, l.sideLeft]}>{groupNames.slice(0, 4).map(name)}</View>
          <View pointerEvents="box-none" style={[l.side, l.sideRight]}>{groupNames.slice(4).map(name)}</View>
        </View>
        <View style={l.pointEnd}>
          <View style={l.pointLine}>
            <Words live style={l.fill}>{group ? count === 1 ? '1 movement for this' : `${count} movements for this` : 'Tap the body or a name.'}</Words>
            <Choice label="Which side" value={side} onChange={next => face(next === 'front' ? front : behind)} options={[{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back', say: 'The back of the body' }]} />
          </View>
          {group ? <Button label={count === 1 ? 'Show 1 movement' : `Show ${count} movements`} onPress={() => { see(group); setOpen(false); }} testID="muscle-see" />
            : <View style={l.say}><Words>Then you can see every movement for it.</Words></View>}
        </View>
      </View>
    </Ground>
  </Animated.View>;
}
