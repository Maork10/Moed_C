from sqlalchemy import Column, Integer, String, Float, Boolean
from database import Base


class CourseDB(Base):
    __tablename__ = "courses"  # שם הטבלה בבסיס הנתונים

    # מזהה ייחודי של השורה עצמה
    id = Column(Integer, primary_key=True, index=True)

    # 🌟 העמודה החדשה והקריטית! פה נשמור את מזהה המשתמש של Supabase
    user_id = Column(String, index=True)

    # שאר העמודות של הקורס
    course_name = Column(String, index=True)
    grade = Column(String)
    credits = Column(Float)
    semester = Column(String)
    year = Column(String)

    # העמודה של חבר שלך ל-React
    is_included = Column(Boolean, default=True)