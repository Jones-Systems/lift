// The choices that need more room than a button: which muscle, how hard, and the order of the list.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import type { Level, LibraryChoiceName, LibraryHost, LibraryKeep, Muscle } from './contract';
import { extremeCare, levelMeans, levelName, levels } from './data/levels';
import { movementById } from './data/movements';
import { muscles } from './data/muscles';
import { Mover } from './figure/Mover';
import { find } from './find';
import { k, space } from './library.tokens';
import { Icon } from './icons';
import { useLook } from './look';
import { Button, LevelBars, Pill, Sheet, Tap } from './parts';
import { change, usePlace } from './place';
import { spotOf, useTurn } from './useTurn';

export const sortName: Record<LibraryKeep['sort'], string> = { area: 'Body part', level: 'How hard', name: 'Name' };
export const choiceTitle: Record<LibraryChoiceName, string> = { muscle: 'Which muscle?', level: 'How hard', sort: 'Sort by' };
const movementsWord = (n: number) => `${n} ${n === 1 ? 'movement' : 'movements'}`;

function Choice({ label, detail, on, onPress, mark, testID }: { label: string; detail?: string; on: boolean; onPress(): void; mark?: React.ReactNode; testID?: string }) {
  const look = useLook();
  return <Tap role="radio" checked={on} label={detail ? `${label}. ${detail}` : label} onPress={onPress} testID={testID} style={[s.choice, { borderColor: on ? look.ink : look.line }]}>
    {mark ? <View style={s.mark}>{mark}</View> : null}
    <View style={s.fill}><Txt role="bodyStrong" style={{ color: look.ink }}>{label}</Txt>{detail ? <Txt role="meta" style={{ color: look.soft }}>{detail}</Txt> : null}</View>
    {on ? <Icon name="check" color={look.ink} /> : null}
  </Tap>;
}

function SortSheet({ host, value, choose, close }: { host: LibraryHost; value: LibraryKeep['sort']; choose(sort: LibraryKeep['sort']): void; close(): void }) {
  return <Sheet title={choiceTitle.sort} inside={!!host.choose} calm={host.calm} bottom={host.insets.bottom} close={close}><View style={s.list} accessibilityRole="radiogroup" accessibilityLabel="Sort by">{(['area', 'level', 'name'] as const).map(sort => <Choice key={sort} label={sortName[sort]} on={value === sort} onPress={() => choose(sort)} testID={`sort-${sort}`} />)}</View></Sheet>;
}

function LevelSheet({ host, value, countFor, choose, close }: { host: LibraryHost; value: Level | null; countFor(level: Level | null): number; choose(level: Level | null): void; close(): void }) {
  const look = useLook(), { limits } = host.keep;
  return <Sheet title={choiceTitle.level} inside={!!host.choose} calm={host.calm} bottom={host.insets.bottom} close={close} footer={<Button label={`Show ${movementsWord(countFor(value))}`} onPress={close} testID="level-done" />}>
    <View style={s.list} accessibilityRole="radiogroup" accessibilityLabel="How hard">
      <Choice label="Any" detail="Gentle to Extreme, gentlest first" on={!value} onPress={() => choose(null)} testID="level-any" />
      {levels.filter(level => !limits || level < 4).map(level => <Choice key={level} mark={<LevelBars level={level} />} label={`${levelName[level]} (${countFor(level)})`} detail={levelMeans[level]} on={value === level} onPress={() => choose(level)} testID={`level-${level}`} />)}
    </View>
    {value === 4 ? <Txt role="body" style={[s.care, { color: look.ink, backgroundColor: look.quiet }]} testID="extreme-care">{extremeCare}</Txt> : null}
    <Tap role="switch" checked={limits} label="Leave out Extreme movements" onPress={() => { if (!limits && value === 4) choose(null); host.setKeep({ limits: !limits }); }} testID="limits" style={s.switch}>
      <View style={[s.check, { borderColor: look.ink, backgroundColor: limits ? look.ink : look.page }]}>{limits ? <Icon name="check" size={k.iconSmall} color={look.page} /> : null}</View>
      <View style={s.fill}><Txt role="bodyStrong" style={{ color: look.ink }}>Leave out Extreme movements</Txt><Txt role="meta" style={{ color: look.soft }}>For anyone who finds some movements hard, or was told to avoid some.</Txt></View>
    </Tap>
  </Sheet>;
}

const standing = movementById['calf-raise'];
/** From the front and from behind, in degrees from the clip's own view. */
const FRONT = 42, BEHIND = -118;
const order: Muscle[] = ['shoulders', 'chest', 'front-arms', 'back-arms', 'forearms', 'middle', 'upper-back', 'lower-back', 'glutes', 'front-thighs', 'back-thighs', 'calves'];
const behind = new Set<Muscle>(['upper-back', 'lower-back', 'glutes', 'back-thighs', 'calves', 'back-arms']);

/** Choose by pointing at the body, or by its everyday name. */
function MuscleSheet({ host, value, countFor, choose, close }: { host: LibraryHost; value: Muscle | null; countFor(muscle: Muscle | null): number; choose(muscle: Muscle | null): void; close(): void }) {
  const look = useLook(), { height } = useWindowDimensions(), [muscle, setMuscle] = useState(value), [back, setBack] = useState(value ? behind.has(value) : false);
  const turning = useTurn(host.calm, undefined, back ? BEHIND : FRONT), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null);
  const face = (to: boolean) => { setBack(to); turning.face(to ? BEHIND : FRONT); };
  const set = (next: Muscle) => { setMuscle(next); if (behind.has(next) !== back) face(behind.has(next)); };
  return <Sheet title={choiceTitle.muscle} inside={!!host.choose} calm={host.calm} bottom={host.insets.bottom} close={close} footer={<Button label={muscle ? `Show ${movementsWord(countFor(muscle))}` : 'Show every muscle'} onPress={() => choose(muscle)} testID="muscle-done" />}>
    <Txt role="body" style={{ color: look.soft }}>Tap the body, or tap a name below.</Txt>
    <View style={[s.figure, { height: Math.min(k.hero, k.picker) * Math.min(height, 874) * 0.8, borderColor: look.line }]} {...turning.handlers}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPressIn={turning.onPressIn} testID="point"
        onPress={event => { if (turning.wasDrag(event)) return; const hit = pick.current?.(...spotOf(event)); if (hit) setMuscle(hit); }}>
        <Mover hero item={standing} playing={false} phase={0} turn={turning.turn} warm={muscle ? 1 : 0} heat={look.heat} focus={muscle} pick={pick} label="A person standing" />
      </Pressable>
      <View style={s.sides}>{[false, true].map(side => <Pill key={String(side)} label={side ? 'Back' : 'Front'} on={back === side} onPress={() => face(side)} testID={side ? 'from-behind' : 'from-front'} />)}</View>
    </View>
    <View style={s.named} accessibilityLiveRegion="polite">{muscle
      ? <><Txt role="bodyStrong" style={{ color: look.ink }}>{muscles[muscle].name}<Txt role="meta" style={{ color: look.soft }}>{`  ${muscles[muscle].proper}`}</Txt></Txt><Txt role="meta" style={{ color: look.soft }}>{muscles[muscle].daily}</Txt></>
      : <Txt role="meta" style={{ color: look.soft }}>A muscle lights up when you choose it.</Txt>}</View>
    <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Muscle">
      {order.map(one => <Pill key={one} label={muscles[one].short} on={muscle === one} onPress={() => set(one)} testID={`muscle-${one}`} />)}
      {muscle ? <Pill role="button" label="Any muscle" on={false} onPress={() => setMuscle(null)} testID="muscle-any" /> : null}
    </View>
  </Sheet>;
}

/** One of the library's choices, wherever it is shown. It changes the library directly. */
export function LibraryChoice({ host, what, done }: { host: LibraryHost; what: LibraryChoiceName; done(): void }) {
  const { filters, favorites } = usePlace(), { keep } = host;
  if (what === 'sort') return <SortSheet host={host} value={keep.sort} choose={sort => { host.setKeep({ sort }); done(); }} close={done} />;
  if (what === 'level') return <LevelSheet host={host} value={filters.level} countFor={level => find({ ...filters, level }, favorites, keep).length} choose={level => change({ level })} close={done} />;
  return <MuscleSheet host={host} value={filters.muscle} countFor={muscle => find({ ...filters, muscle }, favorites, keep).length} choose={muscle => { change({ muscle }); done(); }} close={done} />;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, list: { gap: space.s8 }, choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.button, borderWidth: k.stroke, borderRadius: k.field, paddingHorizontal: space.s16, paddingVertical: space.s8 }, mark: { width: k.number },
  care: { borderRadius: k.field, padding: space.s16 }, switch: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s12 }, check: { width: k.number, height: k.number, borderRadius: space.s8, borderWidth: k.stroke, alignItems: 'center', justifyContent: 'center' },
  figure: { borderRadius: k.panel, borderWidth: k.stroke, overflow: 'hidden' }, sides: { position: 'absolute', left: space.s8, top: space.s8, gap: space.s8 }, named: { minHeight: k.button }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
});
