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
import json
from groq import Groq

# הגדרות סביבה
DATABASE_URL = os.getenv("DATABASE_URL")
JWKS_URL = os.getenv("JWKS_URL")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")  # משתנה חדש עבור Groq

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
        signing_key = jwks_client.get_signing_key_from_jwt(token)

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


# --- פונקציית ה-AI של Groq ---
def parse_transcript_with_ai(raw_text: str):
    if not GROQ_API_KEY:
        print("❌ שגיאה: לא נמצא מפתח API של GROQ.")
        return None

    client = Groq(api_key=GROQ_API_KEY)

    prompt = f"""
            You are an expert data extractor parsing an academic transcript in English. 

            CRITICAL RULES FOR EXTRACTION:
            1. EXCLUSION RULES (CRITICAL): 
               - If the "Credits" for a course are exactly 0 or 0.00, YOU MUST IGNORE THIS COURSE COMPLETELY. Do not include it in the final JSON. 
               - If the "Grade" column is completely EMPTY, BLANK, or MISSING for a course, YOU MUST IGNORE THIS COURSE COMPLETELY. Do not include it in the final JSON.

            2. GRADE RULES (CRITICAL - FIX FOR FAILING GRADES): 
               - If the "Grade" is a word like "Credit", "Exempt", or "Pass", output the uppercase string "B".
               - IF THE GRADE CONTAINS A NUMBER FOLLOWED BY A LETTER (e.g., "45f" or "45F"), EXTRACT ONLY THE NUMERIC VALUE (e.g., return 45). DO NOT output "B" for failing grades.

            3. COLUMNS TO EXTRACT:
               - "Semester" (e.g., Summer, Fall, Spring) -> map to "semester".
               - "Course Name" (The exact name of the course. Ignore the course number) -> map to "course_name".
               - "Credits" (The academic coefficient) -> map to "credits".
               - "Grade" (The numerical grade or "B") -> map to "grade".
               STRICTLY IGNORE the "Weekly Hours" and "Course Number" columns.

            4. RELIGION COURSES: 
               Strictly skip any course named "Judaic Studies" or located in a table under the "Judaic Studies" section.

            5. ACADEMIC YEAR:
               Identify the "Academic year:" (e.g., "2024-2025" or "2025-2026") printed above each table. Assign this year to the "year" key for every course in that table.

            Return a valid JSON object with a single key 'courses' containing an array of objects.
            Each object must have exactly these keys:
            - "course_name" (string)
            - "grade" (number or the string "B")
            - "credits" (number, MUST BE GREATER THAN 0)
            - "semester" (string)
            - "year" (string)

            Transcript text:
            {raw_text}
            """

    try:
        response = client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.1
        )
        json_response = json.loads(response.choices[0].message.content)
        return json_response.get("courses", [])
    except Exception as e:
        print(f"Erreur lors de l'appel à l'API: {e}")
        return None


# --- ניהול הראוטים ---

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

    # חילוץ הטקסט הגולמי מה-PDF
    raw_text = ""
    with pdfplumber.open(io.BytesIO(content)) as pdf:
        for page in pdf.pages:
            raw_text += page.extract_text() + "\n"

    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")

    # שליחה ל-Groq AI שיעשה את העבודה הקשה
    courses_found = parse_transcript_with_ai(raw_text)

    # אם נמצאו קורסים על ידי ה-AI - מוחקים היסטוריה ושומרים חדשים
    if courses_found and len(courses_found) > 0:
        # מחיקת הנתונים הישנים של המשתמש בלבד
        db.query(Course).filter(Course.user_id == user_id).delete()

        # הוספת הנתונים החדשים
        for c in courses_found:
            new_course = Course(
                user_id=user_id,
                course_name=c.get("course_name"),
                grade=str(c.get("grade")),
                credits=float(c.get("credits", 0)),
                semester=c.get("semester"),
                year=c.get("year"),
                is_included=True
            )
            db.add(new_course)

        db.commit()
        return {"message": f"Deleted old history and added {len(courses_found)} new courses via AI"}
    else:
        # אם ה-AI לא מצא כלום (העלו קובץ שגוי), לא נוגעים בהיסטוריה
        return {"message": "No courses found by AI. Old courses were kept safe."}