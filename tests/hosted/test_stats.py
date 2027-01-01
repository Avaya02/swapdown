import pytest

from swapdown.hosted.stats import likely_gap, likely_range


def test_the_range_holds_the_score_and_narrows_with_more_questions() -> None:
    low, high = likely_range(90, 100)
    assert (low, high) == (pytest.approx(0.826, abs=0.001), pytest.approx(0.945, abs=0.001))
    wider_low, wider_high = likely_range(9, 10)
    assert wider_low < low < 0.9 < high < wider_high


def test_a_perfect_score_is_not_certain() -> None:
    low, high = likely_range(20, 20)
    assert low == pytest.approx(0.839, abs=0.001)
    assert high == pytest.approx(1)


def test_the_gap_counts_only_questions_where_the_two_differ() -> None:
    todays = [True] * 110 + [False] * 10
    low, high = likely_gap(todays, todays)
    assert low == -high
    # Within 5 points, yet not zero: 120 questions can't prove that two models are the same.
    assert -0.05 < low < 0
    worse = [False] * 12 + todays[12:]
    low, high = likely_gap(worse, todays)
    assert low < -0.1 < high < 0


def test_a_few_questions_leave_a_wide_gap() -> None:
    low, _ = likely_gap([True] * 20, [True] * 20)
    assert low < -0.05
