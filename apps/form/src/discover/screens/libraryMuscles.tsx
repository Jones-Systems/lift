import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MovementItem } from '../contract';
import { movementById, movements } from '../data/movements';
import { clipFor, clips } from '../figure/clips';
import { Mover } from '../figure/Mover';
import { personFor } from '../figure/people';
import { Button, Round } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { fold, Pinned, Tap, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { useCalm, useSkin, Words } from '../theme';
import { l, size, spots } from './library.tokens';
import { groupNames, groups, worksGroup, type Group } from './libraryLayout';
import { Strip } from './libraryPaper';
import { areaAt } from './libraryPoint';
import { useTurn } from './movementTurn';

/** One person standing easily per muscle group. The paint is kept with the figure's id, so each group needs its own. */
const standing = Object.fromEntries(groupNames.map(group => {
  let id = 'point-' + group;
  // A green shirt, so warm paint shows. The id also picks who stands there. Keep it the same person whichever name is tapped.
  for (let n = 0; personFor(id) !== 2; n++) id = `point-${group}-${n}`;
  clips[id] = clips['calf-raise'];
  const item: MovementItem = { ...movementById['calf-raise'], id, family: 'legs', main: [...groups[group].muscles], also: [] };
  return [group, item];
})) as Record<Group, MovementItem>;

/** Find a movement by pointing: turn the person, tap their body or a name, and that muscle lights up. */
export function PointToMuscle({ start, see, close }: { start: Group | null; see(group: Group): void; close(): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const { top } = useSafeAreaInsets();
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, close);
  const [group, setGroup] = useState<Group | null>(start);
  const [warm, setWarm] = useState(start ? 1 : 0);
  const { turn, face, handlers, onPressIn, wasDrag } = useTurn(start ? groups[start].face : 20);
  const panel = useRef<View>(null), stage = useRef<View>(null);
  useSheetFocus(panel, () => setOpen(false));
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
  return <Animated.View ref={panel} role="dialog" accessibilityLabel="Point to a muscle" accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)} style={[l.point, { backgroundColor: skin.papers.back.pale, paddingTop: Math.max(top, size.top), paddingBottom: size.bar }, fold(value, 'top')]}>
    <View style={l.pointHead}>
      <Words as="title" style={l.fill}>Point to a muscle</Words>
      <Round label="Close" icon="close" color={skin.page} size={21} onPress={() => setOpen(false)} />
    </View>
    <View style={l.fill}>
      <Cutout shape="pebble" color={skin.papers.back.sheet} style={l.pointShape} />
      <View {...handlers} style={l.turns}>
        {/* The names around the person do the same for a keyboard or a screen reader. */}
        <Pressable ref={stage} collapsable={false} tabIndex={-1} accessible={false} style={l.fill} onPressIn={onPressIn} onPress={pointed} testID="body">
          <Mover hero item={standing[group ?? 'Shoulders']} playing={false} phase={0} turn={turn} warm={group ? warm : 0}
            label={group ? `A person with the ${group.toLowerCase()} lit up` : 'A person standing. Drag to turn them.'} />
        </Pressable>
      </View>
      {groupNames.map((name, i) => <View key={name} style={[l.pointName, spots[name]]}>
        <Pinned tilt={i % 2 ? 2 : -2} delay={i * 35}><Tap label={name} state={{ selected: name === group }} onPress={() => choose(name)} testID={'muscle-' + name}>
          <View style={l.scrap}><Strip shadow flip={i % 2 === 0} color={name === group ? skin.action : skin.page} />
            <Words as="label" color={name === group ? skin.onAction : skin.ink}>{name}</Words></View>
        </Tap></Pinned>
      </View>)}
    </View>
    <View style={l.pointEnd}>
      <View style={l.pointLine}><Words live>{group ? `${count === 1 ? 'One movement works' : `${count} movements work`} your ${group.toLowerCase()} most.` : 'Tap the body or a name. Drag to turn.'}</Words></View>
      <Button label={group ? count === 1 ? 'See it' : `See all ${count}` : 'Pick a muscle first'} disabled={!group} onPress={() => { if (group) { see(group); setOpen(false); } }} testID="muscle-see" />
    </View>
  </Animated.View>;
}
