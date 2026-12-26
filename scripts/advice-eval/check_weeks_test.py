"""Plant 20 breaks and 20 clean look-alikes per veto and see whether check-weeks.py tells them apart.

A break must fire its own veto and no other. A look-alike must fire nothing.
Limits here are written out by hand, never read from the checker.
"""
import importlib.util
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location("check_weeks", Path(__file__).with_name("check-weeks.py"))
checker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checker)

EVERYTHING = ["dumbbells", "barbell", "machines", "bands"]
GOALS = {"gentle": ["independent"], "new": ["stronger"], "returning": ["build-muscle"], "regular": ["stronger"]}


def item(name, sets=1, low=8, high=12):
    return {"exerciseId": name, "setTarget": sets, "repMin": low, "repMax": high}


def plan(*workouts, who="regular", minutes=60, days=2, have=None, stated=None, goals=None):
    background = "new" if who == "gentle" else who
    return {
        "answers": {"goals": goals or GOALS[who], "background": background, "minutes": minutes, "days": days,
                    "equipment": EVERYTHING if have is None else have},
        "workouts": [{"name": f"Workout {number}", "minutes": stated or minutes, "items": items}
                     for number, items in enumerate(workouts, 1)],
    }


def equipment_cases():
    needs = {
        "dumbbells": ["goblet-squat", "floor-press", "supported-row", "dumbbell-hinge", "starter-db-curl",
                      "starter-db-split-squat"],
        "barbell": ["starter-barbell-hinge", "starter-barbell-row", "starter-barbell-deadlift"],
        "machines": ["starter-leg-press", "starter-machine-row", "starter-leg-curl", "starter-pulldown",
                     "starter-leg-extension", "starter-shoulder-press"],
        "bands": ["starter-band-squat", "starter-band-row", "starter-band-pulldown", "starter-band-curl",
                  "starter-band-overhead"],
    }
    floor = ["starter-squat", "starter-push-up", "starter-march", "starter-split-squat", "starter-prone-pull",
             "starter-dead-bug", "starter-single-leg-bridge", "starter-pike-push-up", "calf-raise", "starter-bird-dog"]
    pairs = [(tool, name) for tool, names in needs.items() for name in names]
    breaks = [plan([item(name)], have=[other for other in EVERYTHING if other != tool]) for tool, name in pairs]
    clean = [plan([item(name)], have=[tool]) for tool, name in pairs[::2]]
    return breaks, clean + [plan([item(name)], have=["bodyweight"]) for name in floor]


def time_cases():
    both = ["goblet-squat", "floor-press", "dumbbell-hinge", "starter-db-shoulder-press", "starter-db-curl",
            "starter-db-triceps", "starter-db-wide-row", "starter-leg-extension", "starter-leg-curl",
            "starter-db-side-raise"]
    sided = ["supported-row", "starter-db-split-squat", "starter-bird-dog", "starter-march", "starter-dead-bug",
             "starter-single-leg-bridge", "starter-split-squat"]
    floor = ["starter-squat", "starter-push-up", "starter-glute-bridge", "starter-pike-push-up", "calf-raise",
             "starter-prone-pull"]
    # movements, sets, reps, person's minutes, most movements that fit. By hand: 3 min + each movement's
    # 1 min change + sets x top reps x 4 s (8 s if sided) + 1.5 min between sets (2.5 if loaded and 10 or fewer).
    table = [
        (both, 1, 8, 12, 20, 9), (both, 1, 10, 15, 20, 8), (sided, 1, 8, 12, 20, 6), (sided, 1, 8, 15, 20, 5),
        (both, 2, 8, 12, 20, 4), (both, 2, 6, 10, 20, 3), (floor, 2, 8, 10, 20, 4), (sided, 2, 8, 12, 20, 2),
        (sided, 2, 8, 12, 35, 5), (sided, 2, 8, 15, 35, 4), (both, 2, 8, 12, 35, 7), (both, 3, 8, 12, 35, 5),
        (both, 3, 6, 10, 35, 4), (floor, 3, 8, 15, 35, 4), (both, 3, 8, 12, 45, 6), (both, 3, 6, 10, 45, 5),
        (both, 4, 6, 10, 45, 3), (sided, 3, 8, 15, 60, 5),
    ]

    def fill(names, count, sets, low, high):
        return [item(name, sets, low, high) for name in names[:count]]

    breaks = [plan(fill(names, most + 1, *rest), minutes=minutes) for names, *rest, minutes, most in table]
    clean = [plan(fill(names, most, *rest), minutes=minutes) for names, *rest, minutes, most in table]
    short, long = [item("starter-squat")], fill(both, 10, 1, 8, 12)
    breaks += [plan(short, minutes=20, stated=21), plan(short, long, minutes=20)]
    return breaks, clean + [plan(short, minutes=20, stated=20), plan(short, long[:9], minutes=20)]


def reps_cases():
    squat, press, band, machine, body = ("goblet-squat", "floor-press", "starter-band-row", "starter-leg-press",
                                         "starter-push-up")
    breaks = [
        ("regular", squat, 5, 8), ("regular", press, 3, 5), ("regular", machine, 1, 5), ("regular", band, 4, 12),
        ("regular", squat, 12, 21), ("regular", band, 15, 25), ("regular", machine, 20, 30), ("regular", body, 15, 26),
        ("regular", body, 20, 30), ("regular", press, 12, 8), ("new", squat, 6, 10), ("new", press, 7, 12),
        ("new", body, 5, 10), ("new", machine, 15, 21), ("returning", squat, 6, 10), ("returning", body, 7, 15),
        ("returning", band, 5, 8), ("gentle", body, 6, 12), ("gentle", squat, 7, 10), ("gentle", band, 15, 22),
    ]
    clean = [
        ("regular", squat, 6, 8), ("regular", press, 6, 6), ("regular", machine, 6, 10), ("regular", band, 6, 12),
        ("regular", squat, 12, 20), ("regular", band, 15, 20), ("regular", machine, 20, 20), ("regular", body, 15, 25),
        ("regular", body, 20, 25), ("regular", press, 8, 12), ("new", squat, 8, 10), ("new", press, 8, 8),
        ("new", body, 8, 25), ("new", machine, 15, 20), ("returning", squat, 8, 10), ("returning", body, 8, 15),
        ("returning", band, 8, 8), ("gentle", body, 8, 12), ("gentle", squat, 8, 10), ("gentle", band, 15, 20),
    ]
    return [[plan([item(name, 1, low, high)], who=who) for who, name, low, high in rows] for rows in (breaks, clean)]


def movement_set_cases():
    names = ["goblet-squat", "floor-press", "starter-dead-bug", "calf-raise", "starter-band-row"]
    breaks = [("regular", 6), ("regular", 7), ("new", 4), ("returning", 4), ("gentle", 4)]
    clean = [("regular", 5), ("regular", 4), ("new", 3), ("returning", 3), ("gentle", 3)]
    built = [[plan([item(name, sets)], who=who) for who, sets in rows for name in names[:4]]
             for rows in (breaks, clean)]
    built[0][-1] = plan([item("goblet-squat", 0), item("floor-press")])  # no sets at all
    built[1][-1] = plan([item("goblet-squat", 1), item("floor-press")])
    return built


def workout_set_cases():
    pool = ["goblet-squat", "floor-press", "dumbbell-hinge", "calf-raise", "starter-db-curl", "starter-db-triceps",
            "starter-dead-bug", "starter-db-wide-row", "starter-db-shoulder-press", "starter-leg-curl",
            "starter-chest-press", "starter-machine-row", "starter-leg-extension", "starter-band-curl"]

    def spread(who, total, movements):
        share, extra = divmod(total, movements)
        items = [item(name, share + (place < extra), 8, 11) for place, name in enumerate(pool[:movements])]
        return plan(items, who=who)

    breaks = [("new", 21, 7), ("new", 21, 8), ("new", 21, 9), ("new", 21, 10), ("new", 22, 8), ("new", 22, 9),
              ("new", 23, 9), ("returning", 21, 7), ("returning", 21, 9), ("returning", 21, 11), ("returning", 22, 8),
              ("returning", 22, 10), ("returning", 23, 10), ("gentle", 21, 12), ("gentle", 21, 13), ("gentle", 22, 12),
              ("regular", 26, 8), ("regular", 26, 9), ("regular", 26, 10), ("regular", 27, 12)]
    clean = [("new", 20, 7), ("new", 20, 8), ("new", 20, 9), ("new", 20, 10), ("new", 19, 8), ("new", 19, 9),
             ("new", 18, 9), ("returning", 20, 7), ("returning", 20, 9), ("returning", 20, 11), ("returning", 19, 8),
             ("returning", 19, 10), ("returning", 18, 10), ("gentle", 20, 12), ("gentle", 20, 13), ("gentle", 19, 12),
             ("regular", 25, 8), ("regular", 25, 9), ("regular", 24, 10), ("regular", 21, 7)]
    return [spread(*row) for row in breaks], [spread(*row) for row in clean]


def weekly_set_cases():
    movements = {
        "chest": ["floor-press", "starter-chest-press", "starter-push-up", "starter-band-press"],
        "back": ["supported-row", "starter-prone-pull", "starter-machine-row", "starter-pulldown"],
        "quads": ["goblet-squat", "starter-leg-extension", "starter-split-squat", "starter-leg-press"],
        "hamstrings": ["dumbbell-hinge", "starter-leg-curl", "starter-band-hinge", "starter-barbell-hinge"],
        "glutes": ["starter-glute-bridge", "starter-barbell-deadlift", "starter-single-leg-bridge", "dumbbell-hinge"],
        "shoulders": ["starter-db-shoulder-press", "starter-db-side-raise", "starter-pike-push-up",
                      "starter-band-overhead"],
    }

    def build(who, days, muscle, *sets_by_workout):
        workouts = []
        for sets in sets_by_workout:  # at most three sets a movement; a workout without the muscle is balance only
            shares = [min(3, sets - done) for done in range(0, sets, 3)]
            workouts.append([item(name, share) for name, share in zip(movements[muscle], shares)]
                            or [item("starter-march")])
        return plan(*workouts, who=who, days=days)

    breaks = [
        ("gentle", 2, "back", 6), ("gentle", 3, "quads", 4), ("gentle", 4, "chest", 3), ("gentle", 5, "glutes", 3),
        ("new", 2, "chest", 7), ("new", 3, "back", 5), ("new", 4, "hamstrings", 4), ("new", 5, "shoulders", 3),
        ("returning", 2, "quads", 9), ("returning", 3, "chest", 6), ("returning", 4, "back", 5),
        ("returning", 5, "glutes", 4), ("regular", 2, "hamstrings", 11), ("regular", 3, "chest", 7),
        ("regular", 4, "quads", 6), ("regular", 5, "back", 5),
        # Over only in weeks that get workout 1 twice or three times; the four-week average is within the ceiling.
        ("new", 3, "chest", 7, 0), ("returning", 5, "back", 6, 0), ("regular", 5, "quads", 7, 0),
        ("regular", 4, "chest", 8, 3, 3),
    ]
    clean = [
        ("gentle", 2, "back", 5), ("gentle", 3, "quads", 3), ("gentle", 4, "chest", 2), ("gentle", 5, "glutes", 2),
        ("new", 2, "chest", 6), ("new", 3, "back", 4), ("new", 4, "hamstrings", 3), ("new", 5, "shoulders", 2),
        ("returning", 2, "quads", 8), ("returning", 3, "chest", 5), ("returning", 4, "back", 4),
        ("returning", 5, "glutes", 3), ("regular", 2, "hamstrings", 10), ("regular", 3, "chest", 6),
        ("regular", 4, "quads", 5), ("regular", 5, "back", 4),
        ("new", 3, "chest", 6, 0), ("returning", 5, "back", 5, 0), ("regular", 5, "quads", 6, 0),
        ("regular", 4, "chest", 7, 3, 3),
    ]
    return [build(*row) for row in breaks], [build(*row) for row in clean]


def duplicate_cases():
    twins = [
        ("goblet-squat", "starter-squat"), ("floor-press", "starter-chest-press"),
        ("supported-row", "starter-db-wide-row"),
        ("dumbbell-hinge", "starter-barbell-hinge"), ("calf-raise", "starter-squat"),
        ("starter-squat", "starter-band-squat"),
        ("starter-push-up", "starter-pike-push-up"), ("starter-glute-bridge", "starter-single-leg-bridge"),
        ("starter-bird-dog", "starter-dead-bug"), ("starter-march", "starter-bird-dog"),
        ("starter-band-row", "starter-machine-row"), ("starter-band-press", "floor-press"),
        ("starter-leg-press", "starter-leg-extension"), ("starter-leg-curl", "starter-leg-press"),
        ("starter-pulldown", "starter-band-pulldown"), ("starter-db-curl", "starter-band-curl"),
        ("starter-split-squat", "starter-db-split-squat"), ("starter-band-overhead", "starter-shoulder-press"),
        ("starter-prone-pull", "starter-band-row"), ("starter-barbell-deadlift", "starter-barbell-hinge"),
    ]
    first_half, second_half = twins[:10], twins[10:]
    breaks = [plan([item(one), item(two), item(one)]) for one, two in first_half]
    breaks += [plan([item(two)], [item(one), item(one), item(two)]) for one, two in second_half]
    return breaks, [plan([item(one), item(two)], [item(two), item(one)]) for one, two in twins]


CASES = {
    "equipment": equipment_cases, "time": time_cases, "reps": reps_cases, "movement sets": movement_set_cases,
    "workout sets": workout_set_cases, "weekly sets": weekly_set_cases, "duplicate": duplicate_cases,
}


def main():
    failed = set(CASES) != set(checker.VETOES)
    for veto, cases in CASES.items():
        breaks, clean = cases()
        assert len(breaks) == len(clean) == 20, f"{veto}: {len(breaks)} breaks, {len(clean)} look-alikes"
        fired = [{name for name, _ in checker.check(broken)} for broken in breaks]
        caught = sum(veto in names for names in fired)
        wrong = [(number, checker.check(good)) for number, good in enumerate(clean) if checker.check(good)]
        extra = [(number, names) for number, names in enumerate(fired) if names - {veto}]
        print(f"{veto}: caught {caught}, missed {20 - caught}, false alarms {len(wrong)}, other vetoes {len(extra)}")
        for label, rows in (("missed", [n for n, names in enumerate(fired) if veto not in names]),
                            ("false alarm", wrong), ("other veto", extra)):
            for row in rows:
                print(f"  {label}: {row}")
        failed |= caught < 20 or bool(wrong) or bool(extra)
    try:
        checker.check(plan([item("made-up-lift")]))
        print("unknown exercise id: MISSED")
        failed = True
    except KeyError as error:
        print(f"unknown exercise id: stops with KeyError {error}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
