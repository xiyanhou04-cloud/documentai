import io
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from pypdf import PdfReader
from . import storage
from .config import TOKEN
 
router = APIRouter()
 
 
def principal(request: Request):
    supplied = request.headers.get("authorization", "")
    if len(TOKEN) < 32 or not secrets.compare_digest(supplied, "Bearer " + TOKEN):
        raise HTTPException(401, "Invalid service credential.")
    owner = request.headers.get("x-documentai-owner", "")
    if not owner.startswith("session:") or len(owner) > 80:
        raise HTTPException(401, "Invalid workspace identity.")
    return owner
 
 
@router.get("/documents")
def documents(owner: str = Depends(principal)):
    return storage.list_documents(owner)
 
 
@router.post("/documents", status_code=201)
async def upload(file: UploadFile = File(...), owner: str = Depends(principal)):
    content = await file.read(5 * 1024 * 1024 + 1)
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(413, "Use a PDF smaller than 5 MiB.")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(400, "Upload a PDF file.")
    try:
        pdf = PdfReader(io.BytesIO(content))
        if pdf.is_encrypted or not 1 <= len(pdf.pages) <= 30:
        	raise ValueError("Unsupported PDF")
    except Exception as error:
        raise HTTPException(400, "Use an unencrypted PDF of 1 to 30 pages.") from error
    return storage.save(owner, (file.filename or "document.pdf")[:150], content)
 
 
@router.get("/documents/{document_id}")
def open_pdf(document_id: str, owner: str = Depends(principal)):
    return FileResponse(
        storage.path_for(owner, document_id),
        media_type="application/pdf",
        headers={"Content-Security-Policy": "sandbox"},
    )
 
 
@router.delete("/documents/{document_id}")
def delete_pdf(document_id: str, owner: str = Depends(principal)):
    storage.remove(owner, document_id)
    return {"deleted": True}
