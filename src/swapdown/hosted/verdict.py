"""The answer for one job: switch now, train one, or stay. It reads saved scores only."""

from dataclasses import dataclass

from swapdown.hosted.exam_schemas import Choice, Kind, Score, Verdict


@dataclass(frozen=True)
class Rule:
    """What every verdict is judged by, from swapdown.toml."""

    # The most a cheaper model may trail today's, even at the bad end of its likely range.
    max_drop: float
    min_cases: int
    # What a team pays to run a trained model by itself.
    gpu_usd_per_month: float


def close_enough(result: Score, max_drop: float) -> bool:
    """True when even the bad end of its likely gap to today's model is within the limit."""
    return result.gap_low is not None and result.gap_low >= -max_drop


def is_cheaper(result: Score, current: Score) -> bool:
    """True only when the cost of both is known and lower. An unknown cost proves nothing."""
    mine, theirs = result.cost_per_thousand, current.cost_per_thousand
    return mine is not None and theirs is not None and mine < theirs


def gpu_pays(current: Score, calls_per_month: int | None, rule: Rule) -> bool | None:
    """Whether a rented GPU costs less than today's model each month. None when nobody can say."""
    if current.cost_per_thousand is None or calls_per_month is None:
        return None
    return rule.gpu_usd_per_month < current.cost_per_thousand * calls_per_month / 1000


def decide(results: list[Score], cases: int, calls_per_month: int | None, rule: Rule) -> Verdict:
    """Switch to a cheaper model that keeps up. If none does, train one, but only if it pays."""
    current = next((result for result in results if result.kind == Kind.CURRENT), None)
    others = [result for result in results if result.kind != Kind.CURRENT]
    if current is None:
        reason = "Today's model has not taken this exam, so there is nothing to compare against."
        return Verdict(choice=Choice.NOT_YET, reason=reason)
    if cases < rule.min_cases:
        reason = f"The exam has {cases} cases. At least {rule.min_cases} are needed for a verdict."
        return Verdict(choice=Choice.NOT_YET, reason=reason)
    close = [result for result in others if close_enough(result, rule.max_drop)]
    ready = [result for result in close if is_cheaper(result, current)]
    if ready:
        # A ready-made model needs no upkeep, so it wins over a trained one.
        best = max(ready, key=lambda result: (result.kind == Kind.READY_MADE, result.score))
        return Verdict(choice=Choice.SWITCH, label=best.label, reason=switch_reason(best, rule))
    unpriced = [result for result in close if result.kind == Kind.READY_MADE]
    if unpriced and current.cost_per_thousand is None:
        best = max(unpriced, key=lambda result: result.score)
        reason = (
            f"{best.label} keeps up, but nobody knows what today's model costs. Send cost_usd "
            "with your calls, then compare again."
        )
        return Verdict(choice=Choice.NOT_YET, label=best.label, reason=reason)
    return decide_on_training(others, gpu_pays(current, calls_per_month, rule), rule)


def decide_on_training(others: list[Score], pays: bool | None, rule: Rule) -> Verdict:
    """The answer when no ready-made model will do. Training needs a GPU, so the GPU must pay."""
    trained = [result for result in others if result.kind == Kind.TRAINED]
    if trained:
        best = max(trained, key=lambda result: result.score)
        if pays and close_enough(best, rule.max_drop):
            reason = f"{best.label} keeps up, and a GPU for it costs less than today's model."
            return Verdict(choice=Choice.SWITCH, label=best.label, reason=reason)
        return Verdict(choice=Choice.STAY, label=best.label, reason=stay_reason(best, rule))
    points = f"{rule.max_drop * 100:.0f} points"
    tried = f"No cheaper model is sure to stay within {points} of today's model."
    if pays is None:
        reason = f"{tried} Say how often this job runs, to see whether training one would pay."
        return Verdict(choice=Choice.NOT_YET, reason=reason)
    if pays:
        reason = (
            f"{tried} A trained one on your own GPU would cost less each month than you pay now."
        )
        return Verdict(choice=Choice.TRAIN, reason=reason)
    reason = f"{tried} Training one would not pay: its GPU costs more each month than you pay now."
    return Verdict(choice=Choice.STAY, reason=reason)


def switch_reason(best: Score, rule: Rule) -> str:
    """Why this model can take over."""
    how = "without any training" if best.kind == Kind.READY_MADE else "after training"
    worst = max(0.0, -best.gap_low) * 100
    return (
        f"{best.label} keeps up with today's model {how}, and costs less. At worst it trails by "
        f"{worst:.1f} points, inside the {rule.max_drop * 100:.0f} allowed."
    )


def stay_reason(best: Score, rule: Rule) -> str:
    """Why the best trained model can't take over yet."""
    if close_enough(best, rule.max_drop):
        return f"{best.label} keeps up, but nothing shows it is cheaper to run."
    return f"{best.label} was trained for this job, and still may trail by too much."
