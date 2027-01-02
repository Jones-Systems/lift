// What the five versions share: each opens over the same facts, says which screens are stand-ins, and sets can be logged in any order.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react-native';
import { goTo, logAnyOrder } from '../../src/daylight/shared/order';
import { Host } from '../../src/daylight/shared/Host';
import { holdsPlace } from '../../src/daylight/shared/version';
import { versions } from '../../src/daylight/versions';
import { screens } from '../../src/whole/areas';
import { allDone, beginWorkout, doneMoves, endRest, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2027, 0, 6, 12);

test.each(Object.keys(versions))('%s opens on the shared facts', async (id) => {
  const version = versions[id]; Object.assign(screens, version.screens);
  await render(<Host version={version} start={() => launch()} />);
  expect(screen.getByTestId('form-app')).toBeTruthy(); expect(!!screen.queryByTestId('placeholder-screen')).toBe(holdsPlace(version, 'today'));
  expect(version.standIns.filter((name) => !version.screens[name])).toEqual([]);
});

describe('any order', () => {
  const begun = () => beginWorkout(sample(), todays(sample())!, T0);
  test('a passed-over movement comes back at the end, and every set is kept with its own movement', () => {
    let f = goTo(begun(), 2); expect(f.live).toMatchObject({ at: 2, set: 0, phase: 'move' });
    for (let i = 0; i < 40 && !allDone(f.live!); i += 1) f = endRest(logAnyOrder(f, T0));
    expect(doneMoves(f.live!)).toEqual(todays(sample())!.moves.map((m) => ({ id: m.id, sets: m.sets })));
  });
  test('coming back to a movement finds the next set that is left', () => {
    let f = endRest(logAnyOrder(begun(), T0)); f = goTo(f, 3); f = goTo(f, 0); expect(f.live).toMatchObject({ at: 0, set: 1 }); expect(f.live!.draft).toEqual(f.live!.moves[0].sets[1]);
  });
  test('a finished movement can’t be opened again', () => { let f = begun(); for (let i = 0; i < 3; i += 1) f = endRest(logAnyOrder(f, T0)); expect(goTo(f, 0)).toBe(f); });
});
