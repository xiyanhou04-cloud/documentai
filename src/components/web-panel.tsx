"use client";
import { useState, type SubmitEvent } from "react";
import { api } from "@/lib/api";

type Tool = { name: string; description: string };
type WebSource = { title: string; url: string; text: string };

export default function WebPanel() {
  const [tool, setTool] = useState<Tool>();
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<WebSource[]>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function discover() {
    setBusy("Discovering the MCP tool…");
    setError("");
    setTool(undefined);
    try {
      setTool(await api<Tool>("web-search"));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function search(event: SubmitEvent) {
    event.preventDefault();
    setBusy("Calling the MCP tool…");
    setSources(undefined);
    setError("");
    try {
      const result = await api<{ sources: WebSource[] }>("web-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      setSources(result.sources);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="panel" aria-label="MCP web search">
      <header className="panel-head">
        <h2>MCP web search</h2>
        <p>Discover a tool, then send a public query to SerpApi.</p>
      </header>
      <button type="button" onClick={discover} disabled={!!busy}>
        Discover tool
      </button>
      {tool && (
        <p className="empty" role="status">
          <code>tools/list</code> found <code>{tool.name}</code>.{" "}
          {tool.description}
        </p>
      )}
      <form className="results" onSubmit={search}>
        <label>
          Public search query
          <textarea
            required
            maxLength={400}
            value={query}
            rows={2}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button disabled={!!busy || !query.trim()}>Search the web</button>
      </form>
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {sources && (
        <div className="results" aria-label="Web results">
          <p role="status">
            <code>tools/call</code> returned {sources.length} web results.
          </p>
          {sources.map((source, index) => (
            <article className="evidence" key={index}>
              <h3>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
              </h3>
              <p>{source.text}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
