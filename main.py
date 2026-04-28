from fastapi import FastAPI, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session
import shutil
import os
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ייבוא הרכיבים שלנו
from script import extract_text_from_pdf, parse_transcript_with_ai, save_courses_to_db
from database import engine, Base, SessionLocal
from models import CourseDB
from auth import get_current_user  # 🌟 ייבוא השומר שיצרנו

# יצירת הטבלאות (הפעם עם עמודת user_id)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Grade Manager API")

# --- CONFIGURATION CORS (Pour autoriser React) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173","https://moed-c-frontend.vercel.app"],  # Autorise votre site React
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],

)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.post("/upload-transcript/")
async def upload_transcript(
        file: UploadFile = File(...),
        user_id: str = Depends(get_current_user)  # 🔒 הנתיב נעול!
):
    """מעלה קובץ PDF, מעבד אותו ושומר במסד הנתונים"""
    print(f"📥 Réception du fichier : {file.filename}")

    temp_file_path = f"temp_{user_id}_{file.filename}"
    with open(temp_file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        extracted_text = extract_text_from_pdf(temp_file_path)
        if not extracted_text:
            return {"error": "לא ניתן לקרוא את ה-PDF"}

        print("🧠 Envoi au LLM (Groq) pour analyse...")
        parsed_data = parse_transcript_with_ai(extracted_text)

        if not parsed_data:
            return {"error": "ה-AI לא הצליח לחלץ נתונים"}

        print("💾 Sauvegarde dans la base de données...")
        save_courses_to_db(parsed_data, user_id)

        return {"message": "הנתונים נשמרו בהצלחה!", "count": len(parsed_data)}
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)


@app.get("/courses/")
def get_all_courses(
        db: Session = Depends(get_db),
        user_id: str = Depends(get_current_user)  # 🔒 הנתיב נעול!
):
    # שולפים רק קורסים ששייכים למשתמש המחובר
    courses = db.query(CourseDB).filter(CourseDB.user_id == user_id).all()
    return courses


# ==========================================
# פונקציות של ה-FRONTEND (עריכה, מחיקה, יצירה)
# ==========================================

class CourseUpdate(BaseModel):
    course_name: str
    grade: str
    credits: float
    is_included: bool = True


@app.put("/courses/{course_id}")
def update_course(
        course_id: int,
        course_data: CourseUpdate,
        db: Session = Depends(get_db),
        user_id: str = Depends(get_current_user)  # 🔒 נעול!
):
    """Mise à jour d'un cours existant"""
    # חשוב: אנחנו מוודאים שהקורס גם קיים וגם שייך למשתמש שמבקש לערוך אותו!
    course = db.query(CourseDB).filter(CourseDB.id == course_id, CourseDB.user_id == user_id).first()
    if course:
        course.course_name = course_data.course_name
        course.grade = course_data.grade
        course.credits = course_data.credits
        course.is_included = course_data.is_included
        db.commit()
        return {"message": "Cours mis à jour"}

    raise HTTPException(status_code=404, detail="Course not found or unauthorized")


@app.delete("/courses/{course_id}")
def delete_course(
        course_id: int,
        db: Session = Depends(get_db),
        user_id: str = Depends(get_current_user)  # 🔒 נעול!
):
    """Suppression d'un cours"""
    # מוודאים שהמשתמש מוחק רק קורס שלו
    course = db.query(CourseDB).filter(CourseDB.id == course_id, CourseDB.user_id == user_id).first()
    if course:
        db.delete(course)
        db.commit()
        return {"message": "Cours supprimé"}

    raise HTTPException(status_code=404, detail="Course not found or unauthorized")


class CourseCreate(BaseModel):
    course_name: str
    grade: str
    credits: float
    semester: str
    year: str
    is_included: bool = True


@app.post("/courses/")
def create_course(
        course_data: CourseCreate,
        db: Session = Depends(get_db),
        user_id: str = Depends(get_current_user)  # 🔒 נעול!
):
    """Création manuelle d'un nouveau cours"""
    new_course = CourseDB(
        user_id=user_id,  # 🌟 שומרים את מי שיצר את הקורס הידני
        course_name=course_data.course_name,
        grade=course_data.grade,
        credits=course_data.credits,
        semester=course_data.semester,
        year=course_data.year,
        is_included=course_data.is_included
    )
    db.add(new_course)
    db.commit()
    db.refresh(new_course)
    return {"message": "Cours ajouté avec succès", "id": new_course.id}