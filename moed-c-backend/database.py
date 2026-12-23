import os
import re

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise ValueError("DATABASE_URL environment variable is not set")

# Supabase gives "postgresql://", for which SQLAlchemy looks for a driver that is not
# in requirements.txt. This names the one that is.
DATABASE_URL = re.sub(r"^postgres(ql)?://", "postgresql+psycopg2://", DATABASE_URL)

IS_SQLITE = DATABASE_URL.startswith("sqlite")

POSTGRES_OPTIONS = {
    # Vercel can run several copies of this API: each one keeps few connections.
    "pool_size": 2,
    "max_overflow": 3,
    "pool_recycle": 300,
    # Fewer exchanges with the database: the updates of an import are sent together,
    # and connecting does not look for a column type that we do not use.
    "executemany_mode": "values_plus_batch",
    "use_native_hstore": False,
}

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    **({"connect_args": {"check_same_thread": False}} if IS_SQLITE else POSTGRES_OPTIONS),
)
# Online, each exchange with the database takes time: a saved course is not read again.
SessionLocal = sessionmaker(autoflush=False, expire_on_commit=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
