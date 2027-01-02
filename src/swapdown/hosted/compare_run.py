"""One whole comparison, in the background: ask, mark, clean, save, and say how it ended."""

import logging
from dataclasses import dataclass
from uuid import UUID

from swapdown.hosted.clean import FindNames, clean
from swapdown.hosted.compare import CompareProblem, grade_questions
from swapdown.hosted.compare_exam import Contender, make_exam
from swapdown.hosted.compare_schemas import Question
from swapdown.hosted.compare_store import finish_run, save_progress
from swapdown.hosted.comparer import Comparer
from swapdown.hosted.database import Database, enter_workspace
from swapdown.hosted.exam_schemas import NewExam
from swapdown.hosted.importer import save_exam
from swapdown.hosted.prices import plain_name

UNEXPECTED = "Something went wrong on our side. Nothing was saved. Try again later."
logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Order:
    """What one comparison is about, and how much it may use."""

    workspace_id: UUID
    job_id: UUID
    run_id: UUID
    todays_model: str
    questions: list[Question]
    workers: int
    max_usd: float
    # The part of it that the candidates' answers may cost.
    max_asking_usd: float


def run_comparison(
    database: Database, find_names: FindNames, comparer: Comparer, order: Order
) -> None:
    """Carry out a comparison and save its exam. However it ends, its run is closed."""
    problem = ""
    try:
        exam, call_ids = compare_models(database, find_names, comparer, order)
        with database.workspaces.connection() as connection:
            enter_workspace(connection, order.workspace_id)
            save_exam(connection, order.job_id, exam, {}, call_ids)
    except CompareProblem as error:
        problem = str(error)
    except Exception:
        # This runs in its own thread, so nobody else would see it or close the run.
        logger.exception("A comparison failed.")
        problem = UNEXPECTED
    with database.workspaces.connection() as connection:
        enter_workspace(connection, order.workspace_id)
        finish_run(connection, order.run_id, problem)


def compare_models(
    database: Database, find_names: FindNames, comparer: Comparer, order: Order
) -> tuple[NewExam, list[UUID]]:
    """Ask every model every question. Returns the exam and the calls its questions came from."""

    def note_progress(answered: int, cost_usd: float) -> None:
        with database.workspaces.connection() as connection:
            enter_workspace(connection, order.workspace_id)
            save_progress(connection, order.run_id, answered, cost_usd)

    candidates = comparer.without(order.todays_model)
    prices = comparer.read_prices()
    marked = grade_questions(
        [model.client for model in candidates],
        comparer.grader.client,
        order.questions,
        order.workers,
        order.max_usd,
        order.max_asking_usd,
        note_progress,
    )
    questions = []
    graded = []
    for question, result in zip(order.questions, marked, strict=True):
        if result is not None:
            questions.append(question)
            # A model can write a personal detail that we missed in the call.
            graded.append(clean(result, find_names))
    contenders = [Contender(order.todays_model, prices.get(plain_name(order.todays_model)))]
    for model in candidates:
        price = prices.get(plain_name(model.settings.model_id))
        contenders.append(Contender(model.settings.label, price))
    unmarked = len(order.questions) - len(questions)
    exam = make_exam(contenders, questions, graded, unmarked, comparer.grader_label)
    return exam, [question.call_id for question in questions]
