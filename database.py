from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# הגדרת סוג בסיס הנתונים ואיפה הוא יישמר (קובץ בשם grades.db בתיקייה הנוכחית)
SQLALCHEMY_DATABASE_URL = "sqlite:///./grades.db"

# יצירת המנוע שמתקשר עם בסיס הנתונים
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)

# יצירת "מפעל" למפגשים (Sessions) עם בסיס הנתונים
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# מחלקת הבסיס שממנה נייצר את הטבלאות שלנו
Base = declarative_base()