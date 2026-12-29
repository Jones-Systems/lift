import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { Button, Chip, Round, TextLink } from '../paper/controls';
import { fold, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { Toned, useSkin, Words } from '../theme';
import { l } from './library.tokens';
import { gearIcon, gearName, groupNames, levelName, noFilters, type Filters, type Have } from './libraryLayout';

const have: Have[] = ['none', 'dumbbells', 'bench', 'chair', 'wall', 'step'];
const levels = [1, 2, 3] as const;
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
  const toggleGear = (g: Have) => change({ ...filters, gear: gear.includes(g) ? gear.filter(x => x !== g) : [...gear, g] });
  const any = gear.length > 0 || !!level || muscles.length > 0 || filters.saved;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Close filters" tabIndex={-1} onPress={close} style={[l.cover, l.veil, { backgroundColor: skin.veil }]} />
    <View pointerEvents="box-none" style={l.dock}>
      <Animated.View ref={sheet} role="dialog" accessibilityLabel="Filters" accessibilityViewIsModal onAccessibilityEscape={close} style={[l.sheet, { backgroundColor: skin.page }, fold(value, 'bottom', 0, 1, 90)]}>
        <View style={l.sheetHead}><Words as="title">Filters</Words><Round label="Close" icon="close" size={21} onPress={close} /></View>
        <ScrollView style={l.shrink} showsVerticalScrollIndicator={false} contentContainerStyle={l.sheetBody}>
          <View style={l.part}><Words as="heading">What would you like to use?</Words></View>
          <View style={l.options}>{have.map(g => { const on = gear.includes(g);
            return <Chip key={g} label={gearName[g]} icon={on ? 'check' : g === 'none' ? undefined : gearIcon[g]} selected={on} onPress={() => toggleGear(g)} />; })}</View>
          <View style={l.part}><Words as="heading">Difficulty</Words><Ask topic="level" /></View>
          <View style={l.options}>{levels.map(n => <Chip key={n} label={levelName[n]} selected={level === n} onPress={() => change({ ...filters, level: level === n ? null : n })} />)}</View>
          <View style={l.part}><Words as="heading">Muscles</Words></View>
          <View style={l.options}>{groupNames.map(name => { const on = muscles.includes(name);
            return <Chip key={name} label={name} selected={on} onPress={() => change({ ...filters, muscles: on ? muscles.filter(x => x !== name) : [...muscles, name] })} />; })}</View>
          <View style={l.saved}><Chip label={`Only my favourites, ${saved}`} icon={filters.saved ? 'check' : 'heart'} selected={filters.saved} onPress={() => change({ ...filters, saved: !filters.saved })} /></View>
        </ScrollView>
        <View style={l.sheetEnd}>
          {count ? <Button label={count === 1 ? 'Show 1 movement' : `Show ${count} movements`} onPress={close} style={l.grow} testID="filter-done" />
            : <View style={[l.say, l.grow]}><Words live>Nothing matches these.</Words></View>}
          {any && <TextLink label="Clear all" onPress={() => change(noFilters)} />}
        </View>
      </Animated.View>
    </View>
  </>;
}
