from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.middleware.cors import CORSMiddleware  # <-- Ajout important
from sqlalchemy.orm import Session
import shutil
import os

from script import extract_text_from_pdf, parse_transcript_with_ai, save_courses_to_db
from database import engine, Base, SessionLocal
from models import CourseDB

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Grade Manager API")

# --- CONFIGURATION CORS (Pour autoriser React) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://moed-c.vercel.app"  # <-- AJOUTEZ CETTE LIGNE (sans le / à la fin)
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------------------------------

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.post("/upload-transcript/")
async def upload_transcript(file: UploadFile = File(...)):
    """מעלה קובץ PDF, מעבד אותו ושומר במסד הנתונים"""
    print(f"📥 Réception du fichier : {file.filename}")  # <-- Ajout pour voir ce qu'il se passe

    temp_file_path = f"temp_{file.filename}"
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
        save_courses_to_db(parsed_data)

        return {"message": "הנתונים נשמרו בהצלחה!", "count": len(parsed_data)}
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)


@app.get("/courses/")
def get_all_courses(db: Session = Depends(get_db)):
    courses = db.query(CourseDB).all()
    return courses


from pydantic import BaseModel

from pydantic import BaseModel

# On ajoute is_included dans le modèle de validation
class CourseUpdate(BaseModel):
    course_name: str
    grade: str
    credits: float
    is_included: bool = True  # Par défaut à True

@app.put("/courses/{course_id}")
def update_course(course_id: int, course_data: CourseUpdate, db: Session = Depends(get_db)):
    """Mise à jour d'un cours existant"""
    course = db.query(CourseDB).filter(CourseDB.id == course_id).first()
    if course:
        course.course_name = course_data.course_name
        course.grade = course_data.grade
        course.credits = course_data.credits
        course.is_included = course_data.is_included  # On sauvegarde l'état de la case
        db.commit()
    return {"message": "Cours mis à jour"}

@app.delete("/courses/{course_id}")
def delete_course(course_id: int, db: Session = Depends(get_db)):
    """Suppression d'un cours"""
    course = db.query(CourseDB).filter(CourseDB.id == course_id).first()
    if course:
        db.delete(course)
        db.commit()
    return {"message": "Cours supprimé"}

# --- NOUVEAU : Modèle pour la création manuelle ---
class CourseCreate(BaseModel):
    course_name: str
    grade: str
    credits: float
    semester: str
    year: str
    is_included: bool = True

@app.post("/courses/")
def create_course(course_data: CourseCreate, db: Session = Depends(get_db)):
    """Création manuelle d'un nouveau cours"""
    new_course = CourseDB(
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