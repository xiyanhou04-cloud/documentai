import os
from pathlib import Path
from dotenv import load_dotenv
 
ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env.local")
DATA = Path(os.getenv("DOCUMENTAI_DATA_DIR", ".data"))
if not DATA.is_absolute():
    DATA = ROOT / DATA
DATA.mkdir(parents=True, exist_ok=True)
TOKEN = os.getenv("AGENT_SERVICE_TOKEN", "")
MODEL = os.getenv("OPENAI_MODEL", "gpt-5.6-sol")
EMBED_MODEL = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")
