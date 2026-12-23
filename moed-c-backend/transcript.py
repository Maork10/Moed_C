"""Reads a transcript PDF, in English or Hebrew, table by table, without sending it anywhere."""

import io
import re

import pdfplumber

from schemas import CourseIn

MAX_PAGES = 20
COLUMNS = 6  # semester, course number, course name, weekly hours, credits, grade


def drawn(text: str) -> str:
    """Hebrew comes out of the PDF as it is drawn: from left to right, so with its letters reversed."""
    return text[::-1]


HEBREW = re.compile("[\u05d0-\u05ea]")
YEAR = re.compile(r"Academic year:\s*(\d{4}-\d{4})")
HEBREW_YEAR = re.compile(rf"([א-ת][\"״”][א-ת]{{2,3}})\s+{drawn('שנת')}(?![א-ת])")
HEBREW_SEMESTERS = {"א": "Fall", "ב": "Spring", "אלול": "Summer", "קיץ": "Summer"}
TOTALS = {
    "credits": re.compile(r"Accumulated credits:\s*([\d.]+)"),
    "degree_average": re.compile(r"Degree average:\s*([\d.]+)"),
    "academic_average": re.compile(r"Academic average:\s*(?:\(\d+%\)\s*)?([\d.]+)"),
    # The share of Judaic Studies in the degree average is not the same for every student.
    "judaic_percent": re.compile(r"Judaic Studies average:\s*\((\d+(?:\.\d+)?)%\)"),
    "judaic_average": re.compile(r"Judaic Studies average:\s*(?:\([\d.]+%\)\s*)?([\d.]+)"),
}
HEBREW_TOTALS = {
    key: re.compile(rf"%?([\d.]+)%?\s*:\s*{drawn(label)}")
    for key, label in {
        "credits": "נקודות זכות אותן צבר",
        "degree_average": "ציון ממוצע לתואר",
        "academic_average": "ממוצע אקדמי",
        "judaic_percent": "משקל קודש",
        "judaic_average": "ממוצע קודש",
    }.items()
}


class TranscriptError(Exception):
    """The file cannot be read as a transcript. `code` is shown to the user by the site."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def clean(cell) -> str:
    return " ".join((cell or "").split())


def read_hebrew(cell) -> str:
    """Put the letters of a Hebrew cell back in order. Latin words and numbers are already right."""
    lines = []
    for line in (cell or "").split("\n"):
        parts = re.split(r"([A-Za-z][A-Za-z0-9+#.\-]*(?:\s+[A-Za-z][A-Za-z0-9+#.\-]*)*)", line)
        for i in range(0, len(parts), 2):  # the parts between Latin words
            swapped = parts[i][::-1].translate(str.maketrans("()[]", ")(]["))
            words = re.sub(r"\d+(?:[.,/]\d+)*", lambda m: m.group()[::-1], swapped)
            # The spaces around the Hebrew stay on their side, next to the Latin words.
            start, end = re.match(r"\s*", parts[i]).group(), re.search(r"\s*$", parts[i]).group()
            parts[i] = start + words.strip() + end
        lines.append("".join(parts))
    return clean(" ".join(lines))


def hebrew_year(text: str) -> str | None:
    """'תשפ"ה', as drawn, is the year 5785: 2024-2025."""
    values = dict(zip("אבגדהוזחטיכלמנסעפצקרשת", [*range(1, 10), *range(10, 100, 10), *range(100, 500, 100)]))
    values |= {"ך": 20, "ם": 40, "ן": 50, "ף": 80, "ץ": 90}
    start = sum(values.get(letter, 0) for letter in text) + 1239
    return f"{start}-{start + 1}" if 2000 <= start < 2100 else None


def read_row(row) -> tuple | None:
    """Return (semester, name, credits, grade), or None if the row is not a course."""
    if any(HEBREW.search(cell or "") for cell in row):
        # The table goes from right to left, and may have the kind of lesson as fourth column.
        cells = [read_hebrew(cell) for cell in reversed(row)]
        if len(cells) == COLUMNS + 1:
            del cells[3]
        cells[0] = HEBREW_SEMESTERS.get(cells[0], cells[0])
    else:
        cells = [clean(cell) for cell in row]
    # Skips headers, student details and totals: only courses have a number.
    if len(cells) != COLUMNS or not cells[1].isdigit():
        return None
    semester, _number, name, _hours, credits, grade = cells
    return semester, name, credits, grade


def is_judaic(name: str) -> bool:
    return "judaic studies" in name.lower() or "לימודי קודש" in name


def read_grade(text: str) -> str:
    # A failed course is printed as a number followed by a letter, such as "45f".
    failed = re.fullmatch(r"(\d+(?:\.\d+)?)\s*[a-zA-Z]", text)
    return failed.group(1) if failed else text


def read_rows(pdf):
    """Yield (year, course) for each course row, in the order of the document."""
    year = None
    for page in pdf.pages:
        years = [(m["top"], m["groups"][0]) for m in page.search(YEAR)]
        years += [(m["top"], hebrew_year(m["groups"][0])) for m in page.search(HEBREW_YEAR)]
        years = sorted((top, value) for top, value in years if value)
        for table in sorted(page.find_tables(), key=lambda t: t.bbox[1]):
            # A table belongs to the last year printed above it. A table
            # that continues on a new page keeps the year of the previous page.
            above = [value for top, value in years if top <= table.bbox[1]]
            year = above[-1] if above else year
            for row in table.extract():
                course = read_row(row)
                if course:
                    yield year, course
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

    for year, (semester, name, credits, grade) in rows:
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
        found = pattern.search(text) or HEBREW_TOTALS[key].search(text)
        totals[key] = float(found.group(1)) if found else None
    return {"courses": courses, "unread": unread, "official": totals}
