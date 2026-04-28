from sqlalchemy import Column, Integer, String, Float, Boolean
from database import Base


class CourseDB(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    course_name = Column(String, index=True)
    grade = Column(String)
    credits = Column(Float)
    semester = Column(String)
    year = Column(String)

    # NOUVELLE COLONNE : Pour savoir si le cours compte ou non (Activé par défaut)
    is_included = Column(Boolean, default=True)