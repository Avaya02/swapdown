from typing import Any

from swapdown.hosted.names import PIECE_LENGTH, NameFinder


class FakeModel:
    """Finds these words the way GLiNER reports them."""

    def __init__(self, labels: dict[str, str]) -> None:
        self.labels = labels

    def inference(
        self, texts: list[str], labels: list[str], threshold: float
    ) -> list[list[dict[str, Any]]]:
        return [
            [{"text": w, "label": label} for w, label in self.labels.items() if w in text]
            for text in texts
        ]


def test_only_full_names_of_people_count() -> None:
    model = FakeModel({"Asha Rao": "person name", "Brooks": "person name", "Hoka One": "brand"})
    assert NameFinder(model, 0.8)("Asha Rao likes Brooks and Hoka One") == {"Asha Rao"}


def test_a_name_is_found_wherever_it_stands_in_a_long_text() -> None:
    finder = NameFinder(FakeModel({"Asha Rao": "person name"}), 0.8)
    for before in range(PIECE_LENGTH - 70, PIECE_LENGTH + 10):
        assert finder("x" * before + "Asha Rao" + "x" * 2000) == {"Asha Rao"}, before
    assert finder("") == set()
