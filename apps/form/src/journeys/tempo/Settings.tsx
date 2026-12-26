import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import { knob, restBand as b, settingsKit as t } from './settings.tokens';
import { useStage } from './stage';
import { useExtras } from './store';
import { color, s, spring } from './tokens';
import { tone, weekBand } from './today.tokens';
import { chosenState, Rider, Stretch, usePluck } from './todayBand';
import { Quiet } from './todayHero';
import { CircleButton, Page, T, useLayout } from './ui';

/** The whole row is the switch. Its knob stretches across before it settles. */
function Toggle({ label, detail, icon, value, onChange }: {
  label: string; detail: string;
  /** Drawn as letters when no symbol is given. */ icon?: SymbolName; value: boolean; onChange(next: boolean): void;
}) {
  const quiet = useReduceMotion();
  const head = useSharedValue(Number(value)), tail = useSharedValue(Number(value));
  useEffect(() => {
    head.value = quiet ? Number(value) : withSpring(Number(value), spring.press);
    tail.value = quiet ? Number(value) : withSpring(Number(value), spring.settle);
  }, [head, quiet, tail, value]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: knob.travel * (head.value + tail.value) / 2 },
    { scaleX: 1 + Math.abs(head.value - tail.value) * knob.stretch }] }));
  const filled = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, head.value)) }));
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ checked: value }} aria-checked={value}
    onPress={() => onChange(!value)} style={({ pressed }) => [t.toggle, pressed && s.pressed]}>
    <View style={[t.icon, value && t.iconOn]}>{icon ? <Icon name={icon} size={22} /> : <T kind="action" maxFontSizeMultiplier={1}>Aa</T>}</View>
    <View style={t.toggleText}>
      <T kind="action">{label}</T>
      <T kind="detail" style={s.muted}>{detail}</T>
    </View>
    <View style={t.track}><Animated.View style={[t.trackOn, filled]} /><Animated.View style={[t.knob, moving]} /></View>
  </Pressable>;
}

const rests = [30, 45, 60, 90, 120];
/** Rest length as stops along a band. The band is held at the one you choose. */
function RestStops({ value, choose }: { value: number; choose(seconds: number): void }) {
  const { width } = useLayout();
  const wide = width - 2 * weekBand.gutter, column = wide / rests.length;
  const at = (i: number) => column * (i + 0.5);
  const on = rests.indexOf(value);
  const pluck = usePluck(at(Math.max(0, on)), column * b.spread);
  const ends = { from: b.inset, to: wide - b.inset };
  return <View style={t.rest}>
    <Svg width={wide} height={b.height} style={{ position: 'absolute' }} accessible={false}>
      <Stretch pluck={pluck} {...ends} base={b.base + b.lip} thick={b.thick} tint={tone.waterEdge} index={-1} />
      <Stretch pluck={pluck} {...ends} base={b.base} thick={b.thick} tint={color.ice} index={-1} />
    </Svg>
    <View style={t.stops}>{rests.map((seconds, i) => {
      const chosen = i === on;
      return <Pressable key={seconds} accessibilityRole="button" accessibilityLabel={seconds + ' s'} {...chosenState(chosen)}
        onPress={() => choose(seconds)} style={t.stop}>
        <Rider pluck={pluck} x={at(i)} style={t.stopBox}>
          <View style={chosen && t.stopOn}><T kind={chosen ? 'action' : 'label'} maxFontSizeMultiplier={1.2} style={chosen && s.white}>{seconds} s</T></View>
        </Rider>
      </Pressable>;
    })}</View>
  </View>;
}

function Tile({ label, detail, icon, sun, onPress }: { label: string; detail: string; icon: SymbolName; sun?: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={[t.link, sun ? t.linkSun : t.linkWater]}>
    <Icon name={icon} size={26} tint={sun ? color.limeInk : color.action} />
    <View><T kind="action">{label}</T><T kind="small" style={s.muted}>{detail}</T></View>
  </Squeeze>;
}

export function Settings({ j }: { j: Journey }) {
  const { data } = j;
  const { prefs, updatePrefs, sample } = data;
  const stage = useStage();
  const extras = useExtras();
  const [asking, ask] = useState(false);
  const units = [['lb', 'Pounds'], ['kg', 'Kilograms']] as const;
  const wipe = () => {
    if (data.locked || !sample) return;
    extras.clear();
    sample.reset();
  };
  return <Page id="tempo-settings">
    <View style={t.bar}>
      <CircleButton icon="back" label="Back" onPress={j.back} />
      <T kind="title" testID="heading" accessibilityRole="header" style={s.shrink}>Settings</T>
    </View>

    <Arrive style={t.units}>
      {units.map(([unit, label]) => {
        const on = prefs.unit === unit;
        return <Squeeze key={unit} accessibilityRole="button" accessibilityLabel={label} {...chosenState(on)}
          onPress={() => updatePrefs({ unit })} style={[t.unit, on && t.unitOn]}>
          <T kind="title" style={on ? null : s.muted}>{unit}</T>
          <T kind="small" style={on ? null : s.muted}>{label}</T>
        </Squeeze>;
      })}
    </Arrive>

    <Arrive index={1} from="left" style={t.section}>
      <T kind="sub" accessibilityRole="header">Default rest between sets</T>
      <T kind="detail" style={s.muted}>For new workouts, unless the plan has its own rest time.</T>
      <RestStops value={prefs.restSeconds} choose={restSeconds => updatePrefs({ restSeconds })} />
    </Arrive>

    <Arrive index={2} style={t.section}>
      <Toggle label="Spoken cues" icon="cue" detail="Hear your pinned reminder as a set begins." value={prefs.speak} onChange={speak => updatePrefs({ speak })} />
      {prefs.speak && <View style={t.rates}>{[0.75, 1, 1.25].map(rate => {
        const on = prefs.rate === rate;
        return <Squeeze key={rate} accessibilityRole="button" accessibilityLabel={rate + '×'} accessibilityHint="Speaking speed" {...chosenState(on)}
          onPress={() => updatePrefs({ rate })} style={[t.rate, on && t.rateOn]}><T kind="label" style={on && s.white}>{rate}×</T></Squeeze>;
      })}</View>}
      <Toggle label="Larger text" detail="Give text and controls more room." value={prefs.largeText} onChange={largeText => updatePrefs({ largeText })} />
      <Toggle label="Reduce motion" icon="pause" detail="Step through poses yourself. Your phone’s own setting always comes first." value={prefs.reducedMotion}
        onChange={reducedMotion => updatePrefs({ reducedMotion })} />
      <Toggle label="Advanced details" icon="sliders" detail="More training context and cue options." value={prefs.advanced} onChange={advanced => updatePrefs({ advanced })} />
    </Arrive>

    <Arrive index={3} from="left" style={t.links}>
      <Tile sun label="Movement library" detail="Every move, with a moving guide" icon="bell" onPress={() => j.go('library')} />
      <Tile label="Why movement matters" detail="Research and sources" icon="heart" onPress={() => j.go('evidence')} />
    </Arrive>

    {sample && <Arrive index={4} from="below" style={t.sample}>
      <T kind="sub" accessibilityRole="header">{asking ? 'Reset this sample?' : 'Tempo sample'}</T>
      <T kind="detail" style={s.muted}>{asking ? 'This clears your changes and any unfinished workout in this Tempo example. Your other examples stay as they are.'
        : stage.temporary ? 'A temporary preview. Closing this view clears your sample changes.'
          : 'Sample workouts stay on this device, separate from your account and the other design.'}</T>
      {asking ? <View style={t.resetBox}>
        <Squeeze accessibilityRole="button" accessibilityLabel="Reset this sample" accessibilityState={{ disabled: data.locked }} aria-disabled={data.locked} onPress={wipe} style={t.danger}>
          <T kind="action" style={t.dangerInk}>Reset this sample</T>
        </Squeeze>
        <Quiet label="Keep changes" ink={color.action} onPress={() => ask(false)} />
      </View> : <View style={t.sampleActions}>
        {j.compare && <Quiet label="Compare designs" icon="swap" ink={color.action} reason={data.locked ? 'Waiting for confirmation.' : undefined} onPress={j.compare} />}
        <Quiet label="Reset this sample" icon="replay" ink={color.peachInk} onPress={() => ask(true)} />
      </View>}
    </Arrive>}
  </Page>;
}
