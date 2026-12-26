import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { Ask } from '../ask/Ask';
import { Button, TextLink } from '../paper/controls';
import { Icon, type Glyph } from '../paper/Icon';
import { fold, Tap, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { useSkin, Words } from '../theme';
import { l } from './library.tokens';
import { gearIcon, gearName, levelName, type Have } from './libraryLayout';
import { Strip } from './libraryPaper';

const have: Have[] = ['none', 'dumbbells', 'bench', 'chair', 'wall', 'step'];

export function Option({ label, icon, on, color, onPress, flip, role = 'checkbox' }: {
  label: string; icon?: Glyph; on: boolean; color: string; onPress(): void; flip: boolean; role?: 'checkbox' | 'radio';
}) {
  const skin = useSkin();
  const ink = on ? skin.onAction : skin.ink;
  return <Tap label={label} role={role} state={{ checked: on }} onPress={onPress}>
    <View style={l.scrap}>
      <Strip shadow={!on} flip={flip} color={on ? skin.action : color} />
      {(icon || on) && <Icon name={on ? 'check' : icon ?? 'check'} color={ink} size={21} />}
      <Words as="label" color={ink}>{label}</Words>
    </View>
  </Tap>;
}

export type Filters = { gear: Have[]; level: 1 | 2 | 3 | null };
/** What you have and how hard, folded away until someone wants it. */
export function FilterPanel({ top, room, filters, change, count, done }: {
  top: number; /** The tallest it may be. */ room: number; filters: Filters; change(next: Filters): void; count: number; done(): void;
}) {
  const skin = useSkin();
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, done);
  const panel = useRef<View>(null);
  useSheetFocus(panel, () => setOpen(false));
  const { gear, level } = filters;
  const toggle = (g: Have) => change({ ...filters, gear: g === 'none' ? gear.includes('none') ? [] : ['none']
    : gear.includes(g) ? gear.filter(x => x !== g) : [...gear.filter(x => x !== 'none'), g] });
  const colors = [skin.papers.middle.pale, skin.papers.back.pale, skin.sunPale, skin.papers.hips.pale, skin.papers.chest.pale, skin.papers.arms.pale];
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Close filters" tabIndex={-1} onPress={() => setOpen(false)} style={[l.veil, { backgroundColor: skin.veil }]} />
    <Animated.View ref={panel} role="dialog" accessibilityLabel="Filters" accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)} style={[l.panel, { top, maxHeight: room, backgroundColor: skin.page }, fold(value, 'top')]}>
      <ScrollView style={l.shrink} showsVerticalScrollIndicator={false} contentContainerStyle={l.panelInner}>
        <Words as="heading">What have you got?</Words>
        <View style={l.options}>{have.map((g, i) => <Option key={g} label={gearName[g]} icon={g === 'none' ? undefined : gearIcon[g]} on={gear.includes(g)} color={colors[i]} flip={i % 2 === 0} onPress={() => toggle(g)} />)}</View>
        <View style={l.levelRow}><Words as="heading">How does it feel?</Words><Ask topic="level" /></View>
        <View style={l.options}>{([1, 2, 3] as const).map((n, i) => <Option key={n} label={levelName[n]} on={level === n} color={colors[i + 1]} flip={i % 2 === 0}
          onPress={() => change({ ...filters, level: level === n ? null : n })} />)}</View>
      </ScrollView>
      <View style={l.panelEnd}>
        <Button label={!count ? 'Nothing yet' : count === 1 ? 'Show 1 movement' : `Show ${count} movements`} onPress={() => setOpen(false)} style={l.grow} testID="filter-done" />
        {(gear.length > 0 || !!level) && <TextLink label="Clear" onPress={() => change({ gear: [], level: null })} />}
      </View>
    </Animated.View>
  </>;
}
