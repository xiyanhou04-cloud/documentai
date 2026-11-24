import hashlib
import sqlite3
import uuid
from contextlib import contextmanager
from fastapi import HTTPException
from .config import DATA
 
UPLOADS = DATA / "uploads"
UPLOADS.mkdir(exist_ok=True)
 
 
@contextmanager
def db():
    connection = sqlite3.connect(DATA / "documents.sqlite3")
    connection.row_factory = sqlite3.Row
    try:
        with connection:
        	yield connection
    finally:
        connection.close()
 
 
with db() as connection:
    connection.execute("""
        CREATE TABLE IF NOT EXISTS documents (
        	id TEXT PRIMARY KEY, owner TEXT NOT NULL,
        	name TEXT NOT NULL, status TEXT NOT NULL,
        	pages INTEGER NOT NULL DEFAULT 0
        )
    """)
 
 
def directory(owner):
    folder = UPLOADS / hashlib.sha256(owner.encode()).hexdigest()
    folder.mkdir(exist_ok=True)
    return folder
 
 
def list_documents(owner):
    with db() as connection:
        rows = connection.execute(
        	"SELECT id, name, status, pages FROM documents "
        	"WHERE owner = ? ORDER BY rowid DESC",
        	(owner,),
        ).fetchall()
    return [dict(row) for row in rows]
 
 
def owned(owner, document_id):
    with db() as connection:
        row = connection.execute(
        	"SELECT * FROM documents WHERE owner = ? AND id = ?",
        	(owner, document_id),
        ).fetchone()
    if row is None:
        raise HTTPException(404, "Document not found.")
    return dict(row)
 
 
def path_for(owner, document_id):
    owned(owner, document_id)
    return directory(owner) / (document_id + ".pdf")
 
 
def save(owner, name, content):
    document_id = str(uuid.uuid4())
    path = directory(owner) / (document_id + ".pdf")
    path.write_bytes(content)
    try:
        with db() as connection:
        	connection.execute(
            	"INSERT INTO documents(id, owner, name, status) "
            	"VALUES (?, ?, ?, 'uploaded')",
            	(document_id, owner, name),
        	)
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return {"id": document_id, "name": name, "status": "uploaded", "pages": 0}
 
 
def remove(owner, document_id):
    path = path_for(owner, document_id)
    with db() as connection:
        table = connection.execute(
        	"SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'chunks'"
        ).fetchone()
        if table:
        	connection.execute(
            	"DELETE FROM chunks WHERE owner = ? AND document_id = ?",
            	(owner, document_id),
        	)
        connection.execute(
        	"DELETE FROM documents WHERE owner = ? AND id = ?",
        	(owner, document_id),
        )
    path.unlink(missing_ok=True)
