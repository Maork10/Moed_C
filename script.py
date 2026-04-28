import os
from dotenv import load_dotenv

# 1. קודם כל ולפני הכל: טוענים את הסודות מקובץ ה-.env!
load_dotenv()

# 2. עכשיו כשהסודות בזיכרון, אפשר לייבא את שאר הספריות והקבצים שלנו
import pdfplumber
import json
from groq import Groq
from database import engine, Base, SessionLocal
from models import CourseDB


def extract_text_from_pdf(pdf_path):
    text = ""
    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                text += page.extract_text() + "\n"
        return text
    except FileNotFoundError:
        print(f"שגיאה: הקובץ '{pdf_path}' לא נמצא.")
        return None


def parse_transcript_with_ai(raw_text):
    api_key = os.environ.get("GROQ_API_KEY")

    # הגנה קטנה למקרה ששכחת ליצור את קובץ ה-.env
    if not api_key:
        print("❌ שגיאה: לא נמצא מפתח API. ודא שקובץ .env קיים ותקין.")
        return None

    client = Groq(api_key=api_key)

    # Le Prompt mis à jour avec tes règles strictes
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
            temperature=0.1  # Température basse pour rester très factuel
        )

        json_response = json.loads(response.choices[0].message.content)
        return json_response.get("courses", [])

    except Exception as e:
        print(f"Erreur lors de l'appel à l'API : {e}")
        return None


def save_courses_to_db(courses_list):
    # פתיחת חיבור (Session) לבסיס הנתונים
    db = SessionLocal()

    try:
        # --- LA LIGNE MAGIQUE EST ICI ---
        # On supprime tout le contenu de la table avant d'ajouter les nouveaux
        db.query(CourseDB).delete()
        # ---------------------------------

        # מעבר על כל קורס שחזר מה-AI
        for course_data in courses_list:
            # המרה של הנתונים מה-AI לשורה בבסיס הנתונים
            db_course = CourseDB(
                course_name=course_data['course_name'],
                grade=str(course_data['grade']),  # מוודאים שזה נשמר כטקסט
                credits=float(course_data['credits']),
                semester=course_data['semester'],
                year=course_data['year']
            )
            # הוספת השורה "להמתנה"
            db.add(db_course)

        # שמירה סופית (Commit) של כל השורות יחד
        db.commit()
        print(f"\n✅ Base de données nettoyée et {len(courses_list)} nouveaux cours enregistrés !")

    except Exception as e:
        print(f"❌ שגיאה בשמירת הנתונים: {e}")
        db.rollback()  # במקרה של שגיאה, מבטלים את כל השינויים
    finally:
        db.close()  # תמיד חשוב לסגור את החיבור בסוף

if __name__ == "__main__":
    pdf_file_path = "GradesSheet.pdf"

    print(f"1. מתחיל קריאת קובץ {pdf_file_path}...")
    extracted_text = extract_text_from_pdf(pdf_file_path)

    if extracted_text:
        print("קריאת ה-PDF הסתיימה בהצלחה. טקסט חולץ.")
        parsed_data = parse_transcript_with_ai(extracted_text)

        if parsed_data:
            print("\n3. הצלחה! הנה הנתונים שחולצו (JSON):\n")
            print(json.dumps(parsed_data, indent=4, ensure_ascii=False))

            print("\n4. מכין את בסיס הנתונים ושומר...")
            # הפקודה הזו בודקת אם הטבלאות קיימות, ואם לא - היא יוצרת אותן בקובץ ה-DB
            Base.metadata.create_all(bind=engine)

            # הפעולה החסרה: קריאה לפונקציית השמירה עם הנתונים שקיבלנו
            save_courses_to_db(parsed_data)