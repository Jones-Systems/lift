"""Average body parts by height, and how far people of one height differ, for apps/form/src/features/shared/figure3d/fit/person.ts.

    python3 design/form-figure-engine/bodies/averages.py <folder with the two ANSUR II files>

ANSUR II is a public survey by the US Army: 4,082 men and 1,986 women measured by hand in 2010 to 2012.
https://www.openlab.psu.edu/ansur2/ . Only these fitted numbers are kept here, never a person's row.
"""
import csv, json, sys
from pathlib import Path

import numpy as np

# The standing survey finds the hip by feeling for the top of the thigh bone through muscle and fat. That adds the same error, with
# opposite signs, to the thigh and the trunk. Bone scans of 66,730 people put the spread of the thigh bone at one height at 1.0 to
# 1.1 cm (https://doi.org/10.1093/bjrai/ubag014), so the rest of the survey's 2.0 cm is taken to be that error. 1.2 leaves room for the hip joint.
THIGH_SPREAD = 1.2
PARTS = ['thigh', 'shin', 'trunk', 'head', 'upper', 'fore', 'hand', 'foot', 'shoulders', 'hips', 'span', 'inside']


def parts(rows):
    m = lambda name: np.array([float(r[name]) for r in rows]) / 10
    height, hip, knee, shoulder = m('stature'), m('trochanterionheight'), m('tibialheight'), m('acromialheight')
    return height, np.array([hip - knee, knee - m('lateralmalleolusheight'), shoulder - hip, height - shoulder, m('acromionradialelength'), m('radialestylionlength'),
                             m('handlength'), m('footlength'), m('biacromialbreadth'), m('hipbreadth'), m('span'), m('crotchheight')])


def main(folder):
    lines, spreads, ankles = {}, [], []
    for group, name in [('men', 'ansur-male.csv'), ('women', 'ansur-female.csv')]:
        with open(Path(folder) / name, encoding='latin-1') as f:
            rows = [{k.lower(): v for k, v in r.items()} for r in csv.DictReader(f)]
            height, all_parts = parts(rows)
        ankles.append(np.polyfit(height, [float(r['lateralmalleolusheight']) / 10 for r in rows], 1))
        fits = [np.polyfit(height, p, 1) for p in all_parts]
        lines[group] = [[round(float(a), 3), round(float(b), 4)] for b, a in fits]
        cov = np.cov([p - a - b * height for p, (b, a) in zip(all_parts, fits)])
        felt = cov[0, 0] - THIGH_SPREAD ** 2
        cov[0, 0] -= felt; cov[2, 2] -= felt; cov[0, 2] += felt; cov[2, 0] += felt
        spreads.append(cov)
    slope, intercept = ankles[1] - ankles[0]
    print(json.dumps({'parts': PARTS, 'lines': lines, 'ankleOffset': [round(float(intercept), 5), round(float(slope), 7)]}))
    for label, cov in [('pooled', sum(spreads) / 2), ('women', spreads[1]), ('men', spreads[0])]:
        assert np.linalg.eigvalsh(cov).min() > -1e-9 and np.linalg.eigvalsh(cov.round(2)).min() > 0, 'not a possible spread'
        print(json.dumps({label: [[round(float(x), 2) for x in row[:i + 1]] for i, row in enumerate(cov)]}))


main(sys.argv[1])
