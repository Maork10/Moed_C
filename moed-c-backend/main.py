import unicodedata

from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from auth import get_user_id
from database import IS_SQLITE, Base, engine, get_db
from models import Course
from schemas import CourseIn, CourseOut, CourseUpdate, ImportIn
from transcript import TranscriptError, parse_transcript

# Vercel refuses requests over 4.5 MB before they reach this code.
MAX_UPLOAD_BYTES = 4 * 1024 * 1024

# Local development only. In production the table is managed in Supabase, where a
# table created from here would not have Row Level Security.
if IS_SQLITE:
    Base.metadata.create_all(bind=engine)

# The site and the API share one address, and Vercel sends "/api/..." here. No other
# site may read the answers: browsers forbid it unless CORS headers allow it.
router = APIRouter(prefix="/api")


def own_course(course_id: int, db: Session, user_id: str) -> Course:
    course = db.query(Course).filter(Course.id == course_id, Course.user_id == user_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Not found")
    return course


# Emoji, their skin tones, and the invisible characters that join them.
DECORATION = {"So", "Sk", "Cf", "Mn"}


def course_key(name, year, semester):
    """Students add emoji to names, and older imports lost some spaces: ignore both."""
    letters = (c for c in name or "" if not c.isspace() and unicodedata.category(c) not in DECORATION)
    return ("".join(letters).casefold(), year, semester)


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/courses/", response_model=list[CourseOut])
def get_courses(db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    return db.query(Course).filter(Course.user_id == user_id).order_by(Course.id).all()


@router.post("/courses/", response_model=CourseOut, status_code=201)
def add_course(data: CourseIn, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    course = Course(user_id=user_id, **data.model_dump())
    db.add(course)
    db.commit()
    return course


@router.put("/courses/{course_id}", response_model=CourseOut)
def update_course(
    course_id: int, data: CourseUpdate, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)
):
    course = own_course(course_id, db, user_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(course, key, value)
    db.commit()
    return course


@router.delete("/courses/{course_id}", status_code=204)
def delete_course(course_id: int, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    db.delete(own_course(course_id, db, user_id))
    db.commit()


@router.post("/transcript/preview")
def preview_transcript(file: UploadFile = File(...), user_id: str = Depends(get_user_id)):
    """Read the PDF and return what was found. Nothing is saved."""
    content = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="too_large")
    try:
        return parse_transcript(content)
    except TranscriptError as error:
        raise HTTPException(status_code=422, detail=error.code)


@router.put("/courses/")
def replace_courses(data: ImportIn, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    """Erase all the courses of the student and save the ones confirmed from a transcript.

    It is one transaction: if saving fails, the old courses stay.
    """
    mine = db.query(Course).filter(Course.user_id == user_id)
    names = {course_key(c.course_name, c.year, c.semester): c.course_name for c in mine}
    mine.delete()
    for item in data.courses:
        course = Course(user_id=user_id, **item.model_dump())
        # The emoji a student added to a name are the only thing that is kept.
        course.course_name = names.get(course_key(item.course_name, item.year, item.semester), item.course_name)
        db.add(course)
    db.commit()
    return {"saved": len(data.courses)}


app = FastAPI(title="Moed C")
app.include_router(router)
