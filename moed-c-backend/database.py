import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# טעינת המשתנים מקובץ ה-.env
load_dotenv()

# שליפת הכתובת. אם ה-.env תקין, הוא ימשוך את הכתובת של Supabase
SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")

if SQLALCHEMY_DATABASE_URL:
    print(f"🚀 Connecting to PostgreSQL (Supabase)...")
else:
    # רק אם אין DATABASE_URL ב-.env, הוא יחזור ל-SQLite
    SQLALCHEMY_DATABASE_URL = "sqlite:///./grades.db"
    print(f"🏠 Connecting to local SQLite (grades.db)...")

# הגדרות מיוחדות ל-SQLite (ביצוע בטרדים) שלא נדרשות ב-Postgres
connect_args = {"check_same_thread": False} if SQLALCHEMY_DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()