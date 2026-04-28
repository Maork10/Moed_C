from fastapi import FastAPI, UploadFile, File, Depends
from sqlalchemy.orm import Session
import shutil
import os
# ייבוא הרכיבים מהקבצים הקודמים שלך
from script import extract_text_from_pdf, parse_transcript_with_ai, save_courses_to_db
from database import engine, Base, SessionLocal
from models import CourseDB
from fastapi.middleware.cors import CORSMiddleware

# יצירת הטבלאות אם הן לא קיימות
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Grade Manager API")

# Configuration CORS pour autoriser React à communiquer avec l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # Le port par défaut de Vite (React)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# פונקציית עזר לקבלת חיבור למסד הנתונים (Dependency)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/upload-transcript/")
async def upload_transcript(file: UploadFile = File(...)):
    """מעלה קובץ PDF, מעבד אותו ושומר במסד הנתונים"""
    temp_file_path = f"temp_{file.filename}"
    with open(temp_file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        extracted_text = extract_text_from_pdf(temp_file_path)
        if not extracted_text:
            return {"error": "לא ניתן לקרוא את ה-PDF"}

        parsed_data = parse_transcript_with_ai(extracted_text)
        if not parsed_data:
            return {"error": "ה-AI לא הצליח לחלץ נתונים"}

        save_courses_to_db(parsed_data)

        return {"message": "הנתונים נשמרו בהצלחה!", "count": len(parsed_data)}
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

@app.get("/courses/")
def get_all_courses(db: Session = Depends(get_db)):
    """
    שולף את כל הקורסים השמורים ב-Database ומחזיר אותם כרשימה
    """
    # שליפת כל השורות מטבלת הקורסים
    courses = db.query(CourseDB).all()
    return courses