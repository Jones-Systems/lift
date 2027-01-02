// Holds the place of a short lesson. Another team makes the lessons; this opens them from a result and comes back to it.
import { View } from 'react-native';
import { useForm } from '../whole/core/store';
import type { Params } from '../whole/core/types';
import { Button, Page, Txt } from '../whole/kit';
import type { LessonId } from './results';

const titles: Record<LessonId, string> = { ankles: 'Room for your knees', hips: 'Lifting your knee', shoulders: 'Reaching overhead', balance: 'Steady on one leg', squat: 'Getting up from a chair', pushup: 'Push-ups at any height', 'side-hold': 'Holding a straight line', sides: 'When one side goes further', lineup: 'How to line up' };
/** Opens a lesson from a result. Closing it comes back to where someone was. */
export const useLesson = () => { const { go } = useForm(); return (id: LessonId) => go('lesson', { lesson: id, from: 'check' }); };
export function Lesson({ p }: { p: Params }) {
  const { back } = useForm();
  return <Page testID="lesson" title={titles[p.lesson as LessonId] ?? titles.lineup} kicker="A two-minute lesson"><Txt tone="soft">This lesson is being made.</Txt><Button kind="quiet" label="Back" onPress={back} /><View testID="placeholder-screen" /></Page>;
}
