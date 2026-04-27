from sqlalchemy import Column, Integer, String, Float
from database import Base


class CourseDB(Base):
    __tablename__ = "courses"  # שם הטבלה בבסיס הנתונים

    # הגדרת העמודות בטבלה
    id = Column(Integer, primary_key=True, index=True)
    course_name = Column(String, index=True)

    # הציון נשמר כמחרוזת (String) כדי שיוכל להכיל גם "95" וגם "B"
    grade = Column(String)

    credits = Column(Float)
    semester = Column(String)
    year = Column(String)