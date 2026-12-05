from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from .documents import principal
from .retrieval import index_document
from .hybrid import search as retrieve
 
router = APIRouter()
 
 
class SearchRequest(BaseModel):
        document_ids: list[str] = Field(min_length=1, max_length=10)
        question: str = Field(min_length=1, max_length=2000)
        mode: Literal["dense", "lexical", "hybrid"] = "dense"
 
 
@router.post("/documents/{document_id}/index")
def index(document_id: str, owner: str = Depends(principal)):
        return index_document(owner, document_id)
 
 
@router.post("/search")
def search(data: SearchRequest, owner: str = Depends(principal)):
        return retrieve(owner, data.document_ids, data.question, data.mode)
