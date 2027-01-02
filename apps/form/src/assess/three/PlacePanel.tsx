// One place, close up: what happened, on both sides, what it changes, and the way to do it again.
import { View } from 'react-native';
import { shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Txt } from '../../whole/kit';
import { space, useLook } from '../../whole/look';
import { checkById, SIDES, type CheckId, type Side } from '../checks';
import { useLesson } from '../Lesson';
import { BOTH_SIDES, NOT_A_GRADE, resultOf, sayAnswer, sayPlanned, type Said } from '../results';
import { Band, Link, Panel, Sides } from './parts';
import { k } from './tokens';
import type { UseMap } from './useMap';
import { cap, has, lessonOf, placeName, wordFor } from './words';

/** What a place changes in the plan. Hips and ankles are part of the change their neighbour makes. */
export const changeFor = (map: UseMap, id: CheckId) => map.changes.find((c) => c.check === (id === 'hips' ? 'balance' : id === 'ankles' ? 'chair' : id));
/** One side: today, with the earlier answer above it when there is one. */
function OneSide({ id, side, said, was, wasOn }: { id: CheckId; side: Side; said?: Said; was?: Said; wasOn?: string }) {
  const say = (x?: Said) => (has(x) ? checkById[id].sided ? cap(sayAnswer(id, x![side])) : cap(wordFor(id, x, side)) : 'Not known');
  return was ? <View style={{ gap: space.s4 }}><Txt tone="soft">{`${shortDate(wasOn ?? TODAY)}: ${say(was)}`}</Txt><Txt role="bodyStrong">{said ? `Today: ${say(said)}` : 'Today: open'}</Txt></View> : <Txt role="bodyStrong">{say(said)}</Txt>;
}
export function PlacePanel({ id, map, away, onClose, onDo, onHigh }: { id: CheckId; map: UseMap; away: boolean; onClose: () => void; onDo: (p: Record<string, string>) => void; onHigh: (height: number) => void }) {
  const { go } = useForm(), { roomy } = useLook(), openLesson = useLesson(), said = map.said[id], was = map.more.earlier?.[id], check = checkById[id], out = said ? null : map.out[id], result = resultOf(id, said), lesson = map.lessons.find((x) => lessonOf[x.id]?.includes(id)), change = changeFor(map, id), stays = said?.state === 'hurt' || !!out || map.unwell;
  const footer = stays ? <Button kind="quiet" testID="place-close" label="Back to the whole map" onPress={onClose} /> : <Buttons>{has(said) ? <Button fill small kind="quiet" testID="place-edit" label="Edit answer" spoken="Change my answer" onPress={() => onDo({ edit: '1', step: 'answer' })} /> : null}<Button fill small kind={said ? 'quiet' : 'main'} testID="place-again" label={said ? has(said) ? 'Do it again' : 'Try it now' : was ? 'Do it now' : 'Start'} onPress={() => onDo({})} /></Buttons>;
  return <Panel testID="place-panel" most={k.panelTall} onHigh={onHigh} footer={footer}>
    <View><Txt role="exerciseTitle" accessibilityRole="header">{placeName[id]}</Txt><Txt role="meta" tone="soft">{check.name}</Txt></View>
    <Txt>{out ? `${out}. Your plan starts easy here.` : result.words}</Txt>
    {(was || roomy) && (has(said) || was) && check.sided ? <Sides away={away} left={<OneSide id={id} side="left" said={said} was={was} wasOn={map.more.earlierOn} />} right={<OneSide id={id} side="right" said={said} was={was} wasOn={map.more.earlierOn} />} /> : was ? <OneSide id={id} side={SIDES[0]} said={said} was={was} wasOn={map.more.earlierOn} /> : null}
    {result.further === 'left' || result.further === 'right' ? <Txt role="meta" tone="soft">{BOTH_SIDES}</Txt> : null}
    {change && (said || out) ? <Band><Txt role="meta" tone="soft">{map.applied ? 'Now in your plan' : 'What it changes in your plan'}</Txt><Txt role="bodyStrong">{sayPlanned(change.to)}</Txt><Txt>{change.why}</Txt></Band> : null}
    {lesson ? <Link icon="book-open" testID={`lesson-${lesson.id}`} title={lesson.title} sub="A two-minute lesson" onPress={() => openLesson(lesson.id)} /> : null}
    {said?.state === 'hurt' ? <Link icon="shield-alert" title="When to get help" onPress={() => go('get-help')} /> : null}
    {has(said) ? <Txt role="meta" tone="soft">{NOT_A_GRADE}</Txt> : null}
  </Panel>;
}
