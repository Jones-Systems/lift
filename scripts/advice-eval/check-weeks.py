"""Check weekly plans against the frozen vetoes, using this file's own tables.

Usage: check-weeks.py PLANS.json [--describe]
Exits 1 if any veto fires. --describe prints medians and judges nothing. Ceilings are house limits.
"""
import json
import sys
from collections import Counter, defaultdict, namedtuple
from pathlib import Path
from statistics import median

# kind/pattern/muscles whose sets count 1/muscles whose sets count 0.5
KINDS = """squat/lower/quads/glutes hinge/lower/hamstrings+glutes/back bridge/lower/glutes/hamstrings
    extension/lower/quads/ leg-curl/lower/hamstrings/ calf/lower/calves/ press/push/chest/triceps+shoulders
    overhead/push/shoulders/triceps pull/pull/back/biceps light-pull/light-pull/back/biceps
    side-raise/arms/shoulders/ curl/arms/biceps/ triceps/arms/triceps/ trunk/trunk/trunk/ balance/balance//"""
# Movements by the equipment they need, as kind:id. A floor and a wall are always there. * = once per side.
MOVEMENTS = {
    "dumbbells": """squat:goblet-squat squat:starter-db-split-squat* hinge:dumbbell-hinge press:floor-press
        overhead:starter-db-shoulder-press pull:supported-row* pull:starter-db-wide-row
        side-raise:starter-db-side-raise curl:starter-db-curl triceps:starter-db-triceps""",
    "barbell": "hinge:starter-barbell-hinge hinge:starter-barbell-deadlift pull:starter-barbell-row",
    "machines": """squat:starter-leg-press extension:starter-leg-extension leg-curl:starter-leg-curl
        press:starter-chest-press overhead:starter-shoulder-press pull:starter-machine-row pull:starter-pulldown""",
    "bands": """squat:starter-band-squat hinge:starter-band-hinge press:starter-band-press curl:starter-band-curl
        overhead:starter-band-overhead pull:starter-band-row pull:starter-band-pulldown""",
    "floor": """squat:starter-squat squat:starter-split-squat* bridge:starter-glute-bridge calf:calf-raise
        bridge:starter-single-leg-bridge* press:starter-push-up overhead:starter-pike-push-up trunk:starter-dead-bug*
        light-pull:starter-prone-pull trunk:starter-bird-dog* balance:starter-march*""",
}
Exercise = namedtuple("Exercise", "needs sided pattern direct indirect")
MUSCLES = {kind: (pattern, *(muscles.split("+") if muscles else [] for muscles in counted))
           for kind, pattern, *counted in (word.split("/") for word in KINDS.split())}
EXERCISES = {name.rstrip("*"): Exercise(needs, "*" in name, *MUSCLES[kind]) for needs, names in MOVEMENTS.items()
             for kind, name in (word.split(":") for word in names.split())}
TRAINING_DAYS = {2: (0, 3), 3: (0, 2, 4), 4: (0, 1, 3, 4), 5: (0, 1, 2, 3, 4)}
LIMITS = {"new": (8, 3, 20), "returning": (8, 3, 20), "regular": (6, 5, 25)}  # least reps, sets a movement, a workout
WEEKLY_CEILING = {"gentle": 10, "new": 12, "returning": 16, "regular": 20}
VETOES = ("equipment", "time", "reps", "movement sets", "workout sets", "weekly sets", "duplicate")


def estimated_seconds(workout):
    seconds = 180
    for item in workout["items"]:
        exercise = EXERCISES[item["exerciseId"]]
        rest = 150 if exercise.needs != "floor" and item["repMax"] <= 10 else 90
        seconds += 60 + item["setTarget"] * (item["repMax"] * (8 if exercise.sided else 4) + rest) - rest
    return seconds


def sessions(plan):
    """(day number, workout) for four weeks, taking workouts in turn."""
    days = [week * 7 + day for week in range(4) for day in TRAINING_DAYS[plan["answers"]["days"]]]
    return [(day, plan["workouts"][turn % len(plan["workouts"])]) for turn, day in enumerate(days)]


def check(plan):
    """Return [(veto, detail)] for one plan. Malformed plans raise."""
    answers, found = plan["answers"], []
    owned, goals = {"floor", *answers["equipment"]}, set(answers["goals"])
    gentle = goals & {"independent", "keep-up-family"} and "build-muscle" not in goals
    group = "gentle" if gentle and answers["background"] != "regular" else answers["background"]
    least_reps, movement_limit, workout_limit = LIMITS[answers["background"]]
    if owned - {*MOVEMENTS, "bodyweight"} or not all(workout["items"] for workout in plan["workouts"]):
        raise ValueError(f"unknown equipment or empty workout: {plan}")
    for workout in plan["workouts"]:
        ids = [item["exerciseId"] for item in workout["items"]]
        for item in workout["items"]:
            name, low, high, sets = item["exerciseId"], item["repMin"], item["repMax"], item["setTarget"]
            needs = EXERCISES[name].needs  # an unknown id raises KeyError with its name
            if needs not in owned:
                found.append(("equipment", f"{name} needs {needs}; has {sorted(owned)}"))
            if low < least_reps or high > (25 if needs == "floor" else 20) or low > high:
                found.append(("reps", f"{name} {low}-{high} for {group}"))
            if not 1 <= sets <= movement_limit:
                found.append(("movement sets", f"{name} {sets} sets; limit {movement_limit}"))
        total, seconds = sum(item["setTarget"] for item in workout["items"]), estimated_seconds(workout)
        if total > workout_limit:
            found.append(("workout sets", f"{workout['name']}: {total} sets; limit {workout_limit}"))
        if max(seconds, workout["minutes"] * 60) > answers["minutes"] * 60:
            found.append(("time", f"needs {seconds / 60:.1f}, says {workout['minutes']}, has {answers['minutes']} min"))
        found += [("duplicate", f"{workout['name']}: {name}") for name, times in Counter(ids).items() if times > 1]
    done, worst = sessions(plan), Counter()
    for start in range(22):  # every seven-day window inside 28 days
        items = [item for day, workout in done if start <= day < start + 7 for item in workout["items"]]
        worst |= Counter(muscle for item in items for muscle in EXERCISES[item["exerciseId"]].direct
                         for _ in range(item["setTarget"]))
    found += [("weekly sets", f"{muscle} {sets} in seven days; {group} ceiling {WEEKLY_CEILING[group]}")
              for muscle, sets in worst.items() if sets > WEEKLY_CEILING[group]]
    return found


def describe(plans):
    print("Medians, not judged. Weekly sets average four weeks. Face-down pull is 'light back', outside push:pull.")
    groups, designs = defaultdict(list), defaultdict(set)
    for plan in plans:
        week, done = Counter(), sessions(plan)
        for item in (item for _, workout in done for item in workout["items"]):
            exercise, sets = EXERCISES[item["exerciseId"]], item["setTarget"] / 4
            direct = "direct light" if exercise.pattern == "light-pull" else "direct"
            week.update({f"{direct} {muscle}": sets for muscle in exercise.direct})
            week.update({f"indirect {muscle}": sets / 2 for muscle in exercise.indirect})
            week[exercise.pattern] += sets
        week["upper"] = sum(week[pattern] for pattern in ("push", "pull", "light-pull", "arms"))
        for top, bottom in (("push", "pull"), ("upper", "lower")):
            week[f"{top}:{bottom}"] = week[top] / week[bottom] if week[bottom] else float("inf")
        week["minutes used (estimate)"] = sum(estimated_seconds(workout) for _, workout in done) / 60 / len(done)
        key = (plan["answers"]["background"], plan["answers"]["days"])
        groups[key].append(week)
        designs[key].add(json.dumps([workout["items"] for workout in plan["workouts"]], sort_keys=True))
    for key, weeks in sorted(groups.items()):
        print(f"\n{key[0]}, {key[1]} days: {len(weeks)} plans, {len(designs[key])} distinct")
        names = sorted({name for week in weeks for name in week if " " in name or ":" in name})
        print("  " + "; ".join(f"{name} {median(week[name] for week in weeks):.2f}" for name in names))
    print(f"\nDistinct plans overall: {len(set().union(*designs.values()))}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    plans, hits = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), defaultdict(list)
    for index, plan in enumerate(plans):
        for veto, detail in dict(reversed(check(plan))).items():  # one hit per plan and veto
            hits[veto].append(f"plan {plan.get('id', index)} {json.dumps(plan['answers'])}: {detail}")
    for veto in VETOES:
        print(f"{veto}: {len(hits[veto])} of {len(plans)} plans" + (f"\n  e.g. {hits[veto][0]}" if hits[veto] else ""))
    if "--describe" in sys.argv:
        describe(plans)
    sys.exit(1 if any(hits.values()) else 0)
