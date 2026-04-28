import os
import jwt
from jwt import PyJWKClient
from fastapi import FastAPI, HTTPException, Depends, Header, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from typing import Optional
import pdfplumber
import io
import re

# הגדרות סביבה
DATABASE_URL = os.getenv("DATABASE_URL")
JWKS_URL = os.getenv("JWKS_URL")  # הלינק החכם שלנו

if not DATABASE_URL:
    raise ValueError("DATABASE_URL environment variable is not set")
if not JWKS_URL:
    raise ValueError("JWKS_URL environment variable is not set")

# הגדרת הלקוח שיודע למשוך את המפתח מ-Supabase אוטומטית
jwks_client = PyJWKClient(JWKS_URL)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# מודל בסיס הנתונים
class Course(Base):
    __tablename__ = "courses"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, index=True)
    course_name = Column(String)
    grade = Column(String)
    credits = Column(Float)
    semester = Column(String)
    year = Column(String)
    is_included = Column(Boolean, default=True)


Base.metadata.create_all(bind=engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# פונקציה חכמה לחילוץ ה-user_id בעזרת ה-Discovery URL
def get_user_id(authorization: Optional[str] = Header(None)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Token")
    try:
        token = authorization.split(" ")[1]
        # מושך את המפתח הפומבי המתאים לטוקן הזה ספציפית
        signing_key = jwks_client.get_signing_key_from_jwt(token)

        # מפענח בעזרת המפתח שהורדנו
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256"],
            options={"verify_aud": False}
        )
        return payload.get("sub")
    except Exception as e:
        print(f"JWT Error: {e}")
        raise HTTPException(status_code=401, detail="Invalid Token")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/courses/")
def get_courses(db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    return db.query(Course).filter(Course.user_id == user_id).all()


@app.post("/courses/")
def add_course(course_data: dict, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    new_course = Course(
        user_id=user_id,
        course_name=course_data.get("course_name"),
        grade=str(course_data.get("grade")),
        credits=float(course_data.get("credits") or 0),
        semester=course_data.get("semester"),
        year=course_data.get("year"),
        is_included=course_data.get("is_included", True)
    )
    db.add(new_course)
    db.commit()
    db.refresh(new_course)
    return new_course


@app.delete("/courses/{course_id}")
def delete_course(course_id: int, db: Session = Depends(get_db), user_id: str = Depends(get_user_id)):
    course = db.query(Course).filter(Course.id == course_id, Course.user_id == user_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(course)
    db.commit()
    return {"status": "deleted"}


@app.put("/courses/{course_id}")
def update_course(course_id: int, update_data: dict, db: Session = Depends(get_db),
                  user_id: str = Depends(get_user_id)):
    course = db.query(Course).filter(Course.id == course_id, Course.user_id == user_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Not found")
    for key, value in update_data.items():
        setattr(course, key, value)
    db.commit()
    return course


@app.post("/upload-transcript/")
async def upload_transcript(file: UploadFile = File(...), db: Session = Depends(get_db),
                            user_id: str = Depends(get_user_id)):
    content = await file.read()
    courses_found = []

    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            lines = text.split('\n')
            for line in lines:
                match = re.search(r'(\d{5,})\s+(.*?)\s+(\d+\.?\d*)\s+(\d+)', line)
                if match:
                    courses_found.append({
                        "user_id": user_id,
                        "course_name": match.group(2).strip(),
                        "grade": match.group(4),
                        "credits": float(match.group(3)),
                        "semester": "Fall",
                        "year": "2024-2025"
                    })

    for c in courses_found:
        db.add(Course(**c))
    db.commit()
    return {"message": f"Added {len(courses_found)} courses"}