// A picture of one workout for outside Form: pick a picture, choose what is on it, then see where it could go.
// Shown only. Nothing is ever posted, sent, saved or uploaded, and a photo never leaves the page.
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Action, Back, DockEdge, Pair, useScrollEdge } from '../../kit';
import { s } from '../../groups/ui';
import { usePressGuard } from '../../usePressGuard';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useRoom } from './DirectoryFrame';
import { HorizonTabs } from './HorizonTabs';
import { Words } from './lettering';
import type { Alias, SharedWorkout } from './model';
import { out } from './outside.tokens';
import { Contents, Details, Picks } from './OutsideDetails';
import { OutsideGlyph } from './OutsideGlyph';
import { offered, shownOf, type Choices, type Detail, type Look, type Place, type Shape } from './OutsideModel';
import { useOwnPhoto } from './OutsideOwnPhoto';
import { SendStage, Ways, type Way } from './OutsideSend';
import { Stage } from './OutsideStage';
import type { Common } from './shared';

/** Where a review link can open this page. A person always starts at the beginning. */
export type OutsideStart = 'photo' | 'top' | 'sticker' | 'list' | 'square' | 'more' | 'list-more' | 'send' | 'text';
type Step = 'look' | 'details' | 'send';
const { page } = out;
const sample = 'First one back. It felt good.';
const starts: Record<OutsideStart, Partial<Choices> & { step?: Step; way?: Way }> = {
  photo: { look: 'photo' }, top: { look: 'photo', place: 'top' }, sticker: { look: 'photo', place: 'sticker' }, list: { look: 'list' }, square: { shape: 'square' },
  more: { step: 'details', on: ['weights', 'minutes', 'name'], words: sample },
  'list-more': { step: 'details', look: 'list', on: ['reps', 'weights', 'minutes', 'day'] },
  send: { step: 'send' }, text: { step: 'send', way: 'messages', shape: 'square' },
};
const tabs = [{ id: 'sunrise', label: 'Sunrise' }, { id: 'photo', label: 'Photo' }, { id: 'list', label: 'List' }] as const;
const shapes = [{ id: 'tall', label: 'Tall, for a story' }, { id: 'square', label: 'Square, for a message' }] as const;
const places = [{ id: 'bottom', label: 'Words at the bottom' }, { id: 'top', label: 'Words at the top' }, { id: 'sticker', label: 'See-through sticker' }] as const;
const told: Record<Exclude<Look, 'photo'>, string> = { sunrise: 'One ray for every set you did.', list: 'Everything you did, in order.' };
const titles: Record<Step, string> = { look: 'Outside Form', details: 'What’s on it', send: 'Where to?' };

export function OutsideShare({ theme, workout, day, name, start, back }: Common & {
  workout: SharedWorkout; name?: Alias;
  /** When it was done, if that is known. */
  day?: number; start?: OutsideStart; back(): void;
}) {
  const { gutter, narrow, large, short } = useRoom();
  const guard = usePressGuard();
  useState(() => guard.take());
  const [{ step: first = 'look', way: toward, ...begin }] = useState(() => start ? starts[start] : {});
  const [choices, setChoices] = useState<Choices>({ look: 'sunrise', shape: 'tall', place: 'bottom', on: [], words: '', name: name ?? '', ...begin });
  const [step, go] = useState<Step>(first);
  const [way, setWay] = useState<Way | undefined>(toward);
  const own = useOwnPhoto();
  const edge = useScrollEdge(step);
  const change = (next: Partial<Choices>) => setChoices(old => ({ ...old, ...next }));
  const may = useMemo(() => offered(workout, day), [workout, day]);
  const { look, shape, place } = choices;
  const shown = (which: Look) => shownOf(workout, day, { ...choices, look: which });
  const now = shown(look);
  const flip = (detail: Detail, on: boolean) => change({ on: on ? [...choices.on, detail] : choices.on.filter(item => item !== detail) });
  const press = (act: () => void) => () => { if (guard.take()) act(); };
  const away = step === 'look' ? back : () => { setWay(undefined); go('look'); };

  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} testID="share-outside">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden>
          <Defs><LinearGradient id="outside-stage" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} /><Stop offset="0.16" stopColor={out.color.stage} /><Stop offset="0.5" stopColor={out.color.stage} /><Stop offset="0.72" stopColor={theme.paper} />
          </LinearGradient></Defs>
          <Rect width={10} height={10} fill="url(#outside-stage)" />
        </Svg>
      </View>
      <View style={[styles.bar, { paddingHorizontal: gutter }]}>
        <View style={styles.side}><Back theme={theme} onPress={away} /></View>
        {!narrow && !large && <Words theme={theme} role="title" style={styles.title}>{titles[step]}</Words>}
        {step === 'send' ? <View style={styles.side} /> : <Picks<Shape> theme={theme} label="Shape of the picture" items={shapes} selected={shape} choose={next => change({ shape: next })} />}
      </View>
      <View style={{ flexGrow: 1, flexShrink: 0, flexBasis: step === 'details' ? short || large ? page.stageShort : page.stageDetails : short ? page.stageTight : page.stage }}>
        {step === 'send' ? <SendStage theme={theme} way={way} look={look} shape={shape} place={place} shown={now} photo={own.photo} />
          : <Stage theme={theme} look={look} choose={next => change({ look: next })} shape={shape} place={place} shown={shown} photo={own.photo} />}
      </View>
      <ScrollView key={step} style={styles.controls} keyboardShouldPersistTaps="handled" {...edge.scrollProps}>
        <View style={[styles.stack, { paddingHorizontal: gutter }]}>
          {step === 'look' && (
            <>
              <HorizonTabs<Look> theme={theme} items={tabs} selected={look} select={next => change({ look: next })} panel="outside" />
              <View style={[styles.about, (short || large) && look !== 'photo' && styles.close]}>
                {look === 'photo' ? (
                  <>
                    <Picks<Place> theme={theme} label="Where the workout sits on the photo" items={places} selected={place} choose={next => change({ place: next })} />
                    {own.able ? (
                      <PressFeedback accessibilityLabel={own.photo ? 'Change your photo. It stays on this device.' : 'Use your own photo. It stays on this device.'} onPress={own.pick} style={[styles.pick, { backgroundColor: theme.soft }]}>
                        <OutsideGlyph name="photo" size={22} color={theme.action} />
                        <Words theme={theme} role="strong" color={theme.action} style={styles.pickText}>{own.photo ? 'Change photo' : narrow ? 'My photo' : 'Use my photo'}</Words>
                      </PressFeedback>
                    ) : <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>A drawn sample, where your photo goes.</Words>}
                  </>
                ) : !large && <Words theme={theme} style={styles.told}>{told[look]}</Words>}
              </View>
            </>
          )}
          {step === 'details' && <Details theme={theme} may={may} on={choices.on} flip={flip} words={choices.words} setWords={words => change({ words })} name={choices.name} setName={next => change({ name: next })} />}
          {step === 'send' && <Ways theme={theme} way={way} choose={next => setWay(way === next ? undefined : next)} />}
          <Contents theme={theme} shown={now} may={may} steady={step === 'details'} />
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingHorizontal: gutter, backgroundColor: theme.paper }]}>
        <DockEdge theme={theme} beneath={edge.beneath} />
        {step === 'look' ? (
          <Pair stacked={large}>
            <Action theme={theme} kind="tonal" label="Add details" onPress={press(() => go('details'))} fill={!large} testID="outside-details" />
            <Action theme={theme} label="Next" onPress={press(() => go('send'))} fill={!large} testID="outside-next" />
          </Pair>
        ) : step === 'details' ? <Action theme={theme} label="Done" onPress={press(() => go('look'))} testID="outside-done" />
          : <Action theme={theme} kind="tonal" label="Change the picture" onPress={press(() => { setWay(undefined); go('look'); })} testID="outside-change" />}
        {step === 'look' && !short && (
          <View style={styles.world}>
            <OutsideGlyph name="world" size={18} color={theme.muted} />
            <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>Anyone can see it, even outside your groups.</Words>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: page.bar, gap: page.gapSmall },
  side: { minWidth: page.side },
  title: { fontSize: page.title, lineHeight: page.titleLead, flexShrink: 1 },
  controls: { flexGrow: 0, flexShrink: 1 },
  stack: { gap: page.gapRow, paddingBottom: page.gapSmall },
  about: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: page.gapSmall, minHeight: page.row },
  close: { minHeight: 0 },
  told: { flexShrink: 1, flexGrow: 1, textAlign: 'center' },
  pick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: page.gapSmall, minHeight: page.icon, borderRadius: page.pill, paddingHorizontal: page.pad, flexShrink: 1 },
  pickText: { flexShrink: 1 },
  dock: { paddingTop: page.gapSmall, paddingBottom: page.gapRow, gap: page.gapSmall },
  world: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: page.gapSmall },
});
