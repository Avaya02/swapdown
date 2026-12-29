"""Find people's names with GLiNER, a small free model that runs on this server.

Only full names count. In our test a single word was too often a brand, such as Brooks.
"""

import threading
from typing import Any

# The model reads about 380 words at a time. The overlap keeps a name on a cut whole.
PIECE_LENGTH = 900
OVERLAP = 60
PERSON = "person name"
# Naming what else a capitalised word may be keeps brands from being taken for people.
LABELS = [PERSON, "brand", "product", "organization"]
PIECES_AT_ONCE = 8


class NameFinder:
    """Finds the full names in a text, one text at a time, so it can't take every processor."""

    def __init__(self, model: Any, threshold: float) -> None:
        self.model = model
        self.threshold = threshold
        self.lock = threading.Lock()

    def __call__(self, text: str) -> set[str]:
        """The full names in this text, as they are written there."""
        starts = range(0, max(len(text) - OVERLAP, 1), PIECE_LENGTH - OVERLAP)
        pieces = [text[start : start + PIECE_LENGTH] for start in starts]
        names = set()
        for first in range(0, len(pieces), PIECES_AT_ONCE):
            batch = pieces[first : first + PIECES_AT_ONCE]
            with self.lock:
                found = self.model.inference(batch, LABELS, threshold=self.threshold)
            for entities in found:
                names |= {entity["text"] for entity in entities if entity["label"] == PERSON}
        return {name for name in names if len(name.split()) > 1}


def load_name_finder(model_id: str, revision: str, threshold: float) -> NameFinder:
    """Load the model. It comes with: uv sync --group names."""
    from gliner import GLiNER

    return NameFinder(GLiNER.from_pretrained(model_id, revision=revision), threshold)
