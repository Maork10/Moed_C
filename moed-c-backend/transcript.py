"""Reads an English transcript PDF, table by table, without sending it anywhere."""

import io
import re

import pdfplumber

from schemas import CourseIn

MAX_PAGES = 20
COLUMNS = 6  # semester, course number, course name, weekly hours, credits, grade
YEAR = re.compile(r"Academic year:\s*(\d{4}-\d{4})")
TOTALS = {
    "credits": re.compile(r"Accumulated credits:\s*([\d.]+)"),
    "degree_average": re.compile(r"Degree average:\s*([\d.]+)"),
    "academic_average": re.compile(r"Academic average:\s*(?:\(\d+%\)\s*)?([\d.]+)"),
    # The share of Judaic Studies in the degree average is not the same for every student.
    "judaic_percent": re.compile(r"Judaic Studies average:\s*\((\d+(?:\.\d+)?)%\)"),
    "judaic_average": re.compile(r"Judaic Studies average:\s*(?:\([\d.]+%\)\s*)?([\d.]+)"),
}


class TranscriptError(Exception):
    """The file cannot be read as a transcript. `code` is shown to the user by the site."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def clean(cell) -> str:
    return " ".join((cell or "").split())


def is_judaic(name: str) -> bool:
    return "judaic studies" in name.lower()


def read_grade(text: str) -> str:
    # A failed course is printed as a number followed by a letter, such as "45f".
    failed = re.fullmatch(r"(\d+(?:\.\d+)?)\s*[a-zA-Z]", text)
    return failed.group(1) if failed else text


def read_rows(pdf):
    """Yield (year, cells) for each course row, in the order of the document."""
    year = None
    for page in pdf.pages:
        years = [(m["top"], m["groups"][0]) for m in page.search(YEAR)]
        for table in sorted(page.find_tables(), key=lambda t: t.bbox[1]):
            # A table belongs to the last "Academic year" printed above it. A table
            # that continues on a new page keeps the year of the previous page.
            above = [value for top, value in years if top <= table.bbox[1]]
            year = above[-1] if above else year
            for row in table.extract():
                cells = [clean(cell) for cell in row]
                # Skips headers, student details and totals: only courses have a number.
                if len(cells) != COLUMNS or not cells[1].isdigit():
                    continue
                yield year, cells
        if years:
            year = years[-1][1]


def parse_transcript(content: bytes) -> dict:
    if not content.lstrip().startswith(b"%PDF"):
        raise TranscriptError("not_a_pdf")

    courses, unread = [], []
    try:
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            if len(pdf.pages) > MAX_PAGES:
                raise TranscriptError("too_many_pages")
            text = "\n".join(page.extract_text() or "" for page in pdf.pages)
            rows = list(read_rows(pdf))
    except TranscriptError:
        raise
    except Exception as error:  # pdfminer raises many unrelated types on damaged files
        raise TranscriptError("unreadable") from error

    for year, (semester, _number, name, _hours, credits, grade) in rows:
        try:
            course = CourseIn(
                course_name=name,
                grade=read_grade(grade),
                credits=credits,
                semester=semester,
                year=year,
            )
        except ValueError:
            unread.append(name or semester)
            continue
        # Preparatory and language courses carry no credits and do not count. Judaic
        # Studies carry none either, but their grades are part of the degree average.
        if course.credits > 0 or (is_judaic(name) and course.grade):
            courses.append(course.model_dump())

    if not courses:
        raise TranscriptError("no_courses")

    totals = {}
    for key, pattern in TOTALS.items():
        found = pattern.search(text)
        totals[key] = float(found.group(1)) if found else None
    return {"courses": courses, "unread": unread, "official": totals}
