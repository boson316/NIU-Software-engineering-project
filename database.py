import sqlite3
from contextlib import closing
from pathlib import Path


ROOT = Path(__file__).resolve().parent
DATABASE = ROOT / "rosters.sqlite3"


def connect_database():
    return closing(sqlite3.connect(DATABASE))


def initialize_database():
    with connect_database() as db, db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS rosters (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                players TEXT NOT NULL
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS matches (
                id TEXT PRIMARY KEY,
                revision INTEGER NOT NULL,
                snapshot TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)
