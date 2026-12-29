"""Remove personal details from text before it is saved. Runs here: no text leaves this server.

It leans towards removing too much: a lost order number does less harm than a saved card number.
Every pattern has a fixed longest match, so a hostile text can't make one run for minutes.
"""

import re
from collections.abc import Callable

from pydantic import JsonValue

# What may stand between groups of digits: a space, a dot or any short dash.
GAP = r"[ \xa0\u202f\u2010-\u2013.-]"
# Not inside a longer word, number or decimal. Text cut from JSON writes a new line as \n.
START = r"(?:(?<![\w\\])|(?<=\\[nrt]))(?<!\d\.)"
END = r"(?!\w)(?!\.\d)"

PASSWORD_NAME = r"(?<![a-z])(?:password|passwd|passcode|passphrase|pwd)"
SECRET_NAME = (
    r"(?<![a-z])(?:secret|token|credentials?|(?:api|access|secret|private|client|auth|refresh"
    r"|session|signing|encryption)[_ -]?(?:access[_ -]?)?(?:key|token|secret))"
)
CODE_NAME = r"(?<![a-z])(?:cvv2?|cvc2?|otp|pin|(?:security|verification|one[- ]time) code)"
PHONE_NAME = r"(?<![a-z])(?:phone|ph|mobile|mob|tel|telephone|cell|whatsapp|fax|contact)"
ACCOUNT_NAME = (
    r"(?<![a-z])(?:account|acct|acc|a/c|iban|aadhaa?r|uidai|(?:debit|credit)[ _]card"
    r"|card[ _](?:no|number)|routing|sort code)(?:[ _]?(?:no|num|number))?(?![a-z])"
)
SAYS = r"[\"'\\]{0,3}\s{0,3}(?:is\b|:|=)\s{0,3}"
SECRET_FIELD = re.compile(f"(?i)(?:{PASSWORD_NAME}|{SECRET_NAME}|{CODE_NAME})(?![a-z])")


def passes_luhn(digits: str) -> bool:
    """The check digit rule every payment card follows."""
    total = 0
    for place, digit in enumerate(reversed(digits)):
        value = int(digit) * (2 if place % 2 else 1)
        total += value - 9 if value > 9 else value
    return total % 10 == 0


# Verhoeff's tables: how two digits combine, and how a digit changes with its place.
COMBINE = [
    "0123456789", "1234067895", "2340178956", "3401289567", "4012395678",
    "5987604321", "6598710432", "7659821043", "8765932104", "9876543210",
]  # fmt: skip
CHANGE = [
    "0123456789", "1576283094", "5803796142", "8916043527",
    "9453126870", "4286573901", "2793806415", "7046913258",
]  # fmt: skip


def passes_verhoeff(digits: str) -> bool:
    """The check digit rule every Aadhaar number follows."""
    state = 0
    for place, digit in enumerate(reversed(digits)):
        state = int(COMBINE[state][int(CHANGE[place % 8][int(digit)])])
    return state == 0


def card_or_same(match: re.Match[str]) -> str:
    """An unbroken number is a card only if its check digit is right."""
    return "[card]" if passes_luhn(match[0]) else match[0]


def aadhaar_or_same(match: re.Match[str]) -> str:
    """An unbroken number is an Aadhaar number only if its check digit is right."""
    return "[aadhaar]" if passes_verhoeff(match[0]) else match[0]


# In this order: secrets first, then the longest numbers, so a card is not half read as a phone.
RULES: list[tuple[str, str | Callable[[re.Match[str]], str]]] = [
    (
        r"(?s)-----BEGIN [A-Z ]{0,30}PRIVATE KEY.*?(?:-----END [A-Z ]{0,30}-----|\Z)",
        "[private key]",
    ),
    # The user and password in postgres://user:password@host.
    (r"(?<=://)[^\s/@:]{0,200}:[^\s/@]{1,200}(?=@)", "[password]"),
    # Only the prefixes key makers really use: shop links also hold long codes with dashes.
    (
        r"\b(?:sk|pk|rk|swd|whsec|glpat|hf|r8|gsk|xai|npm|pypi|dop_v1|shpat|gh[pousr])[-_]"
        r"(?=[A-Za-z_-]{0,40}\d)[A-Za-z0-9_-]{16,}",
        "[api key]",
    ),
    (r"\b(?:github_pat_|xox[a-z]-|AKIA|ASIA|AIza|ya29\.|SG\.)[A-Za-z0-9._-]{10,}", "[api key]"),
    (r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]*)?", "[token]"),
    (
        r"(?i)(\bbearer\s{1,3}|\bauthorization\W{1,5}basic\s{1,3})[A-Za-z0-9._~+/=-]{12,}",
        r"\1[token]",
    ),
    (rf"(?i)({PASSWORD_NAME}{SAYS}\\?([\"']))[^\"'\n]{{1,200}}?(?=\\?\2)", r"\1[password]"),
    (rf"(?i)({PASSWORD_NAME}{SAYS})[^\s\"'\[\\][^\s\"']{{0,200}}", r"\1[password]"),
    (rf"(?i)({SECRET_NAME}{SAYS}\\?[\"']?)[^\s\"'\[\\][^\s\"'\\]{{7,500}}", r"\1[secret]"),
    (rf"(?i)({CODE_NAME}(?![a-z])\D{{0,12}}?)\d{{3,8}}(?!\d)", r"\1[code]"),
    (
        r"(?:(?<![\w.+%'\\-])|(?<=\\[nrt]))[\w.+%'-]{1,64}(?:@|%40)(?:[\w-]{1,63}\.){1,8}[^\W\d_]{2,63}",
        "[email]",
    ),
    # Indian payment addresses, which look like an email with no dot.
    (
        r"(?i)\b[\w.-]{2,64}@(?:ok[a-z]{3,12}|upi|ybl|ibl|axl|apl|paytm|ptsbi)\b",
        "[payment address]",
    ),
    (
        rf"{START}[A-Z]{{2}}\d{{2}}(?:{GAP}?[A-Z0-9]{{4}}){{3,7}}(?:{GAP}?[A-Z0-9]{{1,3}})?{END}",
        "[iban]",
    ),
    # A GSTIN has its owner's PAN inside.
    (rf"(?i){START}\d{{2}}[a-z]{{5}}\d{{4}}[a-z][a-z\d]{{3}}{END}", "[gstin]"),
    (rf"(?i){START}[a-z]{{5}}\d{{4}}[a-z]{END}", "[pan]"),
    (rf"{START}[A-Z]{{4}}0[A-Z0-9]{{6}}{END}", "[ifsc]"),
    (rf"{START}\d{{4}}(?:{GAP}\d{{4}}){{3,5}}{END}", "[card]"),
    (rf"{START}3[47]\d{{2}}{GAP}\d{{6}}{GAP}\d{{5}}{END}", "[card]"),
    (
        rf"(?i)({ACCOUNT_NAME}.{{0,30}}?)(?<!\d)\d(?:{GAP}?\d){{7,18}}(?!\d)",
        r"\1[account number]",
    ),
    # The lengths and first digits cards really have. Shop links hold other long numbers.
    (rf"{START}(?:[2-68]\d{{15}}|3\d{{13,14}}|[46]\d{{18}}){END}", card_or_same),
    (rf"{START}[2-9]\d{{3}}{GAP}\d{{4}}{GAP}\d{{4}}{END}", "[aadhaar]"),
    (rf"{START}[2-9]\d{{11}}{END}", aadhaar_or_same),
    (rf"(?i)({PHONE_NAME}\D{{0,15}}?)\+?\d(?:{GAP}?\d){{6,14}}(?!\d)", r"\1[phone]"),
    (r"(?<!\w)\+\(?\d(?:[\s().-]{0,3}\d){7,14}(?!\d)", "[phone]"),
    # An Indian mobile: 10 digits from 6 to 9, whole or in the usual groups.
    (
        rf"{START}(?:(?:00)?91{GAP}{{0,2}}|0)?[6-9]\d{{2}}"
        rf"(?:\d{{7}}|{GAP}\d{{3}}{GAP}\d{{4}}|\d{GAP}\d{{3}}{GAP}\d{{3}}|\d\d{GAP}\d{{5}}){END}",
        "[phone]",
    ),
    # Any other number dialled with a 0 first: 10 or 11 digits in all.
    (
        rf"{START}0(?=(?:{GAP}?\d){{9,10}}{END})\d{{2,4}}{GAP}?\d{{3,4}}{GAP}?\d{{3,4}}{END}",
        "[phone]",
    ),
    (rf"(?<![\w(])(?:1{GAP})?(?:\(\d{{3}}\) ?|\d{{3}}{GAP})\d{{3}}{GAP}\d{{4}}{END}", "[phone]"),
]
COMPILED = [(re.compile(pattern), replacement) for pattern, replacement in RULES]


def redact(text: str) -> str:
    """The text with each personal detail replaced by what it was, such as [email]."""
    for pattern, replacement in COMPILED:
        text = pattern.sub(replacement, text)
    return text


def redact_field(name: str, value: str) -> str:
    """One named value. The name counts too: {"password": "hunter2"} says what hunter2 is."""
    if SECRET_FIELD.search(name):
        return "[secret]"
    label = f"{redact(name)}: "
    return redact(label + value).removeprefix(label)


def redact_json(value: JsonValue) -> JsonValue:
    """Every text and long number inside a JSON value, however deep."""
    if isinstance(value, list):
        return [redact_json(item) for item in value]
    if isinstance(value, dict):
        cleaned = {}
        for name, item in value.items():
            is_text = isinstance(item, str)
            cleaned[redact(name)] = redact_field(name, item) if is_text else redact_json(item)
        return cleaned
    if isinstance(value, bool) or not isinstance(value, str | int):
        return value
    cleaned_text = redact(str(value))
    return value if cleaned_text == str(value) else cleaned_text
