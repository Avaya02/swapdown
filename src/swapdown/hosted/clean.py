"""Take personal details out of everything a customer gives us, before it is saved."""

import re
from collections.abc import Callable

from pydantic import JsonValue

from swapdown.hosted.redact import redact, redact_json
from swapdown.hosted.schemas import NewCall
from swapdown.schemas import StrictModel, new_trace_id

FindNames = Callable[[str], set[str]]
UUID_SHAPE = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")


def texts_in(value: JsonValue) -> set[str]:
    """Every text in a JSON value that is long enough to hold a full name."""
    if isinstance(value, str):
        return {value} if " " in value else set()
    items = [*value, *value.values()] if isinstance(value, dict) else value
    texts = set()
    if isinstance(value, dict | list):
        for item in items:
            texts |= texts_in(item)
    return texts


def replace_in(value: JsonValue, names: re.Pattern[str]) -> JsonValue:
    """The same JSON value with these names taken out of its texts."""
    if isinstance(value, str):
        return names.sub("[name]", value)
    if isinstance(value, list):
        return [replace_in(item, names) for item in value]
    if isinstance(value, dict):
        return {names.sub("[name]", key): replace_in(item, names) for key, item in value.items()}
    return value


def clean[Data: StrictModel](data: Data, find_names: FindNames) -> Data:
    """A copy without personal details. A name found in one text is removed from all of them."""
    fields = redact_json(data.model_dump(mode="json"))
    names = set()
    for text in texts_in(fields):
        names |= find_names(text)
    if names:
        # Longest first, so "Asha Rao Mehta" is not left as "[name] Mehta".
        longest_first = sorted(names, key=len, reverse=True)
        pattern = re.compile("|".join(re.escape(name) for name in longest_first))
        fields = replace_in(fields, pattern)
    return type(data).model_validate(fields)


def is_random_id(text: str | None) -> bool:
    """Whether this is a UUID. It holds no details, though its digits can look like a phone's."""
    return text is not None and UUID_SHAPE.fullmatch(text) is not None


def clean_call(call: NewCall, find_names: FindNames) -> NewCall:
    """A received call without personal details. An id that holds one is not kept."""
    ids = {"trace_id": call.trace_id, "run_id": call.run_id}
    random_ids = {name: value for name, value in ids.items() if is_random_id(value)}
    if redact(call.trace_id) != call.trace_id:
        call = call.model_copy(update={"trace_id": new_trace_id()})
    if call.run_id and redact(call.run_id) != call.run_id:
        # Cleaned ids of two people could become the same text, and join their traces.
        call = call.model_copy(update={"run_id": None})
    return clean(call, find_names).model_copy(update=random_ids)
