from swapdown.hosted.exam_schemas import Choice, Kind, Score
from swapdown.hosted.verdict import Rule, close_enough, decide, is_cheaper

RULE = Rule(max_drop=0.05, min_cases=100, gpu_usd_per_month=400)


def make_score(label: str, kind: Kind, score: float = 0.8, **fields: float) -> Score:
    return Score(label=label, kind=kind, score=score, low=0, high=1, **fields)


BIG = make_score("Big", Kind.CURRENT, 0.9, cost_per_thousand=4)
CHEAP = {"cost_per_thousand": 1}


def choose(
    *others: Score, cases: int = 100, calls_per_month: int | None = 200_000
) -> tuple[Choice, str | None]:
    """The verdict beside a model that costs $4 per 1,000 calls, so $800 a month unless told."""
    verdict = decide([BIG, *others], cases, calls_per_month, RULE)
    return verdict.choice, verdict.label


def test_close_enough_looks_at_the_bad_end_of_the_range() -> None:
    assert close_enough(make_score("A", Kind.READY_MADE, gap_low=-0.05, gap_high=0.1), 0.05)
    assert not close_enough(make_score("A", Kind.READY_MADE, gap_low=-0.051, gap_high=0.1), 0.05)
    assert not close_enough(make_score("A", Kind.READY_MADE), 0.05)


def test_cheaper_needs_both_costs_known_and_a_lower_one() -> None:
    assert is_cheaper(make_score("A", Kind.READY_MADE, **CHEAP), BIG)
    assert not is_cheaper(make_score("A", Kind.READY_MADE), BIG)
    assert not is_cheaper(make_score("A", Kind.READY_MADE, cost_per_thousand=4), BIG)
    assert not is_cheaper(BIG, make_score("A", Kind.CURRENT))


def test_switch_to_the_best_ready_made_model_before_a_trained_one() -> None:
    fair = make_score("Fair", Kind.READY_MADE, 0.86, gap_low=-0.05, **CHEAP)
    good = make_score("Good", Kind.READY_MADE, 0.88, gap_low=-0.04, **CHEAP)
    ours = make_score("Ours", Kind.TRAINED, 0.95, gap_low=0.01, **CHEAP)
    assert choose(fair, ours, good) == (Choice.SWITCH, "Good")
    assert choose(ours) == (Choice.SWITCH, "Ours")


def test_a_close_model_that_costs_more_is_not_a_reason_to_switch() -> None:
    assert choose(make_score("Dear", Kind.READY_MADE, gap_low=0, cost_per_thousand=9))[0] == (
        Choice.TRAIN
    )


def test_train_when_nothing_is_close_and_stay_when_that_failed_too() -> None:
    far = make_score("Far", Kind.READY_MADE, gap_low=-0.4, **CHEAP)
    assert choose(far) == (Choice.TRAIN, None)
    assert choose(far, make_score("Ours", Kind.TRAINED, gap_low=-0.2)) == (Choice.STAY, "Ours")


def test_training_is_suggested_only_when_its_gpu_costs_less_than_today() -> None:
    far = make_score("Far", Kind.READY_MADE, gap_low=-0.4, **CHEAP)
    assert choose(far, calls_per_month=100_001) == (Choice.TRAIN, None)
    assert choose(far, calls_per_month=100_000) == (Choice.STAY, None)
    assert choose(far, calls_per_month=None) == (Choice.NOT_YET, None)


def test_a_trained_model_takes_over_only_when_its_gpu_pays() -> None:
    ours = make_score("Ours", Kind.TRAINED, 0.9, gap_low=0)
    assert choose(ours) == (Choice.SWITCH, "Ours")
    for calls_per_month in (1000, None):
        verdict = decide([BIG, ours], 100, calls_per_month, RULE)
        assert verdict.choice == Choice.STAY
        assert "nothing shows it is cheaper" in verdict.reason


def test_a_model_that_keeps_up_is_named_when_todays_cost_is_unknown() -> None:
    good = make_score("Good", Kind.READY_MADE, gap_low=0, **CHEAP)
    verdict = decide([make_score("Big", Kind.CURRENT), good], 100, 1000, RULE)
    assert (verdict.choice, verdict.label) == (Choice.NOT_YET, "Good")
    assert "cost_usd" in verdict.reason


def test_no_verdict_from_a_small_exam_or_without_todays_model() -> None:
    good = make_score("Good", Kind.READY_MADE, gap_low=0, **CHEAP)
    assert choose(good, cases=99)[0] == Choice.NOT_YET
    assert decide([good], 100, None, RULE).choice == Choice.NOT_YET
