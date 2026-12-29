"""Each kind of personal detail is removed, and the things that only look like one stay."""

import time

import pytest

from swapdown.hosted.redact import redact, redact_field, redact_json

# All made up. The numbers are the ones banks and phone companies publish for testing.
REMOVED = [
    ("Write to asha.rao+shop@example.co.in today", "asha.rao", "[email]"),
    ("mailto:asha%40example.com", "asha", "[email]"),
    (r'{"text": "Hi\nasha@example.com"}', "asha", r"\n[email]"),
    ("Pay asha@okhdfcbank", "asha", "[payment address]"),
    ("Call 9876543210 now", "9876543210", "[phone]"),
    ("id,9876543210,9123456789", "9123456789", "[phone]"),
    ("+91 98765-43210", "98765", "[phone]"),
    ("ph.9876543210", "9876543210", "[phone]"),
    (r"one\n9876543210", "9876543210", "[phone]"),
    ("since 2024 987 654 3210", "654", "2024 [phone]"),
    ("Office: 080-2345 6789", "6789", "[phone]"),
    ("(415) 555-2671", "2671", "[phone]"),
    ("+44 20 7946 0958", "7946", "[phone]"),
    ("phone number is 5552671", "5552671", "[phone]"),
    ("Paid with 4111 1111 1111 1111.", "1111", "[card]"),
    ("4111111111111111", "4111", "[card]"),
    ("Amex 3782-822463-10005", "822463", "[card]"),
    ("cvv: 123", "123", "[code]"),
    ("Your OTP is 482913", "482913", "[code]"),
    ("My Aadhaar is 2345 6789 0124", "6789", "[a"),
    ("999941057058", "999941057058", "[aadhaar]"),
    ("PAN ABCDE1234F", "ABCDE1234F", "[pan]"),
    ("GSTIN 29ABCDE1234F1Z5", "ABCDE1234F", "[gstin]"),
    ("Account no. 50100123456789", "50100123456789", "[account number]"),
    ("IFSC HDFC0001234", "HDFC0001234", "[ifsc]"),
    ("GB82 WEST 1234 5698 7654 32", "5698", "[iban]"),
    ("sk-proj-abcDEF1234567890abcDEF1234567890", "abcDEF", "[api key]"),
    ("ghp_abcdefghij1234567890ABCDEFGHIJ123456", "abcdefghij", "[api key]"),
    ("AKIAIOSFODNN7EXAMPLE", "IOSFODNN7", "[api key]"),
    ("Authorization: Bearer abcdef123456.ghijkl", "abcdef", "[token]"),
    ("Authorization: Basic YXNoYTpodW50ZXIy", "YXNo", "[token]"),
    ("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abc123", "eyJzdWIi", "[token]"),
    ("my password is hunter2!", "hunter2", "[password]"),
    ('{"password": "correct horse battery"}', "horse", '"[password]"'),
    (r"{\"password\": \"hunter2\"}", "hunter2", r"\"[password]\""),
    ("DB_PASSWORD=hunter2", "hunter2", "[password]"),
    ("aws_secret_access_key = wJalrXUtnFEMI/K7MDENG", "wJalr", "[secret]"),
    ("postgres://shop:hunter2@db:5432/x", "hunter2", "[password]@db"),
    ("-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY----- ok", "MII", "] ok"),
]


@pytest.mark.parametrize(("text", "detail", "left"), REMOVED)
def test_a_personal_detail_is_removed(text: str, detail: str, left: str) -> None:
    cleaned = redact(text)
    assert detail not in cleaned
    assert left in cleaned
    assert redact(cleaned) == cleaned


KEPT = [
    "The Brooks Ghost 17 and Hoka Clifton 10 are the top picks for 2026.",
    "Sizes 6 7 8 9 10 11 12, widths 2E and 4E.",
    "$1,234,567.89, 4.8/5 from 12,345 reviews, 98.6543210123 percent",
    "2026-12-29T21:07:33.123456+05:30",
    "created 1735459200 and 1735459200000",
    "4111111111111112 is one digit off a card number",
    "550e8400-e29b-41d4-a716-446655440000",
    "next@16.5.1 is out, says @runner",
    "claude-sonnet-4-5-20250929 used max_tokens: 4096",
    "The secret to comfort is foam. Reset your password today.",
    "https://shop.example.com/p/mens-running-shoe-24nikwvmr18smmtwhrnn/42",
    "More basic construction, and a pack-of-2-cushioned-running-socks.",
]


@pytest.mark.parametrize("text", KEPT)
def test_ordinary_text_is_left_alone(text: str) -> None:
    assert redact(text) == text


def test_a_field_name_says_what_the_value_is() -> None:
    assert redact_field("password", "correct horse battery") == "[secret]"
    assert redact_field("account_number", "12345678") == "[account number]"
    assert redact_field("max_tokens", "4096") == "4096"
    assert redact_field("step_name", "Sort tickets") == "Sort tickets"


def test_json_is_cleaned_at_every_depth() -> None:
    value = {"people": [{"phone": 9876543210, "ok": True, "score": 0.5}], "a@b.com": None}
    cleaned = {"people": [{"phone": "[phone]", "ok": True, "score": 0.5}], "[email]": None}
    assert redact_json(value) == cleaned


HOSTILE = ["a", "1", "1 ", "9876 ", "a@", "a.", "password is ", "://a:", "account ", "sk-a", "+1("]
HOSTILE += ["-----BEGIN PRIVATE KEY", "eyJaaaaaaaa.", r"\n1"]


@pytest.mark.parametrize("piece", HOSTILE)
def test_a_hostile_text_does_not_hold_up_the_server(piece: str) -> None:
    started = time.monotonic()
    redact(piece * (200_000 // len(piece)))
    assert time.monotonic() - started < 5
