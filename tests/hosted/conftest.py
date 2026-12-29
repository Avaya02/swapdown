"""A real Postgres for the hosted app's tests, emptied before each one.

Make it once with: createdb swapdown_test
"""

import os
from collections.abc import Iterator

import psycopg
import pytest

from swapdown.hosted.database import Database, migrate

URL_VARIABLE = "SWAPDOWN_TEST_DATABASE_URL"


@pytest.fixture
def database() -> Iterator[Database]:
    url = os.environ.get(URL_VARIABLE, "postgresql:///swapdown_test")
    try:
        connection = psycopg.connect(url, autocommit=True)
    except psycopg.OperationalError:
        # CI sets the variable, so there a missing database fails instead of hiding these tests.
        if URL_VARIABLE in os.environ:
            raise
        pytest.skip("No test database. Make one with: createdb swapdown_test")
    with connection:
        # Everything in it is about to be deleted, so never accept any other database.
        assert connection.info.dbname.endswith("_test")
        connection.execute("DROP SCHEMA public CASCADE")
        connection.execute("CREATE SCHEMA public")
    migrate(url)
    opened = Database(url)
    yield opened
    opened.close()
