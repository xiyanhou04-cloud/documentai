import json
import math
import os
import threading
from fastapi import HTTPException
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from .config import EMBED_MODEL
from .storage import db, owned, path_for
 
LOCK = threading.Lock()
with db() as connection:
    connection.execute("""
        CREATE TABLE IF NOT EXISTS chunks (
            id TEXT PRIMARY KEY, owner TEXT NOT NULL,
            document_id TEXT NOT NULL, page INTEGER NOT NULL,
            text TEXT NOT NULL, vector TEXT NOT NULL,
            model TEXT NOT NULL
        )
    """)
 
 
def embeddings():
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(503, "Set OPENAI_API_KEY in .env.local.")
    return OpenAIEmbeddings(model=EMBED_MODEL, request_timeout=45, max_retries=1)
 
 
def index_document(owner, document_id):
    owned(owner, document_id)
    with LOCK:
        with db() as connection:
            connection.execute(
                "UPDATE documents SET status = 'indexing' WHERE owner = ? AND id = ?",
                (owner, document_id),
            )
        try:
            pages = PyPDFLoader(str(path_for(owner, document_id))).load()
            splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=100)
            chunks = splitter.split_documents(pages)
            chunks = [chunk for chunk in chunks if chunk.page_content.strip()]
            if not chunks or len(chunks) > 200:
                raise ValueError(
                    "Use a text PDF with at most 200 chunks. Scans need OCR."
                )
            vectors = embeddings().embed_documents(
                [chunk.page_content for chunk in chunks]
            )
            if len(vectors) != len(chunks):
                raise ValueError("Embedding count does not match the chunks.")
            with db() as connection:
                owned(owner, document_id)
                connection.execute(
                    "DELETE FROM chunks WHERE owner = ? AND document_id = ?",
                    (owner, document_id),
                )
                for number, (chunk, vector) in enumerate(zip(chunks, vectors)):
                    connection.execute(
                        "INSERT INTO chunks VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (
                            f"{document_id}:{number}",
                            owner,
                            document_id,
                            int(chunk.metadata.get("page", 0)) + 1,
                            chunk.page_content,
                            json.dumps(vector),
                            EMBED_MODEL,
                        ),
                    )
                connection.execute(
                    "UPDATE documents SET status = 'ready', pages = ? "
                    "WHERE owner = ? AND id = ?",
                    (len(pages), owner, document_id),
                )
        except Exception as error:
            with db() as connection:
                connection.execute(
                    "UPDATE documents SET status = 'error' WHERE owner = ? AND id = ?",
                    (owner, document_id),
                )
            raise HTTPException(
                502, "Indexing failed. Check the PDF, API key and quota."
            ) from error
    return {"indexed": len(chunks)}
 
 
def selected_chunks(owner, document_ids):
    if not 1 <= len(document_ids) <= 10:
        raise HTTPException(400, "Select 1 to 10 indexed documents.")
    for document_id in document_ids:
        if owned(owner, document_id)["status"] != "ready":
            raise HTTPException(409, "Index every selected document first.")
    placeholders = ",".join("?" for _ in document_ids)
    with db() as connection:
        rows = connection.execute(
            "SELECT c.*, d.name FROM chunks c JOIN documents d "
            "ON c.document_id = d.id AND c.owner = d.owner "
            f"WHERE c.owner = ? AND c.document_id IN ({placeholders})",
            [owner, *document_ids],
        ).fetchall()
    return [dict(row) for row in rows]
 
 
def cosine(a, b):
    if len(a) != len(b):
        raise HTTPException(409, "Embedding dimensions changed. Reindex documents.")
    denominator = math.sqrt(sum(x * x for x in a) * sum(y * y for y in b))
    return sum(x * y for x, y in zip(a, b)) / denominator if denominator else 0.0
 
 
def dense_candidates(question, rows):
    if any(row["model"] != EMBED_MODEL for row in rows):
        raise HTTPException(409, "Embedding model changed. Reindex documents.")
    query = embeddings().embed_query(question)
    return sorted(
        [(row["id"], cosine(query, json.loads(row["vector"]))) for row in rows],
        key=lambda pair: (-pair[1], pair[0]),
    )
 
 
def passages(rows, ranked, limit):
    lookup = {row["id"]: row for row in rows}
    return [
        dict(
            id=chunk_id,
            document_id=lookup[chunk_id]["document_id"],
            name=lookup[chunk_id]["name"],
            page=lookup[chunk_id]["page"],
            text=lookup[chunk_id]["text"],
            score=score,
        )
        for chunk_id, score in ranked[:limit]
    ]
 
 
def search(owner, document_ids, question, mode="dense", limit=5):
    if mode != "dense":
        raise HTTPException(400, "Lesson 3 supports dense retrieval only.")
    rows = selected_chunks(owner, document_ids)
    return passages(rows, dense_candidates(question, rows), limit)
