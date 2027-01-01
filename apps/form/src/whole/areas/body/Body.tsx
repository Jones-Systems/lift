// Body and health: point at what is sore, see what is being looked after, and reach everything else about your body.
import { useState } from 'react';
import { daysBetween, longDay, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import { limitIds, limits, limitWord, soreSpots, titlePlace, yourPlace } from '../../core/care';
import { Button, Icon, Note, Page, Row, Rows, Section, Stack } from '../../kit';
import { size, space, useLook } from '../../look';
import { Figure, type Where } from './Figure';
import { keepsWeight, sayBody, weightsOf } from '../../core/weights';
import { due, keptOf, quietFor } from './plan';
import { spotLine } from './Spot';
import { sizes } from './tokens';

/** What needs an answer now: a hold, time off, or a sore spot to ask about. Nothing when all is well. Made to sit on Today too. */
export function BodyNow() {
  const { s, go } = useForm(), kept = keptOf(s), asking = soreSpots(s).find(due);
  if (s.profile.onHold) return <Stack><Note kind="care" icon="shield-check" title="Your workouts are waiting">See someone first, then tell us what they said. Your plan is kept.</Note><Button testID="see-hold" label="What to do" onPress={() => go('safety')} /></Stack>;
  if (kept.away) return <Rows><Row testID="see-away" icon="moon" title="You’re taking a break" sub={`${daysBetween(kept.away.since, TODAY) ? `Since ${longDay(kept.away.since)}. ` : ''}Come back when you’re ready`} onPress={() => go('unwell')} /></Rows>;
  if (!asking && quietFor(s)) return <Rows><Row testID="start-again" icon="sunrise" title="Ready to start again?" sub={`${quietFor(s)} days off is fine. We’ll ease you in`} onPress={() => go('unwell', { back: '1' })} /></Rows>;
  return asking ? <Rows><Row testID="ask-spot" icon="heart" title={`How is ${yourPlace(asking)}?`} sub={spotLine(asking)} onPress={() => go('spot', { spot: asking.id })} /></Rows> : null;
}

export function Body() {
  const { s, go } = useForm(), [where, setWhere] = useState<Where | null>(null), { short, roomy } = useLook(), kept = keptOf(s), spots = soreSpots(s), weight = keepsWeight(s) ? weightsOf(s)[0] : undefined, known = where && spots.find((x) => x.place === where.place && x.side === where.side);
  const hard = limitIds.filter((x) => limitWord(s, x)).map((x) => limits[x].name), asking = s.profile.onHold || !!kept.away || !!quietFor(s) || spots.some(due);
  return <Page testID="body" title="Body and health">
    {asking ? <BodyNow /> : null}
    <Stack gap="s12"><Figure testID="figure" tall={short ? sizes.hubShort : sizes.hub} kept={spots} picked={where} onPick={setWhere} />
      <Button testID="tell-sore" style={(short || roomy) && { marginRight: size.coach + space.s8 }} kind={where || !asking ? 'main' : 'quiet'} label={known ? `See ${yourPlace(known)}` : where ? `Tell us about ${yourPlace(where)}` : 'Something is sore'} onPress={() => { if (known) go('spot', { spot: known.id }); else go('sore', where ? { place: where.place, ...(where.side && { side: where.side }) } : {}); setWhere(null); }} /></Stack>
    {spots.length || kept.other ? <Section title="Going easy on"><Rows>{kept.other ? <Row testID="other-spot" title="Something else is sore" sub="Show us where, so we can leave it alone" onPress={() => go('sore')} /> : null}{spots.map((x) => <Row key={x.id} testID={`spot-${x.place}`} title={titlePlace(x)} sub={spotLine(x)} right={due(x) ? <Icon name="message-circle" tone="care" box={size.iconSmall} /> : undefined} onPress={() => go('spot', { spot: x.id })} />)}</Rows></Section> : null}
    <Rows>{s.profile.onHold ? null : <Row icon="moon" testID="go-unwell" title={kept.away ? 'Come back from your break' : 'I don’t feel well'} sub={kept.away ? 'Lighter at first' : 'Make today lighter, move it, or rest'} onPress={() => go('unwell')} />}
      <Row icon="shield-alert" tone="stop" testID="go-help" title="When to get help" sub="Chest pain, fainting, trouble breathing" onPress={() => go('get-help')} /></Rows>
    <Section title="About you"><Rows>
      <Row icon="activity" testID="go-health" title="Health numbers" sub={weight ? 'Body weight, and what your phone can read' : 'Only what you choose to keep'} right={weight ? sayBody(weight.lb, s.profile.units) : undefined} onPress={() => go('health')} />
      <Row icon="person-standing" testID="go-limits" title="What’s hard for you" sub={[hard.join(', '), kept.avoid && `Told to avoid: ${kept.avoid}`].filter(Boolean).join('\n') || 'Nothing set. Like kneeling, or reaching up'} onPress={() => go('limits')} />
      <Row icon="clipboard-list" testID="go-safety" title="Safety questions" sub={s.profile.onHold ? 'Waiting until you’ve been seen' : kept.answers?.some((x) => x !== 'joint') ? 'You were told it’s fine to train' : 'None of them apply to you'} onPress={() => go('safety')} />
    </Rows></Section>
  </Page>;
}
