"""Ask several models the questions a job was really asked, and have a model mark the answers.

Nothing here reads or writes the database.
"""

import logging
import random
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor, as_completed

from swapdown.hosted.compare_schemas import Answer, GradedAnswer, GradedQuestion, Mark, Question
from swapdown.hosted.grade import ask_for_grades
from swapdown.hosted.label import split_question
from swapdown.models.base import ModelClient, ModelError

# OpenRouter gives a new account 20 calls a minute for each model. These waits, 5, 10, 20 and 40
# seconds and a little more, outlast that minute.
TRIES = 5
WAIT_SECONDS = 5.0
GRADING_TRIES = 3
# Past this share of failures, a model or a whole comparison says nothing fair.
MOST_FAILED = 0.1
NO_ANSWER = "It gave no answer."
logger = logging.getLogger(__name__)


class CompareProblem(Exception):
    """Raised when a comparison can't be finished. Its text is shown to the customer."""


def answer_question(client: ModelClient, instructions: str, question: str) -> Answer:
    """One model's answer. It is empty when the model failed every time."""
    for attempt in range(TRIES):
        try:
            response = client.complete(instructions, question)
        except ModelError as error:
            logger.warning("%s failed, try %s: %s", client.name, attempt + 1, error)
            if attempt + 1 < TRIES:
                # The random part keeps waiting calls from all coming back at once.
                time.sleep(WAIT_SECONDS * 2**attempt * random.uniform(1, 1.5))
            continue
        return Answer(
            output=response.text, latency_ms=response.latency_ms, cost_usd=response.cost_usd
        )
    return Answer(output="")


def grade_question(
    candidates: list[ModelClient], grader: ModelClient, question: Question
) -> tuple[GradedQuestion | None, float, float]:
    """Every model's marked answer, or None when nobody could mark them.

    Also what the answers cost, and what the marking cost.
    """
    instructions, asked = split_question(question.input)
    todays = question.model_dump(include=set(Answer.model_fields))
    answers = [Answer.model_validate(todays)]
    answers += [answer_question(client, instructions, asked) for client in candidates]
    asking_usd = sum(answer.cost_usd or 0 for answer in answers[1:])
    given = [answer.output for answer in answers if answer.output]
    for attempt in range(GRADING_TRIES):
        seed = f"{question.call_id}{attempt}"
        try:
            right_answer, marks, grading_usd = ask_for_grades(
                grader, instructions, asked, given, seed
            )
        except ModelError as error:
            logger.warning("Grading failed, try %s: %s", attempt + 1, error)
            continue
        graded = []
        for answer in answers:
            mark = marks.pop(0) if answer.output else Mark(why=NO_ANSWER, is_right=False)
            graded.append(GradedAnswer(**answer.model_dump(), **mark.model_dump()))
        return GradedQuestion(right_answer=right_answer, answers=graded), asking_usd, grading_usd
    return None, asking_usd, 0.0


def grade_questions(
    candidates: list[ModelClient],
    grader: ModelClient,
    questions: list[Question],
    workers: int,
    max_usd: float,
    max_asking_usd: float,
    on_answered: Callable[[int, float], None],
) -> list[GradedQuestion | None]:
    """Every question, in order. Stops as soon as it has cost more than it may."""
    graded: list[GradedQuestion | None] = [None] * len(questions)
    spent_usd = 0.0
    all_asking_usd = 0.0
    pool = ThreadPoolExecutor(max_workers=workers)
    try:
        places = {}
        for place, question in enumerate(questions):
            places[pool.submit(grade_question, candidates, grader, question)] = place
        for answered, future in enumerate(as_completed(places), start=1):
            graded[places[future]], asking_usd, grading_usd = future.result()
            all_asking_usd += asking_usd
            spent_usd += asking_usd + grading_usd
            on_answered(answered, spent_usd)
            if spent_usd > max_usd:
                raise CompareProblem(f"It was stopped, because it cost more than ${max_usd:.2f}.")
            if all_asking_usd > max_asking_usd:
                most = f"${max_asking_usd:.2f}"
                raise CompareProblem(f"It was stopped, because the answers cost more than {most}.")
    finally:
        pool.shutdown(cancel_futures=True)
    if graded.count(None) > MOST_FAILED * len(questions):
        raise CompareProblem("The model that marks the answers failed too often. Try again later.")
    return graded
