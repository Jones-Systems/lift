// First launch ON3: every answer, tapped, typed or spoken, joins one growing sentence, and the sentence becomes the plan.
// The questions, the understanding and the safety rules live in `features/onboarding-talk`. This hands the result over.
import { StyleSheet, View } from 'react-native';
import { OnboardingTalk, type Made } from '../../features/onboarding-talk/OnboardingTalk';
import { checkFirst, firstPlan, soreAreas, waits, type How, type Move, type Place } from '../../features/onboarding-talk/model';
import { forPlace } from '../../features/onboarding-talk/told';
import { L } from '../../variants/a/theme';
import { limitIds } from '../core/care';
import { dayIds, TODAY, weekday } from '../core/dates';
import { useForm } from '../core/store';
import type { FirstResult } from '../core/types';
import { textScale, useLook } from '../look';
import { Person } from '../person';
import { part } from '../tokens';
import type { FirstLaunchProps } from './index';

const AT: Readonly<Record<Place, string>> = { home: 'At home', gym: 'At a gym', outdoors: 'Outdoors' };
const moves = (list: readonly Move[]): FirstResult['moves'] => list.map((m) => ({ id: m.lib, name: m.name, sets: m.sets.length, amount: m.sets[0], unit: m.unit, why: m.why }));

/** `scale` is the reading size already in use: "Easier to see" only ever makes it larger. */
export function resultOf({ told, large, place }: Made, scale = 1): FirstResult {
  const answers = forPlace(told, place), plan = firstPlan(answers), unsteady = told.care.areas.includes('balance');
  const said = (how: How) => limitIds.filter((id) => (told.limits.how[id] ?? (id === 'balance' && unsteady ? 'help' : undefined)) === how);
  return {
    name: told.name.trim(), planName: plan.title, minutes: plan.minutes, days: dayIds.filter((d) => told.days.includes(d)), units: told.units, moves: moves(plan.moves), onHold: checkFirst(answers) || plan.onHold, rest: plan.restSeconds,
    limits: said('cant'), helped: said('help'), rather: said('rather'), sore: soreAreas(told.care), check: waits(told.care), ...(told.limits.how.doctor && { avoid: told.limits.doctor || 'What a doctor or therapist said to avoid' }),
    ...(large && { ...(scale < textScale.large && { textSize: 'large' as const }), palette: 'clear' as const }), ...(told.remind?.on && { remind: told.remind.at }),
    place: AT[place],
    ...(told.places.length > 1 && { places: told.places.filter((p) => p !== place).map((p) => ({ name: AT[p], moves: moves(firstPlan(forPlace(told, p)).moves) })) }),
  };
}
/** `&state=` opens one question on its own, for checking: `goal`, `plan`, `goal-talk-muted`. */
const asked = () => (typeof window === 'undefined' || !window.location ? undefined : new URLSearchParams(window.location.search).get('state') ?? undefined);
const Front = () => { const { c, roomy, short } = useLook(); return <View style={[s.front, (roomy || short) && s.frontSmall, { backgroundColor: c.stage }]}><View style={s.person}><Person id="sit-to-stand" /></View></View>; };
export function SentenceFirst({ onDone }: FirstLaunchProps) {
  const { endFirst } = useForm(), { scale } = useLook();
  return <OnboardingTalk onReturn={() => endFirst((facts) => facts)} initialScreen={asked()} inset={inset} figure={<Front />} today={dayIds[weekday(TODAY)]} onDone={(made) => onDone(resultOf(made, scale))} />;
}

const inset = { top: L.viewport.safeTop, bottom: L.viewport.safeBottom };
const s = StyleSheet.create({ /** Below the camera cutout, standing up included. */ front: { ...part.picture, paddingTop: inset.top }, frontSmall: part.pictureSmall, person: { flex: 1 } });
