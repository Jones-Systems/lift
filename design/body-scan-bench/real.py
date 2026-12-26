"""Real people: 17 adults from COMFI (CC BY 4.0, zenodo 18163808) with motion-capture joint centres and calibrated cameras.

Two recordings are used: standing still with the arms a little out ('still'), and working overhead, from which the moments with
both arms straight out are taken ('arms out', 15 people). Frames are chosen by the measured joints, never by what Vision sees.

The cameras stood well off to one side, unlike a phone. So each point Vision found is put at its joint's measured distance and
looked at again by a level pretend phone 3 m straight ahead; the shipped estimator then does the rest. That removes the error of
a turned body or a badly placed phone, so these numbers are a best case. The recordings do not include arm span. The measured
arm chain stands in for it, scaled so that the group's mean matches the average span for their heights. So for arm span
the bias says how the scan compares with the surveyed average, not with these people.

usage: python3 real.py frames <work>  |  python3 real.py score <work>
"""
import csv, glob, json, pathlib, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from people import averages, group, survey
from score import LENGTHS, table

HERE = pathlib.Path(__file__).resolve().parent
PARTS = ('Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle')
CAMERAS, UP = (0, 2), np.array([0, 0, 1.])
AHEAD_M, NOSE_AHEAD = 3.0, .09  # the nose has no marker; it sits 0.09 of height ahead of the hips
FOCAL, WIDTH, HEIGHT = 1900., 1512, 2016


def numbers(text): return [float(x) for x in re.findall(r'-?\d+\.\d*(?:[eE][-+]?\d+)?', text)]


class Camera:
    def __init__(self, data, person, index):
        inside = (data/f'cam_params__{person}__intrinsics__camera_{index}_intrinsics.yaml').read_text()
        block = lambda key: numbers(inside[inside.index(key):].split('data:', 1)[1].split(']')[0])
        self.K, self.bend = np.array(block('K:')).reshape(3, 3), block('D:')
        outside = (data/f'cam_params__{person}__extrinsics__cam_to_world__camera_{index}__camera_{index}_extrinsics.yaml').read_text()
        placed = numbers(outside.split('rotation_matrix:')[1])
        self.turn, self.at = np.array(placed[:9]).reshape(3, 3), np.array(placed[9:12])

    def ray(self, x, y):
        """Direction of an image point in the room, with one unit of depth along the lens axis, lens distortion removed."""
        k1, k2, p1, p2, k3 = self.bend
        start = np.array([(x - self.K[0, 2])/self.K[0, 0], (y - self.K[1, 2])/self.K[1, 1]])
        u = start.copy()
        for _ in range(12):
            r = u @ u
            shift = np.array([2*p1*u[0]*u[1] + p2*(r + 2*u[0]**2), p1*(r + 2*u[1]**2) + 2*p2*u[0]*u[1]])
            u = (start - shift)/(1 + k1*r + k2*r*r + k3*r**3)
        return self.turn @ np.append(u, 1)

    def depth(self, point): return ((point - self.at) @ self.turn)[2]


def mocap(data, person, task):
    lines = list(csv.reader((data/f'mocap__aligned__{person}__{task}__joint_center_positions.csv').open()))
    values = np.array([[float(x) if x else np.nan for x in line] for line in lines[1:]])/1000
    return {side + part: values[:, [lines[0].index(f'{side.capitalize()}_{part}_{axis}[mm]') for axis in 'XYZ']]
            for side in ('left', 'right') for part in PARTS}


def direction(v): return v/np.linalg.norm(v, axis=-1, keepdims=True)
def between(a, b): return np.degrees(np.arccos(np.clip(np.sum(direction(a)*direction(b), -1), -1, 1)))


def people(data):
    """Everyone with one camera calibration. 4162 has two and nothing says which applies."""
    found = sorted({re.search(r'__(\d{4})__Static', path).group(1) for path in glob.glob(f'{data}/mocap*Static*')})
    return [p for p in found if (data/f'cam_params__{p}__extrinsics__cam_to_world__camera_0__camera_0_extrinsics.yaml').exists()]


def arms_out(joints, camera):
    """Up to six frames with straight, level arms and straight legs, using the tightest tolerance that leaves four."""
    s = ('left', 'right')
    left = joints['leftHip'] - joints['rightHip']
    left = direction(left*[1, 1, 0])
    ahead = np.cross(left, UP)
    least = lambda f: np.min([f(side) for side in s], 0)
    knee = least(lambda side: between(joints[side + 'Hip'] - joints[side + 'Knee'], joints[side + 'Ankle'] - joints[side + 'Knee']))
    elbow = least(lambda side: between(joints[side + 'Shoulder'] - joints[side + 'Elbow'], joints[side + 'Wrist'] - joints[side + 'Elbow']))
    arm = {side: direction(joints[side + 'Wrist'] - joints[side + 'Shoulder']) for side in s}
    rise = -least(lambda side: -np.abs(np.degrees(np.arcsin(arm[side][:, 2]))))
    out = least(lambda side: np.sum(arm[side]*left, 1)*(1 if side == 'left' else -1))
    middle = sum(joints[side + part] for side in s for part in ('Shoulder', 'Hip'))/4
    toward = direction((camera.at - middle)*[1, 1, 0])
    angle = np.abs(np.degrees(np.arctan2(np.cross(ahead, toward)[:, 2], np.sum(ahead*toward, 1))))
    for level, straight, bend in ((14, .9, 150), (20, .8, 140), (25, .6, 130)):
        good = np.where((rise < level) & (out > straight) & (elbow > bend) & (knee > np.nanpercentile(knee, 90) - 8) & (angle < 60))[0]
        if len(good) >= 4: break
    return [int(good[i]) for i in np.unique(np.linspace(0, len(good) - 1, 6).round().astype(int))] if len(good) else []


def frames(work):
    data, folder = work/'data/comfi', work/'real'
    (folder/'img').mkdir(parents=True, exist_ok=True)

    def one(person):
        rows = []
        for task, kind in (('Static', 'still'), ('Upper', 'arms')):
            try: joints = mocap(data, person, task)
            except FileNotFoundError: continue
            for index in CAMERAS:
                picked = [5, 17, 29, 41] if kind == 'still' else arms_out(joints, Camera(data, person, index))
                images = [folder/f'img/{kind}-{person}-{index}-{k}.png' for k in range(1, len(picked) + 1)]
                if picked and not all(image.exists() for image in images):
                    video = glob.glob(f'{data}/videos*__{person}__{task}__camera_{index}.mp4')
                    if not video: continue
                    choose = '+'.join(rf'eq(n\,{i})' for i in picked)
                    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-threads', '1', '-i', video[0], '-vf', f'select={choose}', '-fps_mode', 'passthrough',
                                    str(folder/f'img/{kind}-{person}-{index}-%d.png')], check=True)
                for i, image in zip(picked, images):
                    if not image.exists(): continue
                    now = {n: (np.nanmedian(p, 0) if kind == 'still' else p[i]).tolist() for n, p in joints.items()}
                    rows.append(dict(id=image.stem, image=str(image), kind=kind, person=person, camera=index, joints=now))
        return rows
    with ThreadPoolExecutor(4) as pool: rows = [row for some in pool.map(one, people(data)) for row in some]
    (folder/'jobs-0.jsonl').write_text(''.join(json.dumps(row) + '\n' for row in rows))
    print(len(rows), 'frames of', len({row['person'] for row in rows}), 'people')


def chain(p):
    gap = lambda a, b: np.mean([np.linalg.norm(np.subtract(p[s + a], p[s + b])) for s in ('left', 'right')])
    return dict(leg=gap('Hip', 'Knee') + gap('Knee', 'Ankle'), arm=np.linalg.norm(np.subtract(p['leftShoulder'], p['rightShoulder'])) + 2*(gap('Shoulder', 'Elbow') + gap('Elbow', 'Wrist')))


def score(work):
    data, folder = work/'data/comfi', work/'real'
    read = lambda name: [json.loads(line) for path in sorted(folder.glob(name)) for line in path.open()]
    seen = {row['id']: row for row in read('seen-*.jsonl')}
    who = people(data)
    about = {p: (data/f'metadata__{p}.yaml').read_text() for p in who}
    height = {p: 100*float(re.search(r'height: (\S+)', about[p]).group(1)) for p in who}
    sex = {p: re.search(r'gender: (\S+)', about[p]).group(1) for p in who}
    truth = {p: chain({n: np.nanmedian(v, 0)*100 for n, v in mocap(data, p, 'Static').items()}) for p in who}
    out = {}  # raising the arms shortens the measured chain by 4 to 11%, so the arms are measured in the frames themselves
    for job in read('jobs-*.jsonl'):
        if job['kind'] == 'arms': out.setdefault(job['person'], []).append(chain(job['joints'])['arm']*100)
    truth = {p: {**truth[p], 'arm': np.median(out[p]) if p in out else np.nan} for p in who}
    lines = averages([q for q in survey(work/'data') if group(q) == 'dev'])
    per_chain = np.nanmean([(lines['armSpan'][0]*height[p] + lines['armSpan'][1])/truth[p]['arm'] for p in who])
    lengths, ratios = [], []
    up = {}  # how far above the joint Vision puts each point, by kind, reading and person
    # 'arms in line' lays the arms level and straight to the sides at the lengths seen, as if they had touched a wall.
    for kind, straighten in (('still', True), ('arms out', False), ('arms in line', True)):
        out = work/f'real-{kind.replace(" ", "-")}'
        out.mkdir(exist_ok=True)
        scans, shown = {}, []
        for job in read('jobs-*.jsonl'):
            if job['kind'] != kind.split()[0]: continue
            true, camera = {n: np.array(p) for n, p in job['joints'].items()}, Camera(data, job['person'], job['camera'])
            hips = (true['leftHip'] + true['rightHip'])/2
            left = direction((true['leftHip'] - true['rightHip'])*[1, 1, 0])
            ahead = np.cross(left, UP)
            phone, row = hips + AHEAD_M*ahead, dict(id=job['id'], photo=[WIDTH, HEIGHT])
            for reading in ('whole', 'crop', 'mirror'):
                found = seen[job['id']].get(reading)
                if not found or len(found.get('joints', {})) < 13: continue
                box, points = found['box'], {}
                swapped = found['joints']['leftShoulder'][0] < found['joints']['rightShoulder'][0]
                for name, (x, y, score_) in found['joints'].items():
                    name = name if not swapped or name == 'nose' else ('right' + name[4:] if name.startswith('left') else 'left' + name[5:])
                    ray = camera.ray(box[0] + x*box[2], box[1] + y*box[3])
                    if name == 'nose': reach = (hips + NOSE_AHEAD*height[job['person']]/100*ahead - camera.at) @ ahead/(ray @ ahead)
                    else: reach = camera.depth(true[name])
                    points[name] = camera.at + ray*reach, score_
                for part in PARTS:
                    up.setdefault((kind, reading, part), {}).setdefault(job['person'], []).append(
                        np.mean([(points[s + part][0] - true[s + part])[2]*100 for s in ('left', 'right')]))
                if straighten:
                    for side, way in (('left', 1), ('right', -1)):
                        a, b, c = (points[side + part] for part in ('Shoulder', 'Elbow', 'Wrist'))
                        elbow = a[0] + way*left*np.linalg.norm(b[0] - a[0])
                        points[side + 'Elbow'], points[side + 'Wrist'] = (elbow, b[1]), (elbow + way*left*np.linalg.norm(c[0] - b[0]), c[1])
                joints = {}
                for name, (p, score_) in points.items():
                    far = -(p - phone) @ ahead
                    joints[name] = [.5 + FOCAL*((p - phone) @ left)/far/WIDTH, .5 - FOCAL*(p - phone)[2]/far/HEIGHT, score_]
                row[reading] = dict(joints=joints, personCount=1, poseCount=1, personAligned=True, revision=1, box=[0, 0, WIDTH, HEIGHT], size=[768, 1024])
            if len(row) == 2: continue
            scan = scans.setdefault(job['person'], dict(scan=job['person'], heightCm=height[job['person']], photos=[]))
            if kind == 'arms out':
                scan['spanCm'] = float(truth[job['person']]['arm'] * per_chain)
                # No LiDAR in COMFI. Approximate visible surfaces for a sensitivity check only. These use
                # the same markers as the reference, so cannot independently validate a sensor on a person.
                h = height[job['person']]/100
                row['surface'] = {'nose': AHEAD_M - NOSE_AHEAD*h}
                for side in ('left', 'right'):
                    for part, radius in (('Ankle', .020), ('Wrist', .015)):
                        row['surface'][side + part] = float((phone - true[side + part]) @ ahead - radius*h)
            shown.append(row)
            scan['photos'].append(dict(id=job['id'], view='front', pitch=0, roll=0, f=FOCAL))
        for name, rows in (('scans', scans.values()), ('seen', shown)): (out/f'{name}-0.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in rows))
        for label, readings in (('new', ['crop']), ('new + mirror', ['crop', 'mirror']), ('new, whole photo', ['whole'])):
            subprocess.run(['node', '--no-warnings', str(HERE/'estimate.mjs'), str(out), str(out/'estimate.jsonl'), *[a for r in readings for a in ('--reading', r)]], check=True)
            result = [json.loads(line) for line in (out/'estimate.jsonl').open()]
            for key, part, share in (('armSpan', 'arm', per_chain), ('hipToAnkle', 'leg', 1)):
                if (kind, key) in (('still', 'armSpan'), ('arms in line', 'hipToAnkle')): continue  # hanging arms are not a T-pose; the legs are the same
                got = [r for r in result if r.get('lengths', {}).get(key)]
                t, h = np.array([truth[r['scan']][part]*share for r in got]), np.array([height[r['scan']] for r in got])
                raw, used = (np.array([r[where][key]['cm'] for r in got]) - t for where in ('lengths', 'used'))
                guess, man = lines[key][0]*h + lines[key][1] - t, np.array([sex[r['scan']] == 'male' for r in got])
                inside = np.mean([r['used'][key]['low'] <= x <= r['used'][key]['high'] for r, x in zip(got, t)])
                rms = lambda e: np.sqrt(np.mean(e**2))
                again = np.random.default_rng(1).integers(len(got), size=(20000, len(got)))  # so few people: what would other groups of them have shown?
                chance = 100*(1 - (used[again]**2).mean(1)/(guess[again]**2).mean(1))
                lengths.append((kind, label, LENGTHS[key], f'{len(got)} of {len(scans)}', f'{raw.mean():+.1f} ± {raw.std(ddof=1)/len(raw)**.5:.1f}', f'{raw.std(ddof=1):.1f}',
                                f'{rms(used):.2f}', f'{rms(guess):.2f}', f'{100*(1 - rms(used)**2/rms(guess)**2):.0f}% ({np.percentile(chance, 10):.0f} to {np.percentile(chance, 90):.0f}%)', f'{100*np.mean(chance > 0):.0f}%', f'{100*inside:.0f}%',
                                f'{raw[man].mean():+.1f} / {raw[~man].mean():+.1f}'))
            ratio = [r['ranges']['torsoToLeg']['value'] for r in result if r['status'] == 'estimated']
            a = [r['ranges']['armSpanToHeight']['value'] for r in result if r['status'] == 'estimated']
            refused = {reason: sum(r.get('reason') == reason for r in result) for reason in sorted({r['reason'] for r in result if 'reason' in r})}
            ratios.append((kind, label, f'{np.mean(ratio):.3f} (SD {np.std(ratio):.3f})', '-' if kind == 'still' else f'{np.mean(a):.3f} (SD {np.std(a):.3f})',
                           ', '.join(f'{reason} {count}' for reason, count in refused.items()) or '-'))
    table('Real people: lengths in cm', ('Recording', 'Estimator', 'Length', 'People', 'Reading: bias', 'Reading: error SD', 'Used value: error', 'Average for height: error',
          'Variance explained (80% interval)', 'Chance it beats the average', '80% range holds truth', 'Bias, men / women'), lengths)
    table('Real people: ratios in Vision\'s own points', ('Recording', 'Estimator', 'Torso ÷ leg', 'Wrist span ÷ nose to ankle', 'Refused (people)'), ratios)
    table('Real people: cm above the joint centre, mean ± SD between people', ('Recording', 'Reading', *PARTS),
          [(kind, reading, *(f'{np.mean(c):+.1f} ± {np.std(c, ddof=1):.1f}' for c in ([np.mean(v) for v in up[kind, reading, part].values()] for part in PARTS)))
           for kind in ('still', 'arms out') for reading in ('whole', 'crop')])


if __name__ == '__main__': dict(frames=frames, score=score)[sys.argv[1]](pathlib.Path(sys.argv[2]).resolve())
