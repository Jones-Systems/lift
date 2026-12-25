"""Real people's dimensions (ANSUR II, 6,068 adults measured by hand) turned into the joint lengths of made-up bodies."""
import csv, hashlib
import numpy as np

# One landmark per joint overstates how much people of one height differ, because each landmark carries its own reading
# error. Each joint height is the average, at a given height, of several landmarks near that joint.
NEAR = dict(
    hip=['trochanterionheight', 'crotchheight', 'iliocristaleheight', 'buttockheight', 'legsub'],
    knee=['lateralfemoralepicondyleheight', 'tibialheight', 'kneeheightmidpatella', 'kneeheightsitting'],
    shoulder=['acromialheight', 'axillaheight', 'suprasternaleheight', 'cervicaleheight'],
    ankle=['lateralmalleolusheight'])
# Thigh ÷ shin differs by 2.4 to 2.5% at one height on bone scans, 0.62 of what the averaged landmarks still show.
# No scan-based figure was found for upper arm ÷ forearm; the same factor is an assumption.
SPLIT = .62
# Two hand lengths overlap the wrist joints and the bend of a T-pose by this much in all, on average (cm).
PAST_WRIST = 7.3
LENGTHS = ('thigh', 'shin', 'upper', 'fore', 'shoulders', 'hips', 'torso', 'stature')


def on_line(x, y): return np.polyval(np.polyfit(x, y, 1), x)


def survey(folder):
    """One row per person: lengths in cm between joint centres, measured arm span, and six body breadths and depths."""
    people = []
    for sex in ('male', 'female'):
        with open(f'{folder}/ansur-{sex}.csv', encoding='cp1252', newline='') as f:
            rows = [{k.lower(): v for k, v in row.items()} for row in csv.DictReader(f)]
        cm = lambda key: np.array([float(row[key]) for row in rows])/10
        height = cm('stature')
        mark = lambda key: height - cm('sittingheight') if key == 'legsub' else cm(key)
        joint = {name: on_line(height, mark(keys[0])) + np.mean([mark(k) - on_line(height, mark(k)) for k in keys], 0)
                 for name, keys in NEAR.items()}

        def split(a, b):
            """Keep the total and shrink how it is split toward the usual split at that height."""
            ratio = np.log(a/b)
            usual = on_line(height, ratio)
            k = np.exp(usual + SPLIT*(ratio - usual))
            return (a + b)*k/(1 + k), (a + b)/(1 + k)
        thigh, shin = split(joint['hip'] - joint['knee'] + .3, joint['knee'] - joint['ankle'])
        upper, fore = split(cm('acromionradialelength') - 5.0, cm('radialestylionlength') + 1.75)
        shoulders = cm('biacromialbreadth') - 4.5
        # Each arm segment was measured on its own, so together they miss the person's measured span by 2.6 cm (SD). Scaling
        # them all to agree with the span gives a body whose fingertip-to-fingertip length is that person's tape measure.
        arms = (cm('span') - 2*cm('handlength') + PAST_WRIST)/(shoulders + 2*(upper + fore))
        shoulders, upper, fore = shoulders*arms, upper*arms, fore*arms
        values = dict(stature=height, weight=cm('weightkg'), thigh=thigh, shin=shin, upper=upper, fore=fore,
                      shoulders=shoulders, hips=cm('bicristalbreadth')*(.60 if sex == 'male' else .67),
                      torso=joint['shoulder'] - joint['hip'] - 3.7, span=cm('span'))
        build = np.array([cm(k) for k in ('waistbreadth', 'waistdepth', 'hipbreadth', 'buttockdepth', 'chestbreadth', 'chestdepth')]).T
        people += [dict(id=row['subjectid'], sex=sex, build=build[i].tolist(), **{k: float(v[i]) for k, v in values.items()})
                   for i, row in enumerate(rows)]
    return people


def group(person):
    """'dev' or 'held', from a hash of the survey number. Fixed before anything was tuned; held people never enter tuning."""
    digest = hashlib.sha256(('body-scan-bench:' + person['sex'] + person['id']).encode()).hexdigest()
    return 'held' if int(digest, 16) % 2 else 'dev'


def averages(people):
    """Average line against height with both sexes counting equally, and the spread around it, for each length used."""
    man = np.array([p['sex'] == 'male' for p in people])
    weight = np.where(man, .5/man.sum(), .5/(~man).sum())
    height = np.array([p['stature'] for p in people])
    X, root = np.c_[height, np.ones(len(people))], np.sqrt(weight)[:, None]
    out = {}
    for name, length in (('hipToAnkle', [p['thigh'] + p['shin'] for p in people]), ('armSpan', [p['span'] for p in people])):
        y = np.array(length)
        line = np.linalg.lstsq(X*root, y*root[:, 0], rcond=None)[0]
        out[name] = (*line, float(np.sqrt(np.sum(weight*(y - X @ line)**2))))
    return out
