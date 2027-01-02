// The same map in words: where each exercise starts, then what happened in the places it came from, how sure it is, and what is still unknown.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Page, Stack, Txt } from '../../whole/kit';
import { space } from '../../whole/look';
import type { CheckId } from '../checks';
import { BOTH_SIDES, NOT_A_GRADE, ONE_TRY, resultOf, sayPlanned } from '../results';
import { Band, Link } from './parts';
import { useMap } from './useMap';
import { downward, placeName } from './words';

export function ListPage() {
  const { go } = useForm(), map = useMap(), apart = downward.some((id) => ['left', 'right'].includes(resultOf(id, map.said[id]).further ?? '')), from = (check: CheckId): CheckId[] => (check === 'chair' ? ['chair', 'ankles'] : check === 'balance' ? ['balance', 'hips'] : [check]);
  const starts = map.changes.filter((x) => x.check).sort((a, b) => downward.indexOf(a.check!) - downward.indexOf(b.check!)).map((x) => ({ start: sayPlanned(x.to), of: from(x.check!) })), rest = downward.filter((id) => !starts.some((x) => x.of.includes(id)));
  const what = (id: CheckId) => { const out = map.said[id] ? null : map.out[id]; return <Txt key={id}><Txt role="bodyStrong" tone="action">{`${placeName[id]}. `}</Txt>{out ? `Left out. ${out}.` : resultOf(id, map.said[id]).words}</Txt>; };
  return <Page testID="check-list" title="Where you start" footer={<Button testID="list-change" label={map.applied ? 'See what changed' : 'See what it changes'} onPress={() => { map.finish(); go('check-change'); }} />}>
    <View style={{ gap: space.s24 }}>{starts.map((x) => <View key={x.start} accessible style={{ gap: space.s4 }}><Txt role="sectionTitle">{x.start}</Txt>{x.of.map(what)}</View>)}{rest.length ? <View style={{ gap: space.s4 }}>{rest.map(what)}</View> : null}</View>
    <Band><Stack gap="s8"><Txt role="bodyStrong">How sure is this?</Txt><Txt>{ONE_TRY}</Txt><Txt>{NOT_A_GRADE}</Txt>{apart ? <Txt>{BOTH_SIDES}</Txt> : null}</Stack></Band>
    <Link icon="ruler" testID="open-scan" title={map.more.scan === 'found' ? 'Your two lengths' : 'Measure two lengths'} sub="Optional. It changes nothing in your plan." onPress={() => go('check-scan', map.more.scan === 'found' ? { step: 'found' } : {})} color="aqua" />
  </Page>;
}
