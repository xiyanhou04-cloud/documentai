import os
import sys

from fastapi import APIRouter, Depends, HTTPException
from mcp.client import Client
from mcp.client.stdio import StdioServerParameters
from pydantic import BaseModel

from .config import ROOT
from .documents import principal
from .mcp_server import PublicQuery

router = APIRouter(dependencies=[Depends(principal)])
SEARCH_ERROR = "Web search failed. Check your SerpApi key and quota."


class WebQuery(BaseModel):
    query: PublicQuery


def web_client():
    return Client(
        StdioServerParameters(
            command=sys.executable,
            args=["-m", "api.mcp_server"],
            cwd=ROOT,
            env={"SERPAPI_KEY": os.getenv("SERPAPI_KEY", "")},
        ),
        read_timeout_seconds=30,
    )


@router.get("/web-search")
async def discover_web_tool():
    try:
        async with web_client() as client:
            listing = await client.list_tools()
        tool = next(item for item in listing.tools if item.name == "search_web")
    except Exception as error:
        raise HTTPException(502, "Could not discover the MCP tool.") from error
    return {"name": tool.name, "description": tool.description}


@router.post("/web-search")
async def search_public_web(data: WebQuery):
    if not os.getenv("SERPAPI_KEY", "").strip():
        raise HTTPException(503, "Set SERPAPI_KEY in .env.local and restart Python.")
    try:
        async with web_client() as client:
            result = await client.call_tool("search_web", {"query": data.query})
    except Exception as error:
        raise HTTPException(502, SEARCH_ERROR) from error
    if result.is_error:
        raise HTTPException(502, SEARCH_ERROR)
    return result.structured_content
