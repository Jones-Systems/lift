// The same map in words: what happened in each place, how sure it is, and what is still unknown.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Button, Page, Section, Stack, Txt } from '../../whole/kit';
import { space } from '../../whole/look';
import { BOTH_SIDES, NOT_A_GRADE, ONE_TRY, resultOf } from '../results';
import { Band, Link } from './parts';
import { useMap } from './useMap';
import { downward, placeName } from './words';

export function ListPage() {
  const { go } = useForm(), map = useMap(), rows = downward.map((id) => ({ id, r: resultOf(id, map.said[id]), out: map.said[id] ? null : map.out[id] })), known = rows.filter((x) => x.r.state === 'known'), other = rows.filter((x) => x.r.state !== 'known'), apart = known.some((x) => x.r.further && x.r.further !== 'same');
  const list = (of: typeof rows) => <View style={{ gap: space.s20 }}>{of.map(({ id, r, out }) => <View key={id} accessible><Txt role="bodyStrong">{placeName[id]}</Txt><Txt>{out ? `Left out. ${out}. Your plan starts easy here.` : r.words}</Txt></View>)}</View>;
  return <Page testID="check-list" title="What happened" footer={<Button testID="list-change" label={map.applied ? 'See what changed' : 'See what it changes'} onPress={() => { map.finish(); go('check-change'); }} />}>
    {known.length ? list(known) : null}
    {other.length ? <Section title={known.length ? 'Not known yet' : 'Nothing known yet'}>{list(other)}</Section> : null}
    <Band><Stack gap="s8"><Txt role="bodyStrong">How sure is this?</Txt><Txt>{ONE_TRY}</Txt><Txt>{NOT_A_GRADE}</Txt>{apart ? <Txt>{BOTH_SIDES}</Txt> : null}</Stack></Band>
    <Link icon="ruler" testID="open-scan" title={map.more.scan === 'found' ? 'Your two lengths' : 'Measure two lengths'} sub="Optional. It changes nothing in your plan." onPress={() => go('check-scan', map.more.scan === 'found' ? { step: 'found' } : {})} color="aqua" />
  </Page>;
}
