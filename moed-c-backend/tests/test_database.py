import os
import subprocess
import sys
from pathlib import Path

import pytest


@pytest.mark.parametrize("scheme", ["postgresql", "postgres"])
def test_the_api_starts_with_a_supabase_address(scheme):
    """The other tests use SQLite, and would not see a missing PostgreSQL driver."""
    result = subprocess.run(
        [sys.executable, "-c", "import main, database; print(database.engine.dialect.driver)"],
        cwd=Path(__file__).parent.parent,
        env=os.environ | {"DATABASE_URL": f"{scheme}://user:password@localhost/none"},
        capture_output=True,
        text=True,
    )
    assert result.stdout.strip() == "psycopg2", result.stderr
