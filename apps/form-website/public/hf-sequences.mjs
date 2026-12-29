// The demonstrations: short stories told by tapping the app's own controls. `still` marks a finished step worth a picture.
import {initial, run} from './hf-model.mjs';

const tap = (act, v) => ({tap: {act, v}}), wait = ms => ({wait: ms});
const working = (patch = {}, more = []) => run(initial(patch), [{act: 'start'}, ...more]);

export const SEQUENCES = {
  day: {id: 'day', start: () => initial(), steps: [
    {still: 'Today’s plan, ready to start.', wait: 600}, tap('panel', 'sore'), wait(300), tap('sore', 'knee'), {still: 'A sore knee: the squat waits, the hinge moves up.', wait: 2300},
    tap('panel', 'minutes'), wait(350), tap('minutes', 15), {still: 'Fifteen minutes: the first movements stay.', wait: 2100}, tap('undo'), {still: 'Undo sits beside every change.', wait: 1700},
  ]},
  travel: {id: 'travel', start: () => initial({clock: '6:40'}), steps: [
    {still: 'The plan as it stood last night.', wait: 1000}, tap('panel', 'place'), wait(450), tap('place', 'hotel'), {still: 'In a hotel room: body weight only.', wait: 2200}, tap('panel', 'minutes'), wait(350), tap('minutes', 25), {still: 'And done in 25 minutes.', wait: 2000},
  ]},
  set: {id: 'set', start: () => working({clock: '6:52'}), steps: [
    {still: 'One movement, one cue.', wait: 1900}, tap('lb', 5), wait(500), tap('log'), {still: 'Logged, and the rest begins.', wait: 700}, {pass: 82, over: 4600}, {still: 'The light comes up as you recover.', wait: 0}, {pass: 8, over: 900}, wait(700), tap('next'), {still: 'Set two, with your last weight kept.', wait: 1600},
  ]},
  rest: {id: 'rest', start: () => working({clock: '6:55'}, [{act: 'log'}]), steps: [
    {still: 'Rest starts by itself.', wait: 900}, {pass: 40, over: 2600}, tap('more-rest', 15), {still: 'Need longer? Add fifteen seconds.', wait: 500}, {pass: 65, over: 3600}, {still: 'Full light: ready when you are.', wait: 1100}, tap('next'), wait(1000),
  ]},
  coach: {id: 'coach', start: () => initial({screen: 'coach', clock: '6:41'}), steps: [
    wait(700), tap('ask', 'knee'), {still: 'Say it in your own words.', wait: 1300}, {act: {act: 'answer', v: 'knee'}}, {still: 'The answer is the changed plan itself.', wait: 2500}, tap('why-card', 1), {still: 'Ask why, or undo it.', wait: 2300}, tap('go', 'today'), {still: 'Today is already changed.', wait: 2200},
  ]},
  muscles: {id: 'muscles', start: () => initial({screen: 'moves', move: 'back-squat', clock: '6:48'}), steps: [
    {still: 'The working muscles, while they work.', wait: 1700}, tap('turn', 0.7), wait(500), tap('turn', 0.7), {wait: 900}, tap('focus', 'Glutes'), {still: 'Tap a name to see just that one.', wait: 2200}, tap('open-move', 'bent-over-row'), {still: 'Any movement, from any side.', wait: 2400},
  ]},
  progress: {id: 'progress', start: () => initial({screen: 'progress', clock: '8:15'}), steps: [
    {still: 'Twelve example weeks.', wait: 1500}, tap('week', 5), {still: 'Tap a week. A travel week dips, and that is fine.', wait: 1900}, tap('week', 10), wait(900), tap('measure', 'minutes'), {still: 'Weight, minutes or workouts.', wait: 2000},
  ]},
  yours: {id: 'yours', start: () => initial({screen: 'you', clock: '8:20'}), steps: [
    {still: 'Choose how the app speaks.', wait: 900}, tap('look', 'full'), wait(600), tap('size', 1.12), {still: 'Make the words larger.', wait: 900}, tap('up', 'week'), {still: 'Put your week first.', wait: 900}, tap('go', 'today'), {still: 'Today, arranged by you.', wait: 2200},
  ]},
  evening: {id: 'evening', start: () => run(initial({clock: '8:15'}), [{act: 'place', v: 'hotel'}, {act: 'minutes', v: 25}, {act: 'start'}, ...Array.from({length: 9}, () => [{act: 'log'}, {act: 'next'}]).flat(), {act: 'go', v: 'progress'}, {act: 'measure', v: 'minutes'}]), steps: [
    {still: 'This morning is already in.', wait: 1900}, tap('week', 5), {still: 'The last travel week, for comparison.', wait: 1900}, tap('week', 11), wait(700), tap('measure', 'workouts'), {still: 'Three workouts this week.', wait: 1800},
  ]},
};
