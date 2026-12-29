import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { Choice } from '../paper/Choice';
import { Button, Chip, Round, TextLink } from '../paper/controls';
import { fold, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { Toned, useSkin, Words } from '../theme';
import { l } from './library.tokens';
import { gearIcon, gearName, groupNames, levelName, noFilters, type Filters, type Have } from './libraryLayout';

const have: Have[] = ['none', 'dumbbells', 'bench', 'chair', 'wall', 'step'];
type Props = { filters: Filters; change(next: Filters): void; /** How many match, live. */ count: number; saved: number; done(): void };

/** What you have, how hard, which muscles. The list behind changes as you tap, and the button says how many are left. */
export function FilterSheet(props: Props) {
  return <Toned tone="light"><Sheet {...props} /></Toned>;
}
function Sheet({ filters, change, count, saved, done }: Props) {
  const skin = useSkin();
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, done);
  const sheet = useRef<View>(null);
  const close = () => setOpen(false);
  useSheetFocus(sheet, close);
  const { gear, level, muscles } = filters;
  const toggleGear = (g: Have) => change({ ...filters, gear: g === 'none' ? gear.includes('none') ? [] : ['none']
    : gear.includes(g) ? gear.filter(x => x !== g) : [...gear.filter(x => x !== 'none'), g] });
  const any = gear.length > 0 || !!level || muscles.length > 0 || filters.saved;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Close filters" tabIndex={-1} onPress={close} style={[l.cover, l.veil, { backgroundColor: skin.veil }]} />
    <View pointerEvents="box-none" style={l.dock}>
      <Animated.View ref={sheet} role="dialog" accessibilityLabel="Filters" accessibilityViewIsModal onAccessibilityEscape={close} style={[l.sheet, { backgroundColor: skin.page }, fold(value, 'bottom', 0, 1, 90)]}>
        <View style={l.sheetHead}><Words as="title">Filters</Words><Round label="Close" icon="close" size={21} onPress={close} /></View>
        <ScrollView style={l.shrink} showsVerticalScrollIndicator={false} contentContainerStyle={l.sheetBody}>
          <View style={l.part}><Words as="heading">What do you have?</Words></View>
          <View style={l.options}>{have.map(g => { const on = gear.includes(g);
            return <Chip key={g} label={gearName[g]} icon={on ? 'check' : g === 'none' ? undefined : gearIcon[g]} selected={on} onPress={() => toggleGear(g)} />; })}</View>
          <View style={l.part}><Words as="heading">Difficulty</Words><Ask topic="level" /></View>
          <Choice fill label="Difficulty" value={level ?? 0} onChange={next => change({ ...filters, level: next === 0 ? null : next })}
            options={[{ id: 0, label: 'Any', say: 'Any difficulty' }, ...([1, 2, 3] as const).map(n => ({ id: n, label: levelName[n] }))]} />
          <View style={l.part}><Words as="heading">Muscles</Words></View>
          <View style={l.options}>{groupNames.map(name => { const on = muscles.includes(name);
            return <Chip key={name} label={name} selected={on} onPress={() => change({ ...filters, muscles: on ? muscles.filter(x => x !== name) : [...muscles, name] })} />; })}</View>
          <View style={l.saved}><Chip label={`Only my favourites, ${saved}`} icon={filters.saved ? 'check' : 'heart'} selected={filters.saved} onPress={() => change({ ...filters, saved: !filters.saved })} /></View>
        </ScrollView>
        <View style={l.sheetEnd}>
          <Button label={!count ? 'Nothing matches yet' : count === 1 ? 'Show 1 movement' : `Show ${count} movements`} disabled={!count} onPress={close} style={l.grow} testID="filter-done" />
          {any && <TextLink label="Clear all" onPress={() => change(noFilters)} />}
        </View>
      </Animated.View>
    </View>
  </>;
}
