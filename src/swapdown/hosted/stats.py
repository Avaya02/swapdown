"""How sure a score is. Every answer is marked right or wrong, so these are shares of a count."""

from math import sqrt

# Covers the true value 19 times out of 20.
SPREAD = 1.96


def likely_range(right: int, total: int) -> tuple[float, float]:
    """Where the true share of right answers likely lies (Wilson's interval)."""
    share = right / total
    centre = share + SPREAD**2 / (2 * total)
    margin = SPREAD * sqrt(share * (1 - share) / total + SPREAD**2 / (4 * total**2))
    scale = 1 + SPREAD**2 / total
    return max(0.0, (centre - margin) / scale), min(1.0, (centre + margin) / scale)


def likely_gap(marks: list[bool], todays_marks: list[bool]) -> tuple[float, float]:
    """Where a model's true gap to today's model likely lies, on the same questions.

    Only questions where the two differ say anything. Half a question is added to each of the four
    outcomes (Agresti and Min), so a few questions with no difference don't look like certainty.
    """
    pairs = list(zip(marks, todays_marks, strict=True))
    total = len(pairs) + 2
    gained = (pairs.count((True, False)) + 0.5) / total
    lost = (pairs.count((False, True)) + 0.5) / total
    gap = gained - lost
    margin = SPREAD * sqrt((gained + lost - gap**2) / total)
    return max(-1.0, gap - margin), min(1.0, gap + margin)
