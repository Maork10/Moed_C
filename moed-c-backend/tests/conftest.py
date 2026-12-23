import io
import os
import sys
from pathlib import Path

# The settings of this computer (.env) must not change the results.
os.environ["PYTHON_DOTENV_DISABLED"] = "1"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWKS_URL"] = "https://example.supabase.co/auth/v1/.well-known/jwks.json"
sys.path.insert(0, str(Path(__file__).parent.parent))

import pytest
from fastapi.testclient import TestClient
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Table
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import auth
import database
import main

HEADER = ["Semester", "Course Number", "Course Name", "Weekly Hours", "Credits", "Grade"]


@pytest.fixture
def session_factory():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    database.Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture
def client(session_factory):
    def get_db():
        with session_factory() as db:
            yield db

    main.app.dependency_overrides[database.get_db] = get_db
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


@pytest.fixture
def sign_in():
    def _sign_in(user_id):
        main.app.dependency_overrides[auth.get_user_id] = lambda: user_id

    return _sign_in


def make_pdf(blocks):
    """Build a PDF with the layout of a transcript. A string is a line, a list a table."""
    styles, story = getSampleStyleSheet(), []
    for block in blocks:
        if block is None:
            story.append(PageBreak())
        elif isinstance(block, str):
            story.append(Paragraph(block, styles["Normal"]))
        else:
            story.append(Table(block, style=[("GRID", (0, 0), (-1, -1), 0.5, colors.black)]))
    buffer = io.BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4).build(story)
    return buffer.getvalue()


@pytest.fixture
def transcript_pdf():
    return make_pdf(
        [
            "Academic Transcript",
            [["", "Name: Test Student", "", "ID: 000", "", "Department: Tests"]],
            "Academic year: 2024-2025",
            [
                HEADER,
                ["Summer", "1", "Data Structures", "4.00", "3.50", "Credit"],
                ["Fall", "2", "Calculus 1", "6.00", "5.00", "96"],
                ["Fall", "3", "Digital Design", "4.00", "3.50", "45f"],
                ["Fall", "4", "Preparatory Mathematics", "5.00", "0.00", "57"],
            ],
            "Judaic Studies",
            [HEADER, ["Summer", "9", "Judaic Studies", "20.00", "0.00", ""], ["Fall", "9", "Judaic Studies", "20.00", "0.00", "80"]],
            None,
            [["Spring", "5", "Linear Algebra", "3.00", "2.50", "0"]],
            "Academic year: 2025-2026",
            [HEADER, ["Spring", "6", "Operating Systems", "5.00", "4.00", ""], ["Spring", "7", "Networks", "5.00", "4.00", "??"]],
            "Accumulated credits: 8.50 Degree average: 70.00",
            "Academic average: (73%) 67.50",
            "Judaic Studies average: (27%) 80.00",
        ]
    )
