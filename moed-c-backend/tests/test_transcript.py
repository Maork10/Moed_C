import re
from contextlib import nullcontext
from types import SimpleNamespace

import pytest
from conftest import HEADER, make_pdf

import transcript
from transcript import TranscriptError, hebrew_year, parse_transcript, read_hebrew


def summary(result):
    return [(c["year"], c["semester"], c["course_name"], c["credits"], c["grade"]) for c in result["courses"]]


def test_reads_every_kind_of_row(transcript_pdf):
    result = parse_transcript(transcript_pdf)
    assert summary(result) == [
        ("2024-2025", "Summer", "Data Structures", 3.5, "B"),
        ("2024-2025", "Fall", "Calculus 1", 5.0, "96"),
        ("2024-2025", "Fall", "Digital Design", 3.5, "45"),
        ("2024-2025", "Fall", "Judaic Studies", 0.0, "80"),
        # The table continues on page 2 without a header or a year.
        ("2024-2025", "Spring", "Linear Algebra", 2.5, "0"),
        ("2025-2026", "Spring", "Operating Systems", 4.0, ""),
    ]
    assert result["official"] == {
        "credits": 8.5, "degree_average": 70.0, "academic_average": 67.5,
        "judaic_percent": 27.0, "judaic_average": 80.0,
    }


def test_a_transcript_without_judaic_studies_gives_no_share():
    rows = [HEADER, ["Fall", "1", "Calculus", "6", "5", "90"]]
    official = parse_transcript(make_pdf(["Academic year: 2024-2025", rows, "Academic average: 90.00"]))["official"]
    assert (official["academic_average"], official["judaic_percent"], official["judaic_average"]) == (90.0, None, None)


class HebrewPage:
    """A page as pdfplumber gives it. The test fonts have no Hebrew letters to draw a real one."""

    def __init__(self, *blocks):
        self.blocks = blocks

    def extract_text(self):
        return "\n".join(b for b in self.blocks if isinstance(b, str))

    def search(self, pattern):
        found = [(top, re.search(pattern, b)) for top, b in enumerate(self.blocks) if isinstance(b, str)]
        return [{"top": top, "groups": match.groups()} for top, match in found if match]

    def find_tables(self):
        tables = [(top, b) for top, b in enumerate(self.blocks) if not isinstance(b, str)]
        return [SimpleNamespace(bbox=(0, top, 9, top), extract=lambda rows=rows: rows) for top, rows in tables]


def test_reads_a_hebrew_transcript(monkeypatch):
    header = ["ןויצ", 'ז"נ', 'ש"ש', "גוס", "סרוקה םש", "סרוק רפסמ", "רטסמס"]
    pages = [
        HebrewPage(
            "ג :תימדקא הנש",
            'ה"פשת תנש',
            [
                header,
                ["יוכיז", "3.50", "4.00", 'ת"וש', "א םינותנ ינבמ", "1", "לולא"],
                ["96", "5.00", "6.00", 'ת"וש', "12 הסדנהל 'יפניא\nןובשח", "2", "א"],
                ["57", "0.00", "5.00", "רועש", "םדק סרוק", "3", "א"],
            ],
            [["80", "0.00", "20.00", "שדוק ידומיל", "9", "ב"]],
        ),
        HebrewPage(
            [["", "2.50", "3.00", 'פ"וש', "ןדיעב הנכות תסדנה AI", "4", "ב"]],
            'ו"פשת תנש',
            [["88", "3.00", "4.00", 'פ"וש', "תותשר", "5", "?"]],
            "88.56 :ראותל עצוממ ןויצ 95.00 :רבצ ןתוא תוכז תודוקנ",
            "91.22 :ימדקא עצוממ 73% :ימדקא לקשמ",
            "81.25 :שדוק עצוממ 27% :שדוק לקשמ",
        ),
    ]
    document = SimpleNamespace(pages=pages)
    monkeypatch.setattr(transcript.pdfplumber, "open", lambda _file: nullcontext(document))
    result = parse_transcript(b"%PDF")
    assert summary(result) == [
        ("2024-2025", "Summer", "מבני נתונים א", 3.5, "B"),
        ("2024-2025", "Fall", "אינפי' להנדסה 12 חשבון", 5.0, "96"),
        ("2024-2025", "Spring", "לימודי קודש", 0.0, "80"),
        ("2024-2025", "Spring", "הנדסת תוכנה בעידן AI", 2.5, ""),
    ]
    assert result["unread"] == ["רשתות"]
    assert result["official"] == {
        "credits": 95.0, "degree_average": 88.56, "academic_average": 91.22,
        "judaic_percent": 27.0, "judaic_average": 81.25,
    }


def test_puts_hebrew_letters_back_in_order():
    assert read_hebrew("(ינימ) טקיורפ") == "פרויקט (מיני)"
    assert read_hebrew(None) == ""


def test_hebrew_years():
    assert [hebrew_year(y[::-1]) for y in ('תש"ף', 'תשפ"ה', 'תשפ"ז', 'תש"ץ')] == ["2019-2020", "2024-2025", "2026-2027", "2029-2030"]
    assert hebrew_year('ד"י') is None


def test_reports_rows_it_cannot_read(transcript_pdf):
    assert parse_transcript(transcript_pdf)["unread"] == ["Networks"]


@pytest.mark.parametrize(
    "content, code",
    [
        (b"hello", "not_a_pdf"),
        (b"%PDF-1.4 broken", "unreadable"),
        (make_pdf(["A letter without any table"]), "no_courses"),
        (make_pdf(["x", None] * 21), "too_many_pages"),
        # Without a year, a course cannot be filed.
        (make_pdf([[HEADER, ["Fall", "1", "Calculus", "6", "5", "90"]]]), "no_courses"),
    ],
)
def test_refuses_other_files(content, code):
    with pytest.raises(TranscriptError) as error:
        parse_transcript(content)
    assert error.value.code == code
