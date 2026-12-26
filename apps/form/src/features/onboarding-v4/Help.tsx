// Small filled question marks that open a short explanation. The words live here in one place, in plain language, and
// each is a few sentences at most: what we do with the answer, or what a gym word means.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ControlSheet } from '../shared/controls/ControlSheet';
import { ControlButton, CText, useControls } from '../shared/controls/skin';
import { space } from '../shared/controls/tokens';
import type { BeatId } from './model';
import { onboardingLayout as L } from './tokens';

export type HelpTopic = Exclude<BeatId, 'welcome'> | 'sets' | 'walk' | 'trimmed';

export const HELP: Readonly<Record<HelpTopic, { title: string; body: readonly string[] }>> = {
  goal: {
    title: 'How your goal is used',
    body: ['It decides which movements come up most often and how quickly we add weight.', 'You can change it later, and the plan changes with it.'],
  },
  start: {
    title: 'Finding a starting weight',
    body: ['Pick a weight you could lift for about four more reps when the set ends. That feels light, and it should.', 'If the first session is easy, the next one adds a little.'],
  },
  body: {
    title: 'What “go easy” changes',
    body: [
      'We pick a kinder version of each movement: a squat to a chair for knees, a slow drill before any weight for a lower back.',
      'This isn’t medical advice. If something hurts, stop, and check with your doctor or physio.',
    ],
  },
  equipment: {
    title: 'If you have very little',
    body: ['Every movement has a version for your body, a sturdy chair or a door.', 'Get something new later? Add it, and the movements that use it join your plan.'],
  },
  time: {
    title: 'What the time covers',
    body: ['Your sets and the rests between them.', 'A shorter session has fewer movements, starting with the ones that matter least. The essentials always stay.'],
  },
  week: {
    title: 'How many days is enough?',
    body: [
      'Health guidelines suggest strength work on at least two days a week. Three is a comfortable rhythm to begin with.',
      'You get stronger while you rest, so we leave a day between sessions where we can.',
    ],
  },
  stage: {
    title: 'Why these three?',
    body: ['They are the movements behind everyday life: sitting down and standing up, picking things up, and pushing things away.', 'Get steady at these and most other exercises will feel familiar.'],
  },
  first: {
    title: 'Reading your plan',
    body: ['“Kept” movements are in this session. “Trimmed” ones didn’t fit the time and come back when there’s room.', 'Tap “Why” on any card to see what your answers changed.'],
  },
  sets: {
    title: 'What 3 × 10 means',
    body: ['Do the movement ten times. That’s one set. Rest a minute or two, then do it again until you’ve done three.', 'Each time you do the movement is one rep.'],
  },
  walk: {
    title: 'What’s an easy walk?',
    body: ['Ten to thirty minutes at a pace where you could chat the whole way.', 'It loosens legs that worked the day before. It’s a suggestion, never a missed workout.'],
  },
  trimmed: {
    title: 'Trimmed for time',
    body: ['These movements are still part of your plan. They sit out when a session is short, and return when you have longer.'],
  },
  practice: {
    title: 'Practising safely',
    body: ['Use a sturdy chair with its back against a wall, and keep your feet flat.', 'Push through your whole foot as you stand. Use your hands if you need to.'],
  },
  rhythm: {
    title: 'What we send',
    body: ['One message on each training day, at the time you choose. Nothing on rest days.', 'Your phone asks your permission first, and you can turn it off whenever you like.'],
  },
  account: {
    title: 'What an account is for',
    body: ['It keeps your plan and history safe if you change phones.', 'Not ready? Carry on without one. Your answers stay on this phone until you decide.'],
  },
};

export function Help({ topic, quiet = false }: { topic: HelpTopic; /** On a picture or inside a card, where the full green would shout. */ quiet?: boolean }) {
  const { skin, large } = useControls();
  const [open, setOpen] = useState(false);
  const { title, body } = HELP[topic];
  const size = large ? L.help.size * 1.3 : L.help.size;
  return (
    <>
      {/* The mark is small; the target around it is a full 44 points and takes no extra room in the layout. */}
      <Pressable testID={`onboarding-help-${topic}`} accessibilityRole="button" accessibilityLabel={`Help: ${title}`} onPress={() => setOpen(true)}
        style={[s.target, { margin: (size - L.help.target) / 2 }]}>
        {({ pressed }) => (
          <View style={[s.mark, {
            width: size, height: size, borderRadius: size / 2,
            backgroundColor: pressed ? skin.color.actionPressed : quiet ? skin.color.controlBorder : skin.color.action,
          }]}>
            <CText role="label" tone="onAction" align="center" maxFontSizeMultiplier={1}>?</CText>
          </View>
        )}
      </Pressable>
      <ControlSheet visible={open} title={title} onClose={() => setOpen(false)} testID={`onboarding-help-${topic}-sheet`}
        footer={<ControlButton label="Got it" onPress={() => setOpen(false)} testID={`onboarding-help-${topic}-done`} />}>
        <View style={s.words}>{body.map((line) => <CText key={line} role="body">{line}</CText>)}</View>
      </ControlSheet>
    </>
  );
}

const s = StyleSheet.create({
  target: { width: L.help.target, height: L.help.target, alignItems: 'center', justifyContent: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  words: { gap: space.s12 },
});
