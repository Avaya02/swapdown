"""Today's list prices of other companies' models, from OpenRouter's public list. Free, no key."""

import logging
import re

import httpx
from pydantic import BaseModel, ValidationError

PRICES_URL = "https://openrouter.ai/api/v1/models"
TIMEOUT_SECONDS = 15.0
TOKENS_PER_MILLION = 1_000_000
# The date at the end of names like gpt-6-luna-2026-10-01 or claude-haiku-5-5-20261001.
RELEASE_DATE = re.compile(r"-(?:\d{8}|\d{4}-\d{2}-\d{2})$")
logger = logging.getLogger(__name__)


class Price(BaseModel):
    """What a model costs, in USD per token. Negative when it has no fixed price."""

    prompt: float
    completion: float

    @property
    def input_usd_per_million(self) -> float:
        """The price the way people quote it."""
        return round(self.prompt * TOKENS_PER_MILLION, 6)

    @property
    def output_usd_per_million(self) -> float:
        """The price the way people quote it."""
        return round(self.completion * TOKENS_PER_MILLION, 6)


class ListedModel(BaseModel):
    """One model on the list."""

    id: str
    pricing: Price


class PriceList(BaseModel):
    """The whole list."""

    data: list[ListedModel]


def plain_name(model: str) -> str:
    """A model's name without its company or date, since apps write the same model many ways."""
    name = model.strip().lower().rpartition("/")[2].replace(".", "-")
    return RELEASE_DATE.sub("", name)


def load_prices(http_client: httpx.Client | None = None) -> dict[str, Price]:
    """Every listed model's price by its plain name. Empty when the list can't be read."""
    client = http_client or httpx.Client(timeout=TIMEOUT_SECONDS)
    try:
        response = client.get(PRICES_URL)
        response.raise_for_status()
        listed = PriceList.model_validate_json(response.content).data
    except (httpx.HTTPError, ValidationError) as error:
        logger.warning("Could not read the list prices: %s", error)
        return {}
    return {plain_name(model.id): model.pricing for model in listed if model.pricing.prompt >= 0}
