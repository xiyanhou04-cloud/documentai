from fastapi import FastAPI
from .documents import router as documents
from .search_api import router as search
 
app = FastAPI(title="Document AI Course")
app.include_router(documents)
app.include_router(search)
 
 
@app.get("/health")
def health():
        return {"status": "ok"}
