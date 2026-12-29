"""The answer for one job: switch now, train one, or stay. It reads saved scores only."""

from swapdown.hosted.exam_schemas import Choice, Kind, Score, Verdict


def close_enough(result: Score, max_drop: float) -> bool:
    """True when even the bad end of its likely gap to today's model is within the limit."""
    return result.gap_low is not None and result.gap_low >= -max_drop


def is_cheaper(result: Score, current: Score) -> bool:
    """True only when both list prices are known and lower. An unknown price proves nothing."""
    pairs = [
        (result.input_usd_per_million, current.input_usd_per_million),
        (result.output_usd_per_million, current.output_usd_per_million),
    ]
    return all(mine is not None and theirs is not None and mine < theirs for mine, theirs in pairs)


def decide(results: list[Score], cases: int, max_drop: float, min_cases: int) -> Verdict:
    """Switch to a cheaper model that keeps up. If none does, train one. If that failed, stay."""
    current = [result for result in results if result.kind == Kind.CURRENT]
    others = [result for result in results if result.kind != Kind.CURRENT]
    if not current:
        reason = "Today's model has not taken this exam, so there is nothing to compare against."
        return Verdict(choice=Choice.NOT_YET, reason=reason)
    if cases < min_cases:
        reason = f"The exam has {cases} cases. At least {min_cases} are needed for a verdict."
        return Verdict(choice=Choice.NOT_YET, reason=reason)
    ready = [r for r in others if close_enough(r, max_drop) and is_cheaper(r, current[0])]
    if ready:
        # A ready-made model needs no upkeep, so it wins over a trained one.
        best = max(ready, key=lambda result: (result.kind == Kind.READY_MADE, result.score))
        return Verdict(choice=Choice.SWITCH, label=best.label, reason=switch_reason(best, max_drop))
    trained = [result for result in others if result.kind == Kind.TRAINED]
    if not trained:
        reason = "No cheaper model came close enough, and none has been trained on this job yet."
        return Verdict(choice=Choice.TRAIN, reason=reason)
    best = max(trained, key=lambda result: result.score)
    return Verdict(choice=Choice.STAY, label=best.label, reason=stay_reason(best, max_drop))


def switch_reason(best: Score, max_drop: float) -> str:
    """Why this model can take over."""
    how = "without any training" if best.kind == Kind.READY_MADE else "after training"
    worst = max(0.0, -best.gap_low) * 100
    return (
        f"{best.label} keeps up with today's model {how}, and its list price is lower. At worst "
        f"it trails by {worst:.1f} points, inside the {max_drop * 100:.0f} allowed."
    )


def stay_reason(best: Score, max_drop: float) -> str:
    """Why the best trained model can't take over yet."""
    if close_enough(best, max_drop):
        return f"{best.label} keeps up, but nothing shows it is cheaper to run."
    return f"{best.label} was trained for this job, and still may trail by too much."
