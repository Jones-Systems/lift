// Body and health: point at what is sore, right on the body, then everything else about you in wide sections.
import { useState } from 'react';
import { View } from 'react-native';
import { Figure, type Where } from '../../whole/areas/body/Figure';
import { due, keptOf, quietFor } from '../../whole/areas/body/plan';
import { spotLine } from '../../whole/areas/body/Spot';
import { limitIds, limits, limitWord, soreSpots, titlePlace, yourPlace } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { inUnits, keepsWeight, weightsOf } from '../../whole/core/weights';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Band, Scroll } from './alive';
import { Lead } from './Lead';
import { Line } from './Lines';
import { big, gutter, k } from './tokens';
import { Act, Count, Head, Pad, Word } from './words';

export function Body(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [where, setWhere] = useState<Where | null>(null), { short } = useLook(), kept = keptOf(s), spots = soreSpots(s), hold = s.profile.onHold, { units } = s.profile, weight = keepsWeight(s) ? weightsOf(s)[0] : undefined, known = where && spots.find((x) => x.place === where.place && x.side === where.side), hard = limitIds.filter((x) => limitWord(s, x)).map((x) => limits[x].name), asking = spots.find(due), quiet = quietFor(s);
  return <Scroll testID="body"><Lead tone="glow" title="Body and health" line={hold ? undefined : 'Tap where it’s sore, and your plan works around it.'} />
    {hold ? <Band id="hold" first tone="sun"><Pad tight><Txt role="sectionTitle">Your workouts are waiting</Txt><Txt>See someone first, then tell us what they said. Your plan is kept.</Txt><Act small testID="see-hold" label="What to do" onPress={() => go('safety')} /></Pad></Band>
      : kept.away || quiet ? <Band id="away" first tone="sun"><Pad tight><Txt role="sectionTitle">{kept.away ? 'You’re taking a break' : 'Ready to start again?'}</Txt><Txt>We’ll ease you in, with lighter workouts first.</Txt><Act small testID="start-again" label="Come back" onPress={() => go('unwell', { back: '1' })} /></Pad></Band>
      : asking ? <Band id="ask" first tone="sun"><Pad tight><Txt role="sectionTitle">{`How is ${yourPlace(asking)}?`}</Txt><Act small testID="ask-spot" label="Tell us" onPress={() => go('spot', { spot: asking.id })} /></Pad></Band> : null}
    <Band id="figure" first tone="glow"><View style={styles.figure}><Figure testID="figure" tall={short ? k.bodyShort : k.body} kept={spots} picked={where} onPick={setWhere} /><Act testID="tell-sore" label={known ? `See ${yourPlace(known)}` : where ? `Tell us about ${yourPlace(where)}` : 'Something is sore'} onPress={() => { if (known) go('spot', { spot: known.id }); else go('sore', where ? { place: where.place, ...(where.side && { side: where.side }) } : {}); setWhere(null); }} /></View></Band>
    {spots.length ? <Band id="spots" tone="leaf"><Pad tight><Head>Going easy on</Head><View>{spots.map((x) => <Line key={x.id} testID={`spot-${x.place}`} title={titlePlace(x)} sub={spotLine(x)} onPress={() => go('spot', { spot: x.id })} />)}</View></Pad></Band> : null}
    {weight ? <Band id="weight" tone="aqua"><Pad tight><Head right={<Word testID="weigh" icon="plus" label="Add" spoken="Add your weight" onPress={() => go('weigh')} />}>Body weight</Head><View style={styles.base}><Count to={Math.round(inUnits(weight.lb, units) * 10)} say={(n) => (n / 10).toFixed(1).replace(/\.0$/, '')} as={big.work} /><Txt role="sectionTitle">{units}</Txt><Txt tone="soft">{shortDate(weight.date)}</Txt></View><Word testID="open-weight" label="See every one" onPress={() => go('body-weight')} /></Pad></Band> : null}
    <Band id="you"><Pad tight><Head>About you</Head><View><Line testID="go-limits" icon="person-standing" title="What’s hard for you" sub={[hard.join(', '), kept.avoid && `Told to avoid: ${kept.avoid}`].filter(Boolean).join('. ') || 'Like kneeling, or reaching up'} onPress={() => go('limits')} /><Line testID="go-safety" icon="clipboard-list" title="Safety questions" onPress={() => go('safety')} /><Line testID="go-health" icon="activity" title="What your phone can share" onPress={() => go('health')} /></View></Pad></Band>
    <Band id="help" tone="sun"><Pad tight><View>{hold ? null : <Line testID="go-unwell" icon="moon" title={kept.away ? 'Come back from your break' : 'I don’t feel well'} sub={kept.away ? undefined : 'Make today lighter, move it, or rest'} onPress={() => go('unwell')} />}<Line testID="go-help" icon="shield-alert" tone="stop" title="When to get help" sub="Chest pain, fainting, trouble breathing" onPress={() => go('get-help')} /></View></Pad></Band>
  </Scroll>;
}
const useStyles = makeStyles(() => ({ figure: { paddingHorizontal: gutter, paddingBottom: space.s20, gap: space.s12 }, base: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 } }));
