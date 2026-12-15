// Body: three tiles that open one entry sheet. A tile is "Add" until the person sets it; Skip (in the footer)
// writes null to all three. Units default from the locale, are kept in `preferences` once changed, and storage
// stays centimetres and kilograms.
import { useState } from 'react';
import { haptic } from '../../../shared/motion';
import { defaultUnits, type BodyField, type BodyUnit } from '../bodyEntry';
import { BodyEntrySheet, type BodySet } from '../BodyEntrySheet';
import { BodyTiles, type BodyUnits } from '../BodyTiles';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { ScreenBody } from '../controls';
import { COPY } from '../copy';
import type { ScreenCtx } from './context';

const heightKey = 'heightCm';
const KEY = { age: 'age', height: heightKey, weight: 'weightKg' } as const;

export function bodyUnits(ctx: Pick<ScreenCtx, 'draft' | 'locale'>): BodyUnits {
  const defaults = defaultUnits(ctx.locale);
  const prefs = ctx.draft.preferences;
  return { height: prefs.heightUnit ?? defaults.heightUnit, weight: prefs.loadUnit ?? defaults.loadUnit };
}

export function BodyScreen({ ctx }: { ctx: ScreenCtx }) {
  const [open, setOpen] = useState<BodyField | null>(null);
  const units = bodyUnits(ctx);
  const answers = ctx.draft.answers;
  const field = open ?? 'age';
  const unit: BodyUnit | null = field === 'age' ? null : field === 'height' ? units.height : units.weight;
  const onUnit = (next: BodyUnit) => {
    if (field === 'height') ctx.setPrefs({ heightUnit: next as 'cm' | 'ft-in' });
    else if (field === 'weight') ctx.setPrefs({ loadUnit: next as 'kg' | 'lb' });
  };
  const onSet = ({ value }: BodySet) => {
    if (answers[KEY[field]] !== value) haptic('selection');
    ctx.setAnswers({ [KEY[field]]: value });
  };
  return (
    <>
      <ScreenHead title={COPY.body.title} sub={COPY.body.sub} titleRef={ctx.titleRef} />
      <ScreenBody>
        <BodyTiles values={{ age: answers.age, heightCm: answers.heightCm, weightKg: answers.weightKg }} units={units} onOpen={setOpen} />
      </ScreenBody>
      <BodyEntrySheet field={field} visible={open !== null} value={answers[KEY[field]]} unit={unit} onUnit={onUnit} onSet={onSet} onClose={() => setOpen(null)} />
    </>
  );
}
