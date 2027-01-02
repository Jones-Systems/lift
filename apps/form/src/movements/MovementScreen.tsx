import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { LibraryHost, MovementItem } from './contract';
import { extremeCare, levelMeans } from './data/levels';
import { movementById } from './data/movements';
import { bodyCredit, figureCredit } from './figure/body/credits';
import { gearLine } from './find';
import { Hero } from './Hero';
import { k, space } from './library.tokens';
import { useLook } from './look';
import { PathLine } from './PathLine';
import { AreaTag, Button, IconButton, LevelTag, TextButton } from './parts';
import { Works } from './Works';

const amount = ({ start, perSide, loadLabel }: MovementItem) =>
  `${start.sets} sets of ${start.seconds ? `${start.seconds} seconds` : start.reps}${perSide ? ' on each side' : ''}${loadLabel === 'Bodyweight' ? '' : `. Weight: ${loadLabel.toLowerCase()}`}`;

export function MovementScreen({ host, id }: { host: LibraryHost; id: string }) {
  const item = movementById[id];
  // A new movement is a new page: it starts at the top, with nothing chosen.
  return item ? <Page key={id} host={host} item={item} /> : <Missing host={host} />;
}

function Page({ host, item }: { host: LibraryHost; item: MovementItem }) {
  const { keep, setKeep, insets, calm } = host, look = useLook(), { height } = useWindowDimensions(), scroll = useRef<ScrollView>(null), works = useRef<View>(null), ground = useRef<View>(null);
  const planned = host.today.includes(item.id), favorite = keep.favorites.includes(item.id), [undo, setUndo] = useState<(() => void) | null>(null), [muscles, setMuscles] = useState(false);
  const clear = insets.corner ? { paddingRight: insets.corner + space.s16 } : null;
  const reason = host.cannotAdd?.(item.id);
  const h = Math.round(Math.max(k.heroLeast, Math.min(k.heroMost, (Math.min(height, 956) - insets.bottom) * k.hero)));
  const toWorks = () => { if (works.current && ground.current) works.current.measureLayout(ground.current, (_x, y) => scroll.current?.scrollTo({ y: y - space.s8, animated: !calm }), () => {}); };
  useEffect(() => { if (!planned) setUndo(null); }, [planned]);
  return <View style={[s.screen, { backgroundColor: look.page, paddingTop: insets.top }]} testID={`movement-${item.id}`}>
    <View style={s.bar}>
      <IconButton icon="back" label={host.during ? 'Back to your set' : 'Back'} onPress={host.back} testID="movement-back" />
      <View style={s.fill}>{host.during ? <Txt role="bodyStrong" style={{ color: look.ink }}>Back to your set</Txt> : null}</View>
      <IconButton icon="heart" bare filled={favorite} on={favorite} label={favorite ? 'Remove from favorites' : 'Add to favorites'} testID="favorite"
        onPress={() => setKeep({ favorites: favorite ? keep.favorites.filter(x => x !== item.id) : [...keep.favorites, item.id] })} />
    </View>
    <ScrollView ref={scroll} style={s.fill} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + space.s32 }}>
      <View ref={ground} collapsable={false}>
        <Hero item={item} height={h} calm={calm} showing={host.showing !== false} muscles={muscles} setMuscles={setMuscles} />
        <View style={s.body}>
          <Txt role="exerciseTitle" accessibilityRole="header" style={{ color: look.ink }}>{item.name}</Txt>
          <Txt role="body" style={{ color: look.soft }}>{item.everyday}</Txt>
          <View style={s.facts}><AreaTag area={item.family} /><LevelTag level={item.level} strong /><Txt role="bodyStrong" style={{ color: look.ink }}>{gearLine(item.gear)}</Txt></View>
          <Txt role="meta" style={{ color: look.soft }} testID="level-means">{levelMeans[item.level]}</Txt>
          {item.level === 4 ? <View style={[s.care, { backgroundColor: look.quiet }, clear]} testID="extreme-care"><Txt role="body" style={{ color: look.ink }}>{extremeCare}</Txt>{item.easier && !host.said?.(item.easier.id)?.never ? <TextButton label={`See the step before: ${movementById[item.easier.id].name}`} icon="next" onPress={() => host.openMovement(item.easier!.id)} /> : null}</View> : null}

          {host.during ? null : planned
            ? <View style={[s.added, { backgroundColor: look.quiet }]} accessibilityLiveRegion="polite" testID="in-workout"><Txt role="bodyStrong" style={{ color: look.ink }}>It is in today’s workout.</Txt>
              <View style={s.links}><TextButton label="See the workout" onPress={host.openWorkout} testID="see-workout" />{undo ? <TextButton label="Undo" onPress={() => { undo(); setUndo(null); }} testID="undo-add" /> : null}</View></View>
            : host.add && !reason ? <Button label="Add to today’s workout" icon="plus" onPress={() => { const back = host.add?.(item.id); setUndo(() => back ?? null); }} testID="add" />
              : reason ? <Txt role="body" style={[s.care, { color: look.ink, backgroundColor: look.quiet }, clear]} testID="cannot-add">{reason}</Txt> : null}

          <Title text="How to do it" />
          {item.steps.map((step, i) => <View key={step} style={s.step}>
            <View style={[s.number, { backgroundColor: look.areas[item.family] }]}><Txt role="bodyStrong" maxFontSizeMultiplier={1} style={{ color: look.ink }}>{String(i + 1)}</Txt></View>
            <Txt role="body" style={[s.fill, { color: look.ink }]}>{step}</Txt></View>)}
          <Txt role="meta" style={{ color: look.soft }}>{`A usual start: ${amount(item)}.`}</Txt>
          <Txt role="bodyStrong" style={[s.small, { color: look.ink }]}>Keep in mind</Txt>
          {(host.cues?.(item.id) ?? item.cues).map(cue => <View key={cue} style={s.cue}><View style={[s.dot, { backgroundColor: look.ink }]} /><Txt role="body" style={[s.fill, { color: look.ink }]}>{cue}</Txt></View>)}
          {host.editCues ? <TextButton label="Change these words" onPress={() => host.editCues?.(item.id)} testID="edit-cues" /> : null}
          <View style={[s.care, { backgroundColor: look.quiet }]}><Txt role="body" style={{ color: look.ink }}>{item.care}</Txt></View>

          <View ref={works} collapsable={false}><Title text="What it works" /></View>
          <Works item={item} calm={calm} reveal={toWorks} />

          <Title text="Easier and harder" />
          <PathLine item={item} host={host} />
          {host.own ? <View style={s.own}>{host.own(item.id)}</View> : null}
          <Txt role="caption" style={[s.credit, { color: look.soft }]}>{`The level, the steps and the muscle details have not been checked by a trainer or a clinician yet. ${bodyCredit}. ${figureCredit}.`}</Txt>
        </View>
      </View>
    </ScrollView>
  </View>;
}
function Title({ text }: { text: string }) { const look = useLook(); return <Txt role="sectionTitle" accessibilityRole="header" style={[s.title, { color: look.ink }]}>{text}</Txt>; }
function Missing({ host }: { host: LibraryHost }) {
  const look = useLook();
  return <View style={[s.screen, s.body, { backgroundColor: look.page, paddingTop: host.insets.top + space.s24 }]}><Txt role="sectionTitle" style={{ color: look.ink }}>This movement is not in the library.</Txt><Button label="Go back" onPress={host.back} /></View>;
}

const s = StyleSheet.create({
  screen: { flex: 1 }, fill: { flex: 1 }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: k.gutter }, body: { paddingHorizontal: k.gutter, gap: space.s8 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s20, rowGap: space.s4, marginTop: space.s8 }, title: { marginTop: space.s24 }, small: { marginTop: space.s8 },
  added: { borderRadius: k.field, paddingHorizontal: space.s16, paddingTop: space.s12 }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, care: { borderRadius: k.field, paddingHorizontal: space.s16, paddingVertical: space.s12 },
  step: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s2 }, number: { width: k.number, height: k.number, borderRadius: k.radius, alignItems: 'center', justifyContent: 'center' },
  cue: { flexDirection: 'row', gap: space.s12 }, dot: { width: space.s4, height: space.s4, borderRadius: space.s2, marginTop: space.s12 }, credit: { marginTop: space.s24 }, own: { marginTop: space.s24 },
});
