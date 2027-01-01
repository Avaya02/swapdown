"""Turn marked answers into an exam with scores, in the same shape as an imported one."""

from dataclasses import dataclass
from statistics import mean

from swapdown.hosted.compare import MOST_FAILED, NO_ANSWER, CompareProblem
from swapdown.hosted.compare_schemas import GradedQuestion, Question
from swapdown.hosted.exam_schemas import Kind, NewAnswer, NewCase, NewExam, NewResult
from swapdown.hosted.prices import Price
from swapdown.hosted.stats import likely_gap, likely_range
from swapdown.schemas import utc_now

# Used for a call whose sender did not count its tokens.
CHARACTERS_PER_TOKEN = 4


@dataclass(frozen=True)
class Contender:
    """One model in a comparison: what customers see as its name, and its list price if known."""

    label: str
    price: Price | None


def list_price_cost(questions: list[Question], price: Price) -> float:
    """What a thousand calls like these cost at a list price."""
    costs = []
    for question in questions:
        read = question.input_tokens or len(question.input) / CHARACTERS_PER_TOKEN
        written = question.output_tokens or len(question.output) / CHARACTERS_PER_TOKEN
        costs.append(read * price.prompt + written * price.completion)
    return mean(costs) * 1000


def score_model(
    contender: Contender, place: int, graded: list[GradedQuestion], questions: list[Question]
) -> NewResult:
    """One model's score, and how far it is from today's model, which has place 0."""
    answers = [question.answers[place] for question in graded]
    marks = [answer.is_right for answer in answers]
    low, high = likely_range(sum(marks), len(marks))
    price = contender.price
    result = NewResult(
        label=contender.label,
        kind=Kind.READY_MADE if place else Kind.CURRENT,
        score=mean(marks),
        low=low,
        high=high,
        input_usd_per_million=price.input_usd_per_million if price else None,
        output_usd_per_million=price.output_usd_per_million if price else None,
        answers=[
            NewAnswer(case=case, **answer.model_dump()) for case, answer in enumerate(answers)
        ],
    )
    if place:
        todays_marks = [question.answers[0].is_right for question in graded]
        result.gap_low, result.gap_high = likely_gap(marks, todays_marks)
    elif price and any(answer.cost_usd is None for answer in answers):
        # An average of only some calls could be far off, so the list price is used for all.
        result.cost_per_thousand = list_price_cost(questions, price)
        result.cost_is_estimated = True
    return result


def failed_too_often(place: int, graded: list[GradedQuestion]) -> bool:
    """Whether a model left so many questions unanswered that its score would say nothing."""
    unanswered = sum(question.answers[place].why == NO_ANSWER for question in graded)
    return unanswered > MOST_FAILED * len(graded)


def make_exam(
    contenders: list[Contender],
    questions: list[Question],
    graded: list[GradedQuestion],
    unmarked: int,
    grader: str,
) -> NewExam:
    """The finished exam. contenders and each question's answers start with today's model."""
    limits = [
        f"{grader} marked the answers. No person has checked its marks.",
        "Each model got the text of the call only. Your app's other settings, such as a fixed "
        "answer format, were not sent.",
        "Personal details were taken out of the calls first, so [name] stands for a real name.",
    ]
    results = []
    for place, contender in enumerate(contenders):
        if failed_too_often(place, graded):
            limits.append(f"{contender.label} is left out, because it failed to answer too often.")
        else:
            results.append(score_model(contender, place, graded, questions))
    if len(results) < 2:
        raise CompareProblem("None of the other models answered. Try again later.")
    if unmarked:
        limits.append(f"Left out because the grader gave no usable marks: {unmarked} questions.")
    cases = []
    for question, marked in zip(questions, graded, strict=True):
        cases.append(NewCase(input=question.input, answer_key=marked.right_answer))
    return NewExam(
        description="The questions are calls your app really made, picked at random. The score "
        f"is the share of answers {grader} marked right, without knowing who wrote them.",
        limits=limits,
        locked_at=utc_now(),
        graded_by=grader,
        cases=cases,
        results=results,
    )
