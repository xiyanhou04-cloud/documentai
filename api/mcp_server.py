"""A read-only MCP server for public web search."""

import logging
import os
from typing import Annotated
from urllib.parse import urlparse

import httpx
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import BaseModel, StringConstraints

# HTTP request logs can include the SerpApi key in the URL.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
mcp = MCPServer("Document AI Web Search", log_level="WARNING")

PublicQuery = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)
]


class SearchResults(BaseModel):
    sources: list[dict[str, str]]


@mcp.tool()
async def search_web(query: PublicQuery) -> SearchResults:
    """Search public web pages. Pass a public search query, never private document excerpts."""
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(
                "https://serpapi.com/search.json",
                params={"engine": "google", "q": query, "num": 5, "api_key": os.environ["SERPAPI_KEY"]},
            )
        payload = response.json()
    except (httpx.HTTPError, ValueError):
        raise ToolError("Could not reach SerpApi.") from None
    if response.is_error or payload.get("error"):
        raise ToolError("Web search failed. Check your SerpApi key and quota.")

    sources = []
    for item in payload.get("organic_results", [])[:5]:
        url = item.get("link", "")
        if urlparse(url).scheme in ("https", "http"):
            sources.append({
                "title": item.get("title") or "Web result",
                "url": url,
                "text": item.get("snippet") or "",
            })
    return SearchResults(sources=sources)


if __name__ == "__main__":
    mcp.run(transport="stdio")
