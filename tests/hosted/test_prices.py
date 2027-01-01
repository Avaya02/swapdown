import httpx
import pytest

from swapdown.hosted.prices import load_prices, plain_name


@pytest.mark.parametrize(
    ("written", "plain"),
    [
        ("openai/gpt-6-luna", "gpt-6-luna"),
        ("gpt-6-luna-2026-10-01", "gpt-6-luna"),
        ("claude-haiku-5-5-20261001", "claude-haiku-5-5"),
        ("anthropic/claude-haiku-5.5", "claude-haiku-5-5"),
        ("My own model", "my own model"),
    ],
)
def test_one_model_has_one_name_however_it_is_written(written: str, plain: str) -> None:
    assert plain_name(written) == plain


def read(reply: httpx.Response) -> dict:
    return load_prices(httpx.Client(transport=httpx.MockTransport(lambda request: reply)))


def test_prices_are_read_by_name_and_one_that_varies_is_left_out() -> None:
    fixed = {"id": "acme/tiny-1.5", "pricing": {"prompt": "0.0000001", "completion": "0.0000005"}}
    varies = {"id": "acme/router", "pricing": {"prompt": "-1", "completion": "-1"}}
    prices = read(httpx.Response(200, json={"data": [fixed, varies]}))
    assert list(prices) == ["tiny-1-5"]
    assert prices["tiny-1-5"].input_usd_per_million == 0.1
    assert prices["tiny-1-5"].output_usd_per_million == 0.5


@pytest.mark.parametrize("reply", [httpx.Response(500), httpx.Response(200, text="not a list")])
def test_without_the_list_no_price_is_known(reply: httpx.Response) -> None:
    assert read(reply) == {}
