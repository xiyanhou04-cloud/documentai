from fastapi import FastAPI
from .documents import router as documents
from .search_api import router as search
from .agent import attach_agent
 
app = FastAPI(title="Document AI Course")
app.include_router(documents)
app.include_router(search)
attach_agent(app)
 
 
@app.get("/health")
def health():
        return {"status": "ok"}
