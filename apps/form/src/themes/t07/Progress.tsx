import { View } from 'react-native';
import type { FormApp } from '../core/useFormApp';
import { Page, Txt } from './kit';
import { sp } from './tokens';

export function Progress({ app }: { app: FormApp }) {
  return <Page name="progress"><View style={{ paddingHorizontal: sp[24] }}><Txt role="title" header>{app.state.tab}</Txt></View></Page>;
}
