import math
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

PASS_WORDS = {"b", "pass", "credit", "exempt", "זיכוי", "פטור", "עובר", "עבר"}


def normalize_grade(value) -> str:
    """Return "" (no grade yet), "B" (pass without a number) or a number from 0 to 100."""
    text = "" if value is None else str(value).strip()
    if text.lower() in ("", "none"):
        return ""
    if text.lower() in PASS_WORDS:
        return "B"
    try:
        number = float(text)
    except ValueError:
        raise ValueError("grade must be a number, a pass, or empty")
    if not math.isfinite(number) or not 0 <= number <= 100:
        raise ValueError("grade must be between 0 and 100")
    return f"{number:g}"


def check_year(value: str) -> str:
    start, end = value.split("-")
    if int(end) != int(start) + 1:
        raise ValueError("year must span two consecutive years")
    return value


Name = Annotated[str, Field(min_length=1, max_length=200)]
Grade = Annotated[str, BeforeValidator(normalize_grade)]
Credits = Annotated[float, Field(ge=0, le=60, allow_inf_nan=False)]
Semester = Literal["Fall", "Spring", "Summer"]
Year = Annotated[str, Field(pattern=r"^\d{4}-\d{4}$"), AfterValidator(check_year)]


class CourseIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    course_name: Name
    grade: Grade = ""
    credits: Credits
    semester: Semester
    year: Year
    is_included: bool = True


class CourseUpdate(BaseModel):
    """Only the fields that are sent are changed. The owner can never be changed."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    course_name: Name = None
    grade: Grade = None
    credits: Credits = None
    semester: Semester = None
    year: Year = None
    is_included: bool = None


class CourseOut(BaseModel):
    # Rows saved by the first version are returned as they are, even if a new row
    # with the same values would be refused.
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_name: str | None
    grade: str | None
    credits: float | None
    semester: str | None
    year: str | None
    is_included: bool | None


class ImportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    courses: Annotated[list[CourseIn], Field(min_length=1, max_length=300)]
