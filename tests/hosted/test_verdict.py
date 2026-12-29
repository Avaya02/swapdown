from swapdown.hosted.exam_schemas import Choice, Kind, Score
from swapdown.hosted.verdict import close_enough, decide, is_cheaper


def make_score(label: str, kind: Kind, score: float = 0.8, **fields: float) -> Score:
    return Score(label=label, kind=kind, score=score, low=0, high=1, **fields)


BIG = make_score("Big", Kind.CURRENT, 0.9, input_usd_per_million=1, output_usd_per_million=5)
CHEAP = {"input_usd_per_million": 0.1, "output_usd_per_million": 0.5}


def choose(*others: Score, cases: int = 100) -> tuple[Choice, str | None]:
    verdict = decide([BIG, *others], cases, 0.05, 100)
    return verdict.choice, verdict.label


def test_close_enough_looks_at_the_bad_end_of_the_range() -> None:
    assert close_enough(make_score("A", Kind.READY_MADE, gap_low=-0.05, gap_high=0.1), 0.05)
    assert not close_enough(make_score("A", Kind.READY_MADE, gap_low=-0.051, gap_high=0.1), 0.05)
    assert not close_enough(make_score("A", Kind.READY_MADE), 0.05)


def test_cheaper_needs_both_prices_known_and_lower() -> None:
    assert is_cheaper(make_score("A", Kind.READY_MADE, **CHEAP), BIG)
    assert not is_cheaper(make_score("A", Kind.READY_MADE), BIG)
    dear_output = {"input_usd_per_million": 0.1, "output_usd_per_million": 5}
    assert not is_cheaper(make_score("A", Kind.READY_MADE, **dear_output), BIG)


def test_switch_to_the_best_ready_made_model_before_a_trained_one() -> None:
    fair = make_score("Fair", Kind.READY_MADE, 0.86, gap_low=-0.05, **CHEAP)
    good = make_score("Good", Kind.READY_MADE, 0.88, gap_low=-0.04, **CHEAP)
    ours = make_score("Ours", Kind.TRAINED, 0.95, gap_low=0.01, **CHEAP)
    assert choose(fair, ours, good) == (Choice.SWITCH, "Good")
    assert choose(ours) == (Choice.SWITCH, "Ours")


def test_a_close_model_that_costs_more_is_not_a_reason_to_switch() -> None:
    dear = {"input_usd_per_million": 2, "output_usd_per_million": 9}
    assert choose(make_score("Dear", Kind.READY_MADE, gap_low=0, **dear))[0] == Choice.TRAIN


def test_train_when_nothing_is_close_and_stay_when_that_failed_too() -> None:
    far = make_score("Far", Kind.READY_MADE, gap_low=-0.4, **CHEAP)
    assert choose(far) == (Choice.TRAIN, None)
    assert choose(far, make_score("Ours", Kind.TRAINED, gap_low=-0.2)) == (Choice.STAY, "Ours")


def test_a_trained_model_with_no_known_cost_is_not_called_cheaper() -> None:
    ours = make_score("Ours", Kind.TRAINED, 0.9, gap_low=0)
    verdict = decide([BIG, ours], 100, 0.05, 100)
    assert verdict.choice == Choice.STAY
    assert "nothing shows it is cheaper" in verdict.reason


def test_no_verdict_from_a_small_exam_or_without_todays_model() -> None:
    good = make_score("Good", Kind.READY_MADE, gap_low=0, **CHEAP)
    assert choose(good, cases=99)[0] == Choice.NOT_YET
    assert decide([good], 100, 0.05, 100).choice == Choice.NOT_YET
