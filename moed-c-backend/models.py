from sqlalchemy import Boolean, Column, Float, Integer, String

from database import Base


class Course(Base):
    """Same table and columns as the first version of the site, so no migration is needed.

    `grade` is stored as text: a number from 0 to 100, "B" for a pass without a
    number, or "" for a course that has no grade yet.
    """

    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, index=True)
    course_name = Column(String)
    grade = Column(String)
    credits = Column(Float)
    semester = Column(String)
    year = Column(String)
    is_included = Column(Boolean, default=True)
