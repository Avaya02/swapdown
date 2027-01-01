"""The models a comparison asks: who they are to a customer, and what asking them costs."""

from collections.abc import Callable
from dataclasses import dataclass

from swapdown.config import Config, ModelSettings
from swapdown.hosted.compare_schemas import QuestionSet
from swapdown.hosted.grade import GRADE_PROMPT
from swapdown.hosted.prices import Price, load_prices, plain_name
from swapdown.models.base import ModelClient, estimate_cost
from swapdown.models.factory import build_client

# Low on purpose: JSON and other languages need more tokens than plain English.
CHARACTERS_PER_TOKEN = 3
# What the grader writes for one question, and for each answer it marks.
TOKENS_PER_QUESTION = 100
TOKENS_PER_MARK = 50


@dataclass(frozen=True)
class AskedModel:
    """One model with its settings."""

    client: ModelClient
    settings: ModelSettings


@dataclass(frozen=True)
class Comparer:
    """The cheaper models on offer and the model that marks every answer."""

    candidates: list[AskedModel]
    grader: AskedModel
    read_prices: Callable[[], dict[str, Price]] = load_prices

    @property
    def grader_label(self) -> str:
        """What customers see as the grader's name."""
        return self.grader.settings.label

    def without(self, todays_model: str | None) -> list[AskedModel]:
        """The candidates, minus the model the job uses already."""
        todays_name = plain_name(todays_model or "")
        return [
            model for model in self.candidates if plain_name(model.settings.model_id) != todays_name
        ]

    def estimate_usd(self, found: QuestionSet, questions: int) -> float:
        """Roughly what asking this many questions costs."""
        candidates = self.without(found.todays_model)
        read = found.mean_input_characters / CHARACTERS_PER_TOKEN
        written = found.mean_output_characters / CHARACTERS_PER_TOKEN
        each_usd = sum(estimate_cost(model.settings, read, written) for model in candidates)
        answers = len(candidates) + 1
        prompt = len(GRADE_PROMPT) / CHARACTERS_PER_TOKEN
        each_usd += estimate_cost(
            self.grader.settings,
            prompt + read + written * answers,
            TOKENS_PER_QUESTION + TOKENS_PER_MARK * answers,
        )
        return each_usd * questions


def build_comparer(config: Config) -> Comparer:
    """Clients for every model in the settings, or a ConfigError when a key is missing."""
    models = []
    for name in [*config.hosted.compare_models, config.hosted.grade_model]:
        models.append(AskedModel(build_client(name, config), config.get_model(name)))
    return Comparer(candidates=models[:-1], grader=models[-1])
