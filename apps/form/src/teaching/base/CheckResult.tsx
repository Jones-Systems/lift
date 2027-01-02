// Stands in for the end of a movement check, so every version can show how a result opens the right lesson. Another team designs the check.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Page, Stack, Txt } from '../../whole/kit';
import { lessonOf } from '../core/lessons';
import { useLessons } from '../core/keep';
import type { Params } from '../../whole/core/types';

const saw: Record<string, string> = { ankles: 'Your right knee reached the wall. Your left knee stopped a little short.', hips: 'Your left knee came up to just below your hip.', sides: 'You stood longer on your right leg than on your left.', squat: 'You used your hands to get up from the chair.' };
export function CheckResult({ p }: { p: Params }) {
  const lesson = lessonOf(p.lesson ?? 'ankles'), { home } = useForm(), { open } = useLessons();
  return <Page testID="check-result" title="What you saw" footer={<Button testID="check-done" kind="quiet" label="Done" onPress={() => home('today')} />}><Stack gap="s20"><Txt>{saw[lesson.id] ?? 'You finished your check.'}</Txt><View><Txt role="exerciseTitle">{lesson.title}</Txt><Txt tone="soft">A short lesson about what you just tried.</Txt></View><Button testID="check-lesson" label="Show me" onPress={() => open(lesson.id, { from: 'check' })} /></Stack></Page>;
}
