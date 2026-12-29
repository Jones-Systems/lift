import React from 'react';
import { bodyCredit, figureCredit } from '../figure/body/credits';
import { Words } from '../theme';
import { p } from './paper.tokens';

/** Who made the figure. It closes every page that shows someone moving. */
export function Credit({ full }: { full?: boolean }) {
  return <Words as="small" soft style={p.credit}>About the figure: {figureCredit}.{full ? ` ${bodyCredit}.` : ''}</Words>;
}
