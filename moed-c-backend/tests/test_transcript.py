import pytest
from conftest import HEADER, make_pdf

from transcript import TranscriptError, parse_transcript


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
