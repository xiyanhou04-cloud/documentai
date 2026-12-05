# Document AI

A course project for researching your own PDFs. You upload documents, index them, and then:

- **Search passages**: retrieve the most relevant chunks with keyword (BM25), semantic (dense embeddings) or hybrid (BM25 + dense, fused with RRF) retrieval.
- **Ask the agent**: a Google ADK agent calls a retrieval tool and answers with citations (`[D1]`, `[D2]`) that point back to page-level passages.
- **MCP web search**: discover and call a `search_web` tool served by a local MCP server (backed by SerpApi).

## Architecture

```
Browser ──► Next.js (127.0.0.1:3001) ──► FastAPI (127.0.0.1:8000) ──► SQLite + files in .data/
             │                                 │
             ├─ /api/service/*   (REST proxy)  ├─ /documents, /search, /web-search
             └─ /api/copilotkit/* (AG-UI)      └─ /run  (ADK agent via ag-ui-adk)
                                                     │
                                                     └─ stdio ──► api/mcp_server.py ──► SerpApi
```

- **Frontend** (`src/`): Next.js 16 App Router + React 19. The browser only talks to Next.js route handlers. They sign a session cookie, check the request origin, allowlist paths, and forward to the Python service with a bearer token and an `x-documentai-owner` header.
- **Backend** (`api/`): FastAPI. Every route requires the service token and a `session:` owner, and all data is scoped by owner.
  - `documents.py` / `storage.py`: upload (PDF, ≤ 5 MiB, 1–30 pages, unencrypted), list, open and delete.
  - `retrieval.py`: PyPDF loading, chunking (700 chars, 100 overlap), OpenAI embeddings and dense search.
  - `hybrid.py`: BM25 lexical scoring and reciprocal rank fusion.
  - `agent.py`: ADK `LlmAgent` through LiteLLM, sessions persisted in `.data/sessions.sqlite3`, exposed over AG-UI at `/run`.
  - `mcp_server.py` / `web_api.py`: a read-only MCP server and the FastAPI client that launches it over stdio.

## Prerequisites

- Node.js 22+
- Python 3.12+
- An OpenAI API key (embeddings and the agent model)
- A SerpApi key (only for MCP web search)

## Setup

1. Install the frontend dependencies:

   ```bash
   npm install
   ```

2. Create a virtual environment and install the backend dependencies:

   ```bash
   python -m venv .venv
   # Windows
   .venv\Scripts\pip install -r api/requirements.txt
   # macOS / Linux
   .venv/bin/pip install -r api/requirements.txt
   ```

3. Copy `.env.example` to `.env.local` and fill it in. Both servers read this file.

   | Variable | Purpose |
   | --- | --- |
   | `APP_ORIGIN` | Origin the browser uses. Non-GET requests from other origins are rejected. |
   | `AGENT_SERVICE_URL` | Where Next.js reaches the Python service. |
   | `AUTH_SECRET` | Signs the session cookie. At least 32 characters. |
   | `AGENT_SERVICE_TOKEN` | Shared bearer token between Next.js and FastAPI. At least 32 characters. |
   | `OPENAI_API_KEY` | Required for indexing, dense/hybrid search and the agent. |
   | `OPENAI_MODEL` | Chat model for the agent. |
   | `OPENAI_EMBEDDING_MODEL` | Embedding model. Changing it requires reindexing documents. |
   | `DOCUMENTAI_DATA_DIR` | Where uploads and SQLite databases are stored (default `.data`). |
   | `SERPAPI_KEY` | Required for MCP web search. Leave empty to disable it. |

   Generate a secret with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

## Running

Start both servers in separate terminals:

```bash
# Python service on 127.0.0.1:8000
.venv\Scripts\python -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# Next.js on 127.0.0.1:3001
npm run dev
```

Open <http://127.0.0.1:3001>. Use `127.0.0.1`, not `localhost`, so the origin matches `APP_ORIGIN`.

Restart the Python service after editing `.env.local`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run typecheck` | Generate route types and run `tsc --noEmit`. |

## Usage

1. Upload a text-based PDF in the **Documents** panel (scanned PDFs need OCR first).
2. Click **Index** to chunk and embed it. Status changes `uploaded` → `indexing` → `ready`.
3. Select 1–10 ready documents and pick a retrieval mode.
4. Use **Search passages** to see ranked chunks, or **Ask the agent** for a cited answer.
5. Use **MCP web search** to discover the MCP tool and run a public web query.

## Data

Everything lives under `DOCUMENTAI_DATA_DIR` (git-ignored):

- `uploads/<sha256(owner)>/<id>.pdf`: uploaded files
- `documents.sqlite3`: document metadata and chunk embeddings
- `sessions.sqlite3`: agent conversation sessions

Delete the folder to reset the app.
