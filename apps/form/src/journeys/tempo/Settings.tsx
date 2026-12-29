import React, { useState } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { Credit } from './Credit';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { perDayText } from './ReminderPage';
import { settingsKit as t, settingsShape } from './settings.tokens';
import { chosen, Quiet, Switch } from './SnackParts';
import { useStage } from './stage';
import { useExtras } from './store';
import { color, s } from './tokens';
import { CircleButton, Page, T, useLayout } from './ui';

const rests = [30, 45, 60, 90, 120];
const restText = (seconds: number) => seconds < 60 || seconds % 60 ? `${seconds} s` : `${seconds / 60} min`;

/** A way to another page, with what it holds. */
function Row({ label, detail, onPress }: { label: string; detail: string; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={t.link}>
    <View style={t.words}><T kind="label">{label}</T><T kind="detail" style={s.muted}>{detail}</T></View>
    <Icon name="next" size={20} tint={color.muted} />
  </Squeeze>;
}

export function Settings({ j }: { j: Journey }) {
  const { data } = j;
  const { prefs, updatePrefs, sample } = data;
  const stage = useStage();
  const { width, large } = useLayout();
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

    <View style={t.units}>
      {units.map(([unit, label]) => {
        const on = prefs.unit === unit;
        return <Squeeze key={unit} accessibilityRole="button" accessibilityLabel={label} {...chosen(on)} onPress={() => updatePrefs({ unit })} style={[t.unit, on && t.unitOn]}>
          <T kind={on ? 'action' : 'label'} style={on ? null : s.muted}>{label}</T>
        </Squeeze>;
      })}
    </View>

    {!!sample && <Arrive from="below"><Squeeze accessibilityRole="button" accessibilityLabel="Five-minute reminders" accessibilityHint={perDayText(extras.reminders)} onPress={stage.reminders} style={[s.card, t.reminder]}>
      <View style={t.words}>
        <T kind="action">Five-minute reminders</T>
        <T kind="detail" style={s.muted}>{perDayText(extras.reminders)}</T>
      </View>
      <Icon name="next" size={20} tint={color.muted} />
    </Squeeze></Arrive>}

    <Arrive index={1} from="below" style={t.section}>
      <T kind="sub" accessibilityRole="header">Rest between sets</T>
      <T kind="detail" style={s.muted}>For new workouts, unless the plan has its own rest time.</T>
      <View style={t.rest}>{rests.map(seconds => {
        const on = prefs.restSeconds === seconds;
        return <Squeeze key={seconds} accessibilityRole="button" accessibilityLabel={seconds + ' s'} {...chosen(on)} onPress={() => updatePrefs({ restSeconds: seconds })} style={[t.stop, (large || width < settingsShape.narrow) && t.stopThird, on && t.stopOn]}>
          <T kind="label" maxFontSizeMultiplier={1.4} style={on && s.white}>{restText(seconds)}</T>
        </Squeeze>;
      })}</View>
    </Arrive>

    <Arrive index={2} from="below" style={t.section}>
      <T kind="sub" accessibilityRole="header">Seeing and hearing</T>
      <View style={[s.card, t.card]}>
        <Switch label="Larger text" detail="More room for text and controls." value={prefs.largeText} onChange={largeText => updatePrefs({ largeText })} style={t.toggle} />
        <Switch label="Reduce motion" detail="Step through poses yourself. Your phone’s own setting comes first." value={prefs.reducedMotion}
          onChange={reducedMotion => updatePrefs({ reducedMotion })} style={t.toggle} />
        <Switch label="Spoken cues" detail="Hear your pinned reminder as a set begins, and each change in a snack." value={prefs.speak} onChange={speak => updatePrefs({ speak })} style={t.toggle} />
        {prefs.speak && <View style={t.rates}>{[0.75, 1, 1.25].map(rate => {
          const on = prefs.rate === rate;
          return <Squeeze key={rate} accessibilityRole="button" accessibilityLabel={rate + '×'} accessibilityHint="Speaking speed" {...chosen(on)}
            onPress={() => updatePrefs({ rate })} style={[t.rate, on && t.stopOn]}><T kind="label" style={on && s.white}>{rate === 1 ? 'Normal' : rate < 1 ? 'Slower' : 'Faster'}</T></Squeeze>;
        })}</View>}
      </View>
    </Arrive>

    <Arrive index={3} from="below" style={t.section}>
      <T kind="sub" accessibilityRole="header">More to know</T>
      <Switch label="Advanced details" detail="More training context and cue options." value={prefs.advanced} onChange={advanced => updatePrefs({ advanced })} style={t.toggle} />
      <Row label="All exercises" detail="Every exercise, with a moving guide" onPress={() => j.go('library')} />
      <Row label="Why this plan" detail="The reasons and the research" onPress={() => j.go('evidence')} />
    </Arrive>

    {sample && <View style={t.sample}>
      <T kind="sub" accessibilityRole="header">{asking ? 'Reset this sample?' : 'About this sample'}</T>
      <T kind="detail" style={s.muted}>{asking ? 'This clears your changes and any unfinished workout in this sample. Your account is not touched.'
        : stage.temporary ? 'This is a preview. Closing it clears your changes.'
          : 'Sample workouts stay on this device, separate from your account.'}</T>
      {asking ? <View style={t.resetBox}>
        <Squeeze accessibilityRole="button" accessibilityLabel="Reset this sample" accessibilityState={{ disabled: data.locked }} aria-disabled={data.locked} onPress={wipe} style={t.danger}>
          <T kind="action" style={t.dangerInk}>Reset this sample</T>
        </Squeeze>
        <Quiet label="Keep changes" onPress={() => ask(false)} />
      </View> : <View style={t.sampleActions}>
        {j.compare && <Quiet label="Compare designs" icon="swap" onPress={j.compare} />}
        <Quiet label="Reset this sample" icon="replay" onPress={() => ask(true)} />
      </View>}
    </View>}
    <Credit />
  </Page>;
}
